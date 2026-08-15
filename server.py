#!/usr/bin/env python3
"""可乐学古诗 本地服务器
- 提供静态文件服务
- 使用 edge-tts 调用微软免费 Neural TTS 语音合成
- 声音自然，无需 API key
"""
import http.server
import socketserver
import json
import io
import asyncio
import os

PORT = 8000
WEB_DIR = os.path.dirname(os.path.abspath(__file__))
DEFAULT_VOICE = "zh-CN-XiaoxiaoNeural"  # 晓晓，女声，自然亲切


async def synthesize(text, voice, rate, pitch):
    """调用 edge-tts 合成语音，返回 MP3 字节流"""
    import edge_tts
    communicate = edge_tts.Communicate(text, voice, rate=rate, pitch=pitch)
    buffer = io.BytesIO()
    async for chunk in communicate.stream():
        if chunk["type"] == "audio":
            buffer.write(chunk["data"])
    return buffer.getvalue()


class TTSHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=WEB_DIR, **kwargs)

    def do_POST(self):
        if self.path == "/api/tts":
            self.handle_tts()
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
    with socketserver.TCPServer(("", PORT), TTSHandler) as httpd:
        print(f"可乐学古诗服务器已启动: http://localhost:{PORT}")
        print(f"使用微软 Edge Neural TTS，声音自然")
        print(f"按 Ctrl+C 停止")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\n服务器已停止")
