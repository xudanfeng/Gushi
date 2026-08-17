#!/usr/bin/env python3
"""可乐学古诗 本地服务器
- 提供静态文件服务
- 使用 edge-tts 调用微软免费 Neural TTS 语音合成
- 使用 vosk 进行本地离线语音识别（无需联网）
"""
import http.server
import socketserver
import json
import io
import asyncio
import os
import wave
import struct

PORT = 8000
WEB_DIR = os.path.dirname(os.path.abspath(__file__))
DEFAULT_VOICE = "zh-CN-XiaoxiaoNeural"  # 晓晓，女声，自然亲切

# 全局缓存 vosk 模型，避免每次请求重新加载
_vosk_model = None
_vosk_recognizer = None


def get_vosk_model():
    """懒加载并缓存 vosk 中文模型"""
    global _vosk_model, _vosk_recognizer
    if _vosk_model is not None:
        return _vosk_model, _vosk_recognizer
    # 查找模型目录
    model_paths = [
        os.path.join(WEB_DIR, "vosk-model-small-cn-0.22"),
        os.path.join(WEB_DIR, "vosk-model-cn"),
    ]
    model_dir = None
    for p in model_paths:
        if os.path.isdir(p):
            model_dir = p
            break
    if not model_dir:
        return None, None
    try:
        from vosk import Model, KaldiRecognizer
        _vosk_model = Model(model_dir)
        # 创建一个默认的 recognizer（16kHz 单声道）
        _vosk_recognizer = KaldiRecognizer(_vosk_model, 16000)
        print(f"Vosk 模型已加载: {model_dir}")
        return _vosk_model, _vosk_recognizer
    except Exception as e:
        print(f"加载 Vosk 模型失败: {e}")
        return None, None


async def synthesize(text, voice, rate, pitch):
    """调用 edge-tts 合成语音，返回 MP3 字节流"""
    import edge_tts
    communicate = edge_tts.Communicate(text, voice, rate=rate, pitch=pitch)
    buffer = io.BytesIO()
    async for chunk in communicate.stream():
        if chunk["type"] == "audio":
            buffer.write(chunk["data"])
    return buffer.getvalue()


def transcribe_audio(audio_bytes, sample_rate=16000):
    """用 vosk 识别音频，返回文本
    audio_bytes: PCM 16-bit 单声道原始数据
    """
    model, _ = get_vosk_model()
    if not model:
        raise RuntimeError("语音识别模型未加载，请下载 vosk 中文模型")
    from vosk import KaldiRecognizer
    rec = KaldiRecognizer(model, sample_rate)
    rec.SetWords(False)
    # 分块识别
    chunk_size = 4000
    result_text = ""
    for i in range(0, len(audio_bytes), chunk_size):
        chunk = audio_bytes[i:i + chunk_size]
        if rec.AcceptWaveform(chunk):
            res = json.loads(rec.Result())
            if res.get("text"):
                result_text += res["text"]
    # 最后一段
    final_res = json.loads(rec.FinalResult())
    if final_res.get("text"):
        result_text += final_res["text"]
    return result_text


class TTSHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=WEB_DIR, **kwargs)

    def do_POST(self):
        if self.path == "/api/tts":
            self.handle_tts()
        elif self.path == "/api/asr":
            self.handle_asr()
        else:
            self.send_error(404, "Not Found")

    def handle_tts(self):
        try:
            length = int(self.headers.get("Content-Length", 0))
            body = self.rfile.read(length).decode("utf-8")
            data = json.loads(body)
            text = data.get("text", "").strip()
            voice = data.get("voice", DEFAULT_VOICE)
            rate = data.get("rate", "+0%")
            pitch = data.get("pitch", "+0Hz")

            if not text:
                self.send_json(400, {"error": "文本不能为空"})
                return

            # edge-tts 无严格长度限制，但超过 5000 字符可能较慢
            if len(text) > 5000:
                text = text[:5000]

            # 同步调用异步合成
            loop = asyncio.new_event_loop()
            try:
                audio_data = loop.run_until_complete(
                    synthesize(text, voice, rate, pitch)
                )
            finally:
                loop.close()

            if not audio_data:
                self.send_json(502, {"error": "语音合成返回空数据"})
                return

            # 返回 MP3 音频
            self.send_response(200)
            self.send_header("Content-Type", "audio/mpeg")
            self.send_header("Content-Length", str(len(audio_data)))
            self.send_header("Cache-Control", "no-cache")
            self.end_headers()
            self.wfile.write(audio_data)

        except Exception as e:
            self.send_json(500, {"error": f"语音合成失败: {str(e)}"})

    def handle_asr(self):
        """语音识别接口：接收 PCM/WAV 音频，返回识别文本"""
        try:
            length = int(self.headers.get("Content-Length", 0))
            if length == 0:
                self.send_json(400, {"error": "音频数据为空"})
                return
            content_type = self.headers.get("Content-Type", "")

            audio_data = self.rfile.read(length)
            print(f"[ASR] 收到音频: {length} 字节, Content-Type: {content_type}")

            # 前端已统一录制 WAV 格式，直接解析
            pcm_data, sample_rate = self._extract_wav_pcm(audio_data)
            if pcm_data is None:
                self.send_json(400, {"error": "WAV 音频解析失败"})
                return
            print(f"[ASR] WAV 格式, 采样率: {sample_rate}, PCM: {len(pcm_data)} 字节")

            if not pcm_data or len(pcm_data) < 320:  # 至少 10ms 音频
                self.send_json(400, {"error": "音频太短，请大声背诵后重试"})
                return

            # 如果采样率不是 16kHz，给 vosk 用正确的采样率
            text = transcribe_audio(pcm_data, sample_rate)
            print(f"[ASR] 识别结果: {text}")

            self.send_json(200, {"text": text})

        except Exception as e:
            import traceback
            traceback.print_exc()
            self.send_json(500, {"error": f"语音识别失败: {str(e)}"})

    def _extract_wav_pcm(self, wav_bytes):
        """从 WAV 字节流中提取 PCM 数据和采样率"""
        try:
            wf = wave.open(io.BytesIO(wav_bytes), "rb")
            sample_rate = wf.getframerate()
            frames = wf.readframes(wf.getnframes())
            # vosk 需要 16-bit 单声道，如果是立体声需转换
            channels = wf.getnchannels()
            sampwidth = wf.getsampwidth()
            wf.close()
            if sampwidth != 2:
                # 转换为 16-bit
                frames = self._convert_to_16bit(frames, sampwidth)
            if channels == 2:
                # 立体声转单声道
                frames = self._stereo_to_mono(frames, sampwidth)
            return frames, sample_rate
        except Exception as e:
            print(f"[ASR] WAV 解析失败: {e}")
            return None, 16000

    def _convert_to_16bit(self, data, sampwidth):
        """转换采样位深为 16-bit"""
        if sampwidth == 1:
            # 8-bit unsigned 转 16-bit signed
            result = bytearray()
            for b in data:
                val = (b - 128) * 256
                result.extend(struct.pack("<h", val))
            return bytes(result)
        elif sampwidth == 3:
            # 24-bit 转 16-bit
            result = bytearray()
            for i in range(0, len(data), 3):
                val = int.from_bytes(data[i:i+3], "little", signed=True) >> 8
                result.extend(struct.pack("<h", val))
            return bytes(result)
        elif sampwidth == 4:
            # 32-bit 转 16-bit
            result = bytearray()
            for i in range(0, len(data), 4):
                val = int.from_bytes(data[i:i+4], "little", signed=True) >> 16
                result.extend(struct.pack("<h", val))
            return bytes(result)
        return data

    def _stereo_to_mono(self, data, sampwidth=2):
        """立体声转单声道"""
        result = bytearray()
        step = sampwidth * 2
        for i in range(0, len(data), step):
            if i + sampwidth * 2 > len(data):
                break
            left = int.from_bytes(data[i:i+sampwidth], "little", signed=True)
            right = int.from_bytes(data[i+sampwidth:i+sampwidth*2], "little", signed=True)
            mono = (left + right) // 2
            result.extend(struct.pack("<h", mono))
        return bytes(result)

    def send_json(self, code, obj):
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def log_message(self, format, *args):
        pass  # 简化日志


if __name__ == "__main__":
    # 启动时预加载 vosk 模型
    model, _ = get_vosk_model()
    if model is None:
        print("⚠️ 未找到 vosk 中文模型，语音识别功能不可用")
        print("   请下载模型: https://alphacephei.com/vosk/models/vosk-model-small-cn-0.22.zip")
        print("   解压到项目目录后重启服务器")

    with socketserver.TCPServer(("", PORT), TTSHandler) as httpd:
        print(f"可乐学古诗服务器已启动: http://localhost:{PORT}")
        print(f"使用微软 Edge Neural TTS，声音自然")
        print(f"使用 Vosk 本地语音识别，无需联网")
        print(f"按 Ctrl+C 停止")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\n服务器已停止")
