/* ========== 可乐学古诗 应用逻辑 ========== */
(function () {
  "use strict";

  /* ---------- 工具函数 ---------- */
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
  const plainText = (poem) =>
    poem.lines.map(line => line.map(c => c[0]).join("")).join("");

  /* ---------- 状态 ---------- */
  let activeCategory = "全部";
  let activeGrade = "全部";
  let searchKeyword = "";

  /* ---------- 学习记录管理（localStorage） ---------- */
  const recordStore = {
    key: "kele_poem_records",
    load() {
      try { return JSON.parse(localStorage.getItem(this.key)) || {}; }
      catch (e) { return {}; }
    },
    save(data) {
      try { localStorage.setItem(this.key, JSON.stringify(data)); }
      catch (e) {}
    },
    get(id) {
      const all = this.load();
      return all[id] || null;
    },
    set(id, status) {
      const all = this.load();
      all[id] = status;
      this.save(all);
    },
    clear(id) {
      const all = this.load();
      delete all[id];
      this.save(all);
    }
  };

  /* ---------- 初始化 ---------- */
  function init() {
    renderCategoryFilters();
    renderPoemList();
    renderCharGrid();
    initLearn();
    initRecite();
    initRecord();
    bindEvents();
  }

  /* ---------- 事件绑定 ---------- */
  function bindEvents() {
    // 顶部导航 tab
    $$(".tab").forEach(tab => {
      tab.addEventListener("click", () => {
        $$(".tab").forEach(t => t.classList.remove("active"));
        tab.classList.add("active");
        const target = tab.dataset.tab;
        $$(".view").forEach(v => v.classList.remove("active"));
        if (target === "browse") {
          $("#browseView").classList.add("active");
        } else if (target === "learn") {
          $("#learnView").classList.add("active");
        } else if (target === "record") {
          $("#recordView").classList.add("active");
          renderRecord();
        } else if (target === "characters") {
          $("#charactersView").classList.add("active");
        } else if (target === "recite") {
          $("#reciteView").classList.add("active");
        }
      });
    });

    // 品牌点击回首页
    $("#brandHome").addEventListener("click", () => {
      $$(".tab").forEach(t => t.classList.toggle("active", t.dataset.tab === "browse"));
      $$(".view").forEach(v => v.classList.remove("active"));
      $("#browseView").classList.add("active");
      window.scrollTo({ top: 0, behavior: "smooth" });
    });

    // 搜索输入
    $("#searchInput").addEventListener("input", (e) => {
      searchKeyword = e.target.value.trim().toLowerCase();
      renderPoemList();
    });

    // 返回列表
    $("#backBtn").addEventListener("click", () => {
      $("#detailView").classList.remove("active");
      $("#browseView").classList.add("active");
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  /* ---------- 分类筛选 ---------- */
  function renderCategoryFilters() {
    const categories = ["全部", ...new Set(POEMS.map(p => p.category))];
    const wrap = $("#categoryFilters");
    wrap.innerHTML = "";
    // 年级筛选
    const gradeLabel = document.createElement("span");
    gradeLabel.className = "filter-label";
    gradeLabel.textContent = "年级：";
    wrap.appendChild(gradeLabel);
    ["全部", 1, 2, 3, 4, 5, 6].forEach(g => {
      const chip = document.createElement("button");
      chip.className = "filter-chip" + (String(activeGrade) === String(g) ? " active" : "");
      chip.textContent = g === "全部" ? "全部" : (g + "年级");
      chip.addEventListener("click", () => {
        activeGrade = g;
        renderCategoryFilters();
        renderPoemList();
      });
      wrap.appendChild(chip);
    });
    // 分类筛选
    const catLabel = document.createElement("span");
    catLabel.className = "filter-label";
    catLabel.textContent = "分类：";
    wrap.appendChild(catLabel);
    categories.forEach(cat => {
      const chip = document.createElement("button");
      chip.className = "filter-chip" + (cat === activeCategory ? " active" : "");
      chip.textContent = cat;
      chip.addEventListener("click", () => {
        activeCategory = cat;
        renderCategoryFilters();
        renderPoemList();
      });
      wrap.appendChild(chip);
    });
  }

  /* ---------- 古诗列表 ---------- */
  function getFilteredPoems() {
    return POEMS.filter(p => {
      const matchCat = activeCategory === "全部" || p.category === activeCategory;
      const matchGrade = activeGrade === "全部" || p.grade === activeGrade;
      const hay = (p.title + p.author + p.dynasty + plainText(p)).toLowerCase();
      const matchKw = !searchKeyword || hay.includes(searchKeyword);
      return matchCat && matchGrade && matchKw;
    });
  }

  function renderPoemList() {
    const list = getFilteredPoems();
    const wrap = $("#poemList");
    if (list.length === 0) {
      wrap.innerHTML = `<div class="empty-state">😨 没有找到相关古诗，换个关键词试试吧～</div>`;
      return;
    }
    wrap.innerHTML = "";
    list.forEach(poem => {
      const card = document.createElement("div");
      card.className = "poem-card grade-" + poem.grade;
      const status = recordStore.get(poem.id);
      let badge = "";
      if (status === "completed") badge = `<span class="card-badge done">✅ 已掌握</span>`;
      else if (status === "learning") badge = `<span class="card-badge learning">📝 学习中</span>`;
      card.innerHTML = `
        <span class="card-cat">${poem.category}</span>
        <span class="card-grade">${poem.grade}年级</span>
        ${badge}
        <div class="card-title">${poem.title}</div>
        <div class="card-meta">「${poem.dynasty}」${poem.author}</div>
        ${poem.lines.slice(0, 2).map(line =>
          `<div class="card-line">${line.map(c => c[0]).join("")}</div>`
        ).join("")}
      `;
      card.addEventListener("click", () => showDetail(poem.id));
      wrap.appendChild(card);
    });
  }

  /* ---------- 古诗详情 ---------- */
  function showDetail(id) {
    const poem = POEMS.find(p => p.id === id);
    if (!poem) return;
    const detail = $("#poemDetail");
    detail.innerHTML = `
      <div class="detail-header">
        <div class="detail-title">${poem.title}</div>
        <div class="detail-meta">「${poem.dynasty}」${poem.author}</div>
      </div>
      <div class="detail-body">
        <div class="read-toolbar">
          <button class="read-btn play" id="playBtn">🔊 朗读</button>
          <button class="read-btn stop" id="stopBtn" disabled>⏹ 停止</button>
          <button class="read-btn pinyin-toggle" id="pinyinToggle">🔤 隐藏拼音</button>
        </div>
        <div class="poem-text" id="poemText">
          ${poem.lines.map(line => `
            <div class="poem-line">
              ${line.map(c => `
                <div class="char-cell">
                  <span class="char-pinyin">${c[1]}</span>
                  <span class="ch">${c[0]}</span>
                </div>
              `).join("")}
            </div>
          `).join("")}
        </div>

        <div class="info-section">
          <h3>📖 白话翻译</h3>
          <p>${poem.translation}</p>
        </div>

        <div class="info-section">
          <h3>🔍 重点字词</h3>
          <div class="keywords-list">
            ${poem.keywords.map(k => `
              <div class="keyword-item">
                <span class="kw-word">${k.word}</span>
                <span class="kw-meaning">${k.meaning}</span>
              </div>
            `).join("")}
          </div>
        </div>

        <div class="info-section">
          <h3>👤 作者介绍</h3>
          <div class="author-box"><p>${poem.authorInfo}</p></div>
        </div>

        <div class="info-section">
          <h3>🌄 创作背景</h3>
          <div class="bg-box"><p>${poem.background}</p></div>
        </div>
      </div>
    `;

    // 切换视图
    $$(".view").forEach(v => v.classList.remove("active"));
    $("#detailView").classList.add("active");
    window.scrollTo({ top: 0, behavior: "smooth" });

    // 绑定详情页按钮
    bindDetailButtons(poem);
  }

  function bindDetailButtons(poem) {
    const poemText = $("#poemText");
    const playBtn = $("#playBtn");
    const stopBtn = $("#stopBtn");
    const pinyinToggle = $("#pinyinToggle");

    // 拼音显示切换
    pinyinToggle.addEventListener("click", () => {
      const hidden = poemText.classList.toggle("no-pinyin");
      pinyinToggle.textContent = hidden ? "🔤 显示拼音" : "🔤 隐藏拼音";
    });

    // 朗读功能（edge-tts 微软 Neural 语音）
    function setReading(state) {
      playBtn.disabled = state;
      stopBtn.disabled = !state;
      playBtn.textContent = state ? "🔊 朗读中…" : "🔊 朗读";
    }

    // 构建详情页朗读文本
    function buildDetailText() {
      const parts = [];
      parts.push(poem.title);
      parts.push(poem.dynasty + "代，" + poem.author);
      parts.push(plainText(poem));
      parts.push("白话翻译。" + poem.translation);
      if (poem.keywords.length) {
        parts.push("重点字词。" + poem.keywords.map(k => k.word + "，" + k.meaning).join("。"));
      }
      parts.push("作者介绍。" + poem.authorInfo);
      parts.push("创作背景。" + poem.background);
      return parts.join("。");
    }

    playBtn.addEventListener("click", async () => {
      ttsPlayer.stop();
      setReading(true);
      ttsPlayer.onStart = () => setReading(true);
      ttsPlayer.onEnd = () => setReading(false);
      await ttsPlayer._speak(buildDetailText());
      setReading(false);
    });

    stopBtn.addEventListener("click", () => {
      ttsPlayer.stop();
      setReading(false);
    });
  }

  /* ---------- 生字学习 ---------- */
  // 多字词拼音：从诗的逐字拼音中逐字查找拼接（如"碧玉"→"bì yù"）
  function getPinyinForWord(poem, word) {
    const chars = [];
    poem.lines.forEach(line => line.forEach(c => chars.push(c)));
    const parts = [];
    for (const ch of word) {
      const found = chars.find(c => c[0] === ch);
      if (!found) return "";
      parts.push(found[1]);
    }
    return parts.join(" ");
  }

  // 通用 TTS 播放器（基于 edge-tts，回退到 Web Speech API）
  const ttsPlayer = {
    audio: null,
    queue: [],
    idx: 0,
    playing: false,
    onStart: null,
    onEnd: null,
    onItem: null,

    async _speak(text) {
      try {
        const resp = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, voice: "zh-CN-XiaoxiaoNeural", rate: "-10%", pitch: "+0Hz" })
        });
        if (!resp.ok) throw new Error("TTS失败");
        const blob = await resp.blob();
        const url = URL.createObjectURL(blob);
        return await new Promise((resolve, reject) => {
          this.audio = new Audio(url);
          this.audio.onended = () => { URL.revokeObjectURL(url); resolve(); };
          this.audio.onerror = () => { URL.revokeObjectURL(url); reject(new Error("播放失败")); };
          this.audio.play().catch(reject);
        });
      } catch (e) {
        // 回退到 Web Speech API
        const synth = window.speechSynthesis;
        if (synth) {
          return await new Promise((resolve) => {
            const u = new SpeechSynthesisUtterance(text);
            u.lang = "zh-CN";
            u.rate = 0.85;
            u.onend = resolve;
            u.onerror = resolve;
            synth.speak(u);
          });
        }
      }
    },

    async play(list) {
      this.stop();
      this.queue = list;
      this.idx = 0;
      this.playing = true;
      if (this.onStart) this.onStart();
      while (this.playing && this.idx < this.queue.length) {
        const item = this.queue[this.idx];
        if (this.onItem) this.onItem(this.idx);
        await this._speak(item.text);
        this.idx++;
        if (this.playing) await new Promise(r => setTimeout(r, 300));
      }
      this.playing = false;
      if (this.onEnd) this.onEnd();
    },

    stop() {
      this.playing = false;
      if (this.audio) { this.audio.pause(); this.audio = null; }
      window.speechSynthesis.cancel();
      this.queue = [];
      this.idx = 0;
    }
  };

  // 单个字词朗读
  async function speakOne(text) {
    ttsPlayer.stop();
    await ttsPlayer._speak(text);
  }

  function renderCharGrid() {
    // 收集所有重点字词，去重
    const seen = new Set();
    const cards = [];
    POEMS.forEach(poem => {
      poem.keywords.forEach(k => {
        if (!seen.has(k.word)) {
          seen.add(k.word);
          const pinyin = getPinyinForWord(poem, k.word);
          cards.push({ word: k.word, pinyin, meaning: k.meaning, from: poem.title });
        }
      });
    });

    const grid = $("#charGrid");
    grid.innerHTML = "";
    cards.forEach(c => {
      const card = document.createElement("div");
      card.className = "char-card";
      card.innerHTML = `
        <div class="char-inner">
          <div class="char-face char-front">
            <button class="char-read-btn" data-word="${c.word}" title="朗读该字词">🔊</button>
            <div class="front-pinyin">${c.pinyin || ""}</div>
            <div class="big-char">${c.word}</div>
            <div class="from">选自《${c.from}》</div>
            <div class="tap-hint">👆 点击翻面看释义</div>
          </div>
          <div class="char-face char-back">
            <button class="char-read-btn" data-word="${c.word}" title="朗读该字词">🔊</button>
            <div class="bk-pinyin">${c.pinyin || "—"}</div>
            <div class="bk-meaning">${c.meaning}</div>
          </div>
        </div>
      `;
      // 点击卡片翻转
      card.addEventListener("click", () => card.classList.toggle("flipped"));
      // 朗读按钮：阻止冒泡，避免触发翻转
      card.querySelectorAll(".char-read-btn").forEach(btn => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          speakOne(btn.dataset.word);
        });
      });
      grid.appendChild(card);
    });

    // 页面级「朗读本页字词」
    const readAllBtn = $("#readAllChars");
    const stopAllBtn = $("#stopAllChars");
    if (readAllBtn && stopAllBtn) {
      const highlight = (idx) => {
        $$(".char-card").forEach((el, i) => el.classList.toggle("reading", i === idx));
      };
      const clearHighlight = () => $$(".char-card").forEach(el => el.classList.remove("reading"));
      ttsPlayer.onStart = () => {
        readAllBtn.disabled = true;
        stopAllBtn.disabled = false;
      };
      ttsPlayer.onEnd = () => {
        readAllBtn.disabled = false;
        stopAllBtn.disabled = true;
        clearHighlight();
      };
      ttsPlayer.onItem = (idx) => highlight(idx);
      readAllBtn.addEventListener("click", () => {
        // 立即更新按钮状态（不依赖可能被覆盖的全局回调）
        readAllBtn.disabled = true;
        stopAllBtn.disabled = false;
        // 重新绑定本页回调，防止被详情页朗读覆盖
        ttsPlayer.onStart = () => {
          readAllBtn.disabled = true;
          stopAllBtn.disabled = false;
        };
        ttsPlayer.onEnd = () => {
          readAllBtn.disabled = false;
          stopAllBtn.disabled = true;
          clearHighlight();
        };
        ttsPlayer.onItem = (idx) => highlight(idx);
        // 依次朗读「字词 + 释义」
        ttsPlayer.play(cards.map(c => ({ text: c.word + "。" + c.meaning })));
      });
      stopAllBtn.addEventListener("click", () => {
        ttsPlayer.stop();
        readAllBtn.disabled = false;
        stopAllBtn.disabled = true;
        clearHighlight();
      });
    }
  }

  /* ---------- 古诗学习（逐字重建） ---------- */
  let learnState = {
    poemId: null,
    sequence: [],   // [{char, section, lineIdx, selected}]
    cursor: 0,      // 当前待填位置
    submitted: false
  };
  let charPoolCache = null;

  // 所有诗中出现过的字（去重），作为干扰字来源
  function getCharPool() {
    if (charPoolCache) return charPoolCache;
    const set = new Set();
    POEMS.forEach(p => {
      p.author.split("").forEach(c => set.add(c));
      p.title.split("").forEach(c => set.add(c));
      p.lines.forEach(line => line.forEach(c => set.add(c[0])));
    });
    charPoolCache = Array.from(set);
    return charPoolCache;
  }

  // 为给定正确字生成 20 个选项（1 正确 + 19 干扰），打乱顺序
  function generateOptions(correctChar) {
    const pool = getCharPool().filter(c => c !== correctChar);
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const options = [correctChar, ...pool.slice(0, 19)];
    for (let i = options.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [options[i], options[j]] = [options[j], options[i]];
    }
    return options;
  }

  // 按顺序构建：作者 → 题目 → 诗句
  function buildSequence(poem) {
    const seq = [];
    poem.author.split("").forEach(ch => seq.push({ char: ch, section: "作者", selected: null }));
    poem.title.split("").forEach(ch => seq.push({ char: ch, section: "题目", selected: null }));
    poem.lines.forEach((line, li) => {
      line.forEach(c => seq.push({ char: c[0], section: "诗句", lineIdx: li, selected: null }));
    });
    return seq;
  }

  // 找下一个空位
  function nextEmpty(seq) {
    for (let i = 0; i < seq.length; i++) if (seq[i].selected === null) return i;
    return seq.length;
  }

  function initLearn() {
    $("#learnView").innerHTML = `
      <div class="page-head">
        <h2>🎓 古诗学习</h2>
        <p class="hint">选择一首古诗，按顺序从 20 个备选字中点出正确的字，重建整首诗！</p>
      </div>
      <div class="learn-setup">
        <label>选择古诗：</label>
        <select id="learnSelect">
          ${POEMS.map(p => `<option value="${p.id}">${p.title} · ${p.author}</option>`).join("")}
        </select>
        <button class="quiz-btn submit" id="learnStart">开始学习</button>
        <button class="quiz-btn next" id="learnVoice">🎤 语音背诵</button>
      </div>
      <div id="learnArea"></div>
    `;
    $("#learnStart").addEventListener("click", startLearn);
    $("#learnVoice").addEventListener("click", startVoiceRecite);
  }

  /* ---------- 语音背诵（服务器端 Vosk 识别，无需联网 Google） ---------- */
  let voiceState = {
    stream: null,
    audioContext: null,
    source: null,
    processor: null,
    analyser: null,
    levelTimer: null,
    recording: false,
    pcmChunks: []  // 存储 PCM Float32 数据块
  };

  // 停止录音并释放资源
  function stopRecording() {
    voiceState.recording = false;
    if (voiceState.levelTimer) {
      cancelAnimationFrame(voiceState.levelTimer);
      voiceState.levelTimer = null;
    }
    if (voiceState.processor) {
      try { voiceState.processor.disconnect(); } catch (e) {}
      voiceState.processor = null;
    }
    if (voiceState.source) {
      try { voiceState.source.disconnect(); } catch (e) {}
      voiceState.source = null;
    }
    if (voiceState.analyser) {
      try { voiceState.analyser.disconnect(); } catch (e) {}
      voiceState.analyser = null;
    }
    if (voiceState.audioContext) {
      try { voiceState.audioContext.close(); } catch (e) {}
      voiceState.audioContext = null;
    }
    if (voiceState.stream) {
      voiceState.stream.getTracks().forEach(t => t.stop());
      voiceState.stream = null;
    }
  }

  // 将 PCM Float32 数据编码为 WAV (16-bit PCM, 单声道)
  function encodeWAV(samples, sampleRate) {
    const buffer = new ArrayBuffer(44 + samples.length * 2);
    const view = new DataView(buffer);

    // WAV 文件头
    const writeString = (offset, str) => {
      for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
    };
    writeString(0, "RIFF");
    view.setUint32(4, 36 + samples.length * 2, true);
    writeString(8, "WAVE");
    writeString(12, "fmt ");
    view.setUint32(16, 16, true);          // fmt chunk size
    view.setUint16(20, 1, true);           // PCM format
    view.setUint16(22, 1, true);           // 单声道
    view.setUint32(24, sampleRate, true);  // 采样率
    view.setUint32(28, sampleRate * 2, true); // 字节率
    view.setUint16(32, 2, true);           // 块对齐
    view.setUint16(34, 16, true);          // 位深
    writeString(36, "data");
    view.setUint32(40, samples.length * 2, true);

    // 写入 PCM 样本（Float32 转 Int16）
    let offset = 44;
    for (let i = 0; i < samples.length; i++) {
      const s = Math.max(-1, Math.min(1, samples[i]));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
      offset += 2;
    }
    return new Blob([buffer], { type: "audio/wav" });
  }

  function startVoiceRecite() {
    const id = parseInt($("#learnSelect").value, 10);
    const poem = POEMS.find(p => p.id === id);
    if (!poem) return;

    // 先停止可能正在进行的录音
    stopRecording();

    const area = $("#learnArea");
    // 目标文本：作者 + 题目 + 诗句
    const targetText = poem.author + poem.title + poem.lines.map(line => line.map(c => c[0]).join("")).join("");

    area.innerHTML = `
      <div class="learn-card voice-card">
        <div class="voice-header">
          <h3>🎤 语音背诵《${poem.title}》</h3>
          <p class="voice-target">请大声背诵这首古诗（作者 + 题目 + 诗句），背完后点击「停止录音」</p>
        </div>
        <div class="voice-status" id="voiceStatus">
          <span class="voice-icon">🎤</span>
          <span class="voice-hint">点击下方按钮开始录音，然后背诵古诗</span>
        </div>
        <div class="voice-meter-wrap" id="voiceMeterWrap" style="display:none;">
          <div class="voice-meter-label">麦克风音量</div>
          <div class="voice-meter-bar"><div class="voice-meter-fill" id="voiceMeterFill"></div></div>
        </div>
        <div class="voice-recognized" id="voiceRecognized"></div>
        <div class="voice-result" id="voiceResult"></div>
        <div class="voice-actions">
          <button class="quiz-btn submit" id="voiceStart">🔴 开始录音</button>
          <button class="quiz-btn next" id="voiceStop" disabled>⏹ 停止录音</button>
          <button class="quiz-btn next" id="voiceBack">← 返回学习</button>
        </div>
      </div>
    `;

    const startBtn = $("#voiceStart");
    const stopBtn = $("#voiceStop");
    const statusEl = $("#voiceStatus");
    const recognizedEl = $("#voiceRecognized");
    const resultEl = $("#voiceResult");
    const meterWrap = $("#voiceMeterWrap");
    const meterFill = $("#voiceMeterFill");

    // 启动音量可视化
    function startLevelMeter() {
      const data = new Uint8Array(voiceState.analyser.frequencyBinCount);
      const update = () => {
        if (!voiceState.analyser || !voiceState.recording) return;
        voiceState.analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i];
        const avg = sum / data.length;
        const level = Math.min(100, Math.round(avg * 2.5));
        meterFill.style.width = level + "%";
        if (level > 15) meterFill.classList.add("active");
        else meterFill.classList.remove("active");
        voiceState.levelTimer = requestAnimationFrame(update);
      };
      update();
    }

    // 开始录音
    startBtn.addEventListener("click", async () => {
      recognizedEl.innerHTML = "";
      resultEl.innerHTML = "";
      startBtn.disabled = true;
      statusEl.innerHTML = `<span class="voice-icon listening">🎤</span><span class="voice-hint">正在请求麦克风权限…</span>`;

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
            channelCount: 1,       // 强制单声道
            sampleRate: 16000      // 16kHz 采样率，匹配 vosk 模型
          }
        });
        voiceState.stream = stream;
        voiceState.pcmChunks = [];

        // 创建 AudioContext（指定采样率 16kHz）
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        voiceState.audioContext = new AudioCtx({ sampleRate: 16000 });
        // 如果浏览器忽略 sampleRate 参数，用实际值
        const actualSampleRate = voiceState.audioContext.sampleRate;
        console.log("[Voice] AudioContext 采样率:", actualSampleRate);

        voiceState.source = voiceState.audioContext.createMediaStreamSource(stream);
        voiceState.analyser = voiceState.audioContext.createAnalyser();
        voiceState.analyser.fftSize = 256;
        voiceState.source.connect(voiceState.analyser);

        // 用 ScriptProcessorNode 录制 PCM（4096 样本缓冲）
        const bufferSize = 4096;
        voiceState.processor = voiceState.audioContext.createScriptProcessor(bufferSize, 1, 1);
        voiceState.processor.onaudioprocess = (e) => {
          if (!voiceState.recording) return;
          const input = e.inputBuffer.getChannelData(0);
          // 复制一份数据（原缓冲会被复用）
          voiceState.pcmChunks.push(new Float32Array(input));
        };
        voiceState.source.connect(voiceState.processor);
        voiceState.processor.connect(voiceState.audioContext.destination);

        // 启动录音
        voiceState.recording = true;
        stopBtn.disabled = false;
        meterWrap.style.display = "block";
        startLevelMeter();
        statusEl.innerHTML = `<span class="voice-icon listening">🔴</span><span class="voice-hint">录音中…请大声背诵</span>`;
        console.log("[Voice] 录音已启动, 采样率:", actualSampleRate);

      } catch (micErr) {
        console.error("[Voice] 麦克风获取失败:", micErr);
        startBtn.disabled = false;
        let hint = "麦克风获取失败";
        if (micErr.name === "NotAllowedError" || micErr.name === "PermissionDeniedError") {
          hint = "麦克风权限被拒绝。请点击浏览器地址栏左侧的锁/麦克风图标，允许麦克风权限后重试";
        } else if (micErr.name === "NotFoundError" || micErr.name === "DevicesNotFoundError") {
          hint = "未检测到麦克风设备，请检查麦克风是否已连接";
        } else if (micErr.name === "NotReadableError") {
          hint = "麦克风被其他程序占用，请关闭占用麦克风的程序后重试";
        } else {
          hint = "麦克风获取失败：" + (micErr.message || micErr.name);
        }
        statusEl.innerHTML = `<span class="voice-icon">⚠️</span><span class="voice-hint">${hint}</span>`;
      }
    });

    // 停止录音并上传识别
    stopBtn.addEventListener("click", async () => {
      if (!voiceState.recording) return;
      voiceState.recording = false;
      stopBtn.disabled = true;
      statusEl.innerHTML = `<span class="voice-icon listening">⏳</span><span class="voice-hint">录音结束，正在识别…</span>`;
      meterFill.style.width = "0%";
      meterFill.classList.remove("active");

      const sampleRate = voiceState.audioContext ? voiceState.audioContext.sampleRate : 16000;

      // 合并 PCM 数据
      const totalLength = voiceState.pcmChunks.reduce((acc, c) => acc + c.length, 0);
      console.log("[Voice] PCM 样本数:", totalLength, "采样率:", sampleRate);

      if (totalLength < sampleRate * 0.5) {  // 少于 0.5 秒
        statusEl.innerHTML = `<span class="voice-icon">⚠️</span><span class="voice-hint">录音太短，请大声背诵后重试</span>`;
        startBtn.disabled = false;
        stopRecording();
        return;
      }

      const pcmData = new Float32Array(totalLength);
      let offset = 0;
      for (const chunk of voiceState.pcmChunks) {
        pcmData.set(chunk, offset);
        offset += chunk.length;
      }

      // 如果采样率不是 16kHz，需要重采样（简单线性插值）
      let finalData = pcmData;
      let finalRate = sampleRate;
      if (sampleRate !== 16000) {
        const ratio = 16000 / sampleRate;
        const newLength = Math.round(totalLength * ratio);
        finalData = new Float32Array(newLength);
        for (let i = 0; i < newLength; i++) {
          const srcIdx = i / ratio;
          const idx1 = Math.floor(srcIdx);
          const idx2 = Math.min(idx1 + 1, totalLength - 1);
          const frac = srcIdx - idx1;
          finalData[i] = pcmData[idx1] * (1 - frac) + pcmData[idx2] * frac;
        }
        finalRate = 16000;
        console.log("[Voice] 重采样到 16kHz, 新样本数:", newLength);
      }

      // 编码为 WAV
      const wavBlob = encodeWAV(finalData, finalRate);
      console.log("[Voice] WAV 大小:", wavBlob.size, "字节");

      // 释放录音资源
      stopRecording();

      try {
        const resp = await fetch("/api/asr", {
          method: "POST",
          headers: { "Content-Type": "audio/wav" },
          body: wavBlob
        });

        if (!resp.ok) {
          const errData = await resp.json().catch(() => ({}));
          throw new Error(errData.error || `服务器错误 ${resp.status}`);
        }

        const data = await resp.json();
        const text = data.text || "";
        console.log("[Voice] 识别结果:", text);

        // 显示识别内容
        const clean = (s) => s.replace(/[，。、！？\s,.\!?;；：:""''""']/g, "");
        const cleanText = clean(text);
        if (cleanText) {
          recognizedEl.innerHTML = `<div class="recognized-label">识别内容：</div><div class="recognized-text">${cleanText}</div>`;
        } else {
          recognizedEl.innerHTML = `<div class="recognized-label">识别内容：</div><div class="recognized-text placeholder">（未识别到内容）</div>`;
        }

        statusEl.innerHTML = `<span class="voice-icon">✅</span><span class="voice-hint">识别完成，正在比对…</span>`;
        compareVoiceResult(text, targetText, poem, resultEl);

      } catch (err) {
        console.error("[Voice] 识别失败:", err);
        statusEl.innerHTML = `<span class="voice-icon">⚠️</span><span class="voice-hint">识别失败：${err.message}</span>`;
      }

      startBtn.disabled = false;
    });

    // 返回学习
    $("#voiceBack").addEventListener("click", () => {
      stopRecording();
      startLearn();
    });
  }

  // 语音背诵结果比对
  function compareVoiceResult(finalText, targetText, poem, resultEl) {
    const clean = (s) => s.replace(/[，。、！？\s,.\!?;；：:""''""']/g, "");
    const recognized = clean(finalText);
    const target = clean(targetText);

    if (!recognized) {
      resultEl.innerHTML = `<div class="voice-result wrong">没有识别到语音内容，请重试～</div>`;
      return;
    }

    if (recognized === target) {
      const cheers = ["🏆 太棒了！一字不差背对了！", "🌟 厉害！背诵小达人！", "🎉 完美！给你点赞！"];
      resultEl.innerHTML = `<div class="voice-result correct">${cheers[Math.floor(Math.random() * cheers.length)]}</div>`;
      recordStore.set(poem.id, "completed");
    } else {
      // 找出差异
      const diffs = findDiff(recognized, target);
      resultEl.innerHTML = `
        <div class="voice-result wrong">
          💡 还差一点点，再试一次吧！<br>
          <span class="diff-detail">共 ${diffs.wrongCount} 处不同</span>
        </div>
        <div class="voice-compare">
          <div class="compare-row"><span class="compare-label">你背的：</span><span class="compare-text">${diffs.recognizedHTML}</span></div>
          <div class="compare-row"><span class="compare-label">正确的：</span><span class="compare-text">${diffs.targetHTML}</span></div>
        </div>
      `;
      recordStore.set(poem.id, "learning");
    }
  }

  // 比对两段文本，标记差异（逐字高亮）
  function findDiff(recognized, target) {
    const recChars = recognized.split("");
    const tgtChars = target.split("");
    const maxLen = Math.max(recChars.length, tgtChars.length);
    let wrongCount = 0;
    let recHTML = "";
    let tgtHTML = "";

    for (let i = 0; i < maxLen; i++) {
      const r = recChars[i] || "";
      const t = tgtChars[i] || "";
      if (r === t) {
        recHTML += `<span class="char-ok">${r}</span>`;
        tgtHTML += `<span class="char-ok">${t}</span>`;
      } else {
        wrongCount++;
        if (r) recHTML += `<span class="char-wrong">${r}</span>`;
        if (t) tgtHTML += `<span class="char-wrong">${t}</span>`;
      }
    }
    return { wrongCount, recognizedHTML: recHTML, targetHTML: tgtHTML };
  }

  function startLearn() {
    const id = parseInt($("#learnSelect").value, 10);
    const poem = POEMS.find(p => p.id === id);
    if (!poem) return;
    learnState = {
      poemId: id,
      sequence: buildSequence(poem),
      cursor: 0,
      submitted: false
    };
    renderLearn();
  }

  function renderLearn() {
    const area = $("#learnArea");
    const seq = learnState.sequence;
    const poem = POEMS.find(p => p.id === learnState.poemId);
    if (!seq.length) { area.innerHTML = ""; return; }

    const cursor = learnState.cursor;
    const submitted = learnState.submitted;
    const allFilled = seq.every(s => s.selected !== null);

    // 分区构建 slot HTML
    const groups = { "作者": [], "题目": [], "诗句": [] };
    seq.forEach((s, i) => groups[s.section].push({ ...s, i }));
    // 诗句按行分组
    const poemLines = [];
    groups["诗句"].forEach(s => {
      if (!poemLines[s.lineIdx]) poemLines[s.lineIdx] = [];
      poemLines[s.lineIdx].push(s);
    });

    function slotHTML(slot) {
      const cls = ["learn-slot"];
      if (submitted && slot.selected !== null) {
        cls.push(slot.selected === slot.char ? "correct" : "wrong");
      }
      if (!submitted && slot.i === cursor) cls.push("current");
      if (slot.selected !== null) cls.push("filled");
      const txt = slot.selected !== null ? slot.selected : "";
      const clickable = !submitted && slot.selected !== null ? `data-edit="${slot.i}"` : "";
      return `<span class="${cls.join(" ")}" ${clickable}>${txt}</span>`;
    }

    let slotsHTML = "";
    slotsHTML += `<div class="learn-section"><div class="section-label">✍️ 作者</div><div class="slot-row">${groups["作者"].map(slotHTML).join("")}</div></div>`;
    slotsHTML += `<div class="learn-section"><div class="section-label">📜 题目</div><div class="slot-row">${groups["题目"].map(slotHTML).join("")}</div></div>`;
    slotsHTML += `<div class="learn-section"><div class="section-label">📖 诗句</div><div class="poem-slot-lines">${poemLines.map(line => `<div class="slot-line">${line.map(slotHTML).join("")}</div>`).join("")}</div></div>`;

    // 选项区：未填完且未提交时显示
    let optionsHTML = "";
    if (!allFilled && !submitted && cursor < seq.length) {
      const options = generateOptions(seq[cursor].char);
      optionsHTML = `
        <div class="learn-options">
          <div class="options-hint">请选择第 <b>${cursor + 1}</b> 个字（共 ${seq.length} 字）</div>
          <div class="options-grid">
            ${options.map(c => `<button class="option-btn" data-char="${c}">${c}</button>`).join("")}
          </div>
        </div>`;
    }

    // 操作区
    let actionsHTML = "";
    if (allFilled || submitted) {
      actionsHTML = `
        <div class="learn-actions">
          <button class="quiz-btn submit" id="learnSubmit">${submitted ? "重新提交" : "✅ 提交答案"}</button>
          <button class="quiz-btn next" id="learnRetry" style="display:${submitted ? "inline-block" : "none"};">🔁 再试一次</button>
          <button class="quiz-btn next" id="learnReset">🔄 重新开始</button>
        </div>`;
    }

    // 结果区
    let resultHTML = "";
    if (submitted) {
      const wrong = seq.filter(s => s.selected !== s.char).length;
      if (wrong === 0) {
        const cheers = ["🏆 太棒了！整首诗一字不差，全记住了！", "🌟 厉害！你就是小诗人！", "🎉 完美！给你点赞！"];
        resultHTML = `<div class="learn-result correct">${cheers[Math.floor(Math.random() * cheers.length)]}</div>`;
      } else {
        resultHTML = `<div class="learn-result wrong">💡 共有 <b>${wrong}</b> 个字标红了，再想想，点「再试一次」修改后重新提交。</div>`;
      }
    }

    area.innerHTML = `
      <div class="learn-card">
        <div class="learn-progress">已填 ${seq.filter(s => s.selected !== null).length} / ${seq.length} 字 · 《${poem.title}》</div>
        ${slotsHTML}
        ${optionsHTML}
        ${actionsHTML}
        ${resultHTML}
      </div>
    `;

    // 选项点击：填入当前位，光标跳到下一个空位
    $$("#learnArea .option-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        if (cursor >= seq.length || submitted) return;
        seq[cursor].selected = btn.dataset.char;
        learnState.cursor = nextEmpty(seq);
        renderLearn();
      });
    });

    // 点击已填字：从该处重做（清空它及之后所有）
    $$("#learnArea .learn-slot[data-edit]").forEach(el => {
      el.addEventListener("click", () => {
        const idx = parseInt(el.dataset.edit, 10);
        for (let k = idx; k < seq.length; k++) seq[k].selected = null;
        learnState.cursor = idx;
        learnState.submitted = false;
        renderLearn();
      });
    });

    const submitBtn = $("#learnSubmit");
    if (submitBtn) submitBtn.addEventListener("click", () => {
      learnState.submitted = true;
      // 记录学习状态：全对为「已掌握」，否则为「学习中」
      const wrongCount = seq.filter(s => s.selected !== s.char).length;
      recordStore.set(learnState.poemId, wrongCount === 0 ? "completed" : "learning");
      renderLearn();
    });

    const retryBtn = $("#learnRetry");
    if (retryBtn) retryBtn.addEventListener("click", () => {
      // 仅清空错误项，保留正确项
      seq.forEach(s => { if (s.selected !== s.char) s.selected = null; });
      learnState.submitted = false;
      learnState.cursor = nextEmpty(seq);
      renderLearn();
    });

    const resetBtn = $("#learnReset");
    if (resetBtn) resetBtn.addEventListener("click", startLearn);
  }

  /* ---------- 学习记录 ---------- */
  let recordActiveGrade = "全部";

  function initRecord() {
    // 初始渲染（真正渲染在切到该 tab 时触发）
    renderRecordGradeTabs();
  }

  function renderRecordGradeTabs() {
    const wrap = $("#recordGradeTabs");
    if (!wrap) return;
    wrap.innerHTML = "";
    ["全部", 1, 2, 3, 4, 5, 6].forEach(g => {
      const chip = document.createElement("button");
      chip.className = "filter-chip" + (String(recordActiveGrade) === String(g) ? " active" : "");
      chip.textContent = g === "全部" ? "全部年级" : (g + "年级");
      chip.addEventListener("click", () => {
        recordActiveGrade = g;
        renderRecord();
      });
      wrap.appendChild(chip);
    });
  }

  function renderRecord() {
    renderRecordGradeTabs();
    const records = recordStore.load();
    const all = POEMS;
    const filtered = all.filter(p => recordActiveGrade === "全部" || p.grade === recordActiveGrade);

    // 统计
    const total = filtered.length;
    const completed = filtered.filter(p => records[p.id] === "completed").length;
    const learning = filtered.filter(p => records[p.id] === "learning").length;
    const notStarted = total - completed - learning;
    const rate = total ? Math.round((completed / total) * 100) : 0;

    const summary = $("#recordSummary");
    summary.innerHTML = `
      <div class="record-stats">
        <div class="stat-item done"><span class="stat-num">${completed}</span><span class="stat-label">已掌握</span></div>
        <div class="stat-item learning"><span class="stat-num">${learning}</span><span class="stat-label">学习中</span></div>
        <div class="stat-item todo"><span class="stat-num">${notStarted}</span><span class="stat-label">未学习</span></div>
        <div class="stat-item total"><span class="stat-num">${total}</span><span class="stat-label">总数</span></div>
      </div>
      <div class="record-progress-bar">
        <div class="progress-fill" style="width:${rate}%"></div>
        <span class="progress-text">掌握进度 ${rate}%</span>
      </div>
    `;

    // 列表
    const list = $("#recordList");
    if (filtered.length === 0) {
      list.innerHTML = `<div class="empty-state">该年级暂无古诗～</div>`;
      return;
    }
    list.innerHTML = "";
    filtered.forEach(poem => {
      const status = records[poem.id];
      let statusCls = "todo";
      let statusText = "未学习";
      if (status === "completed") { statusCls = "done"; statusText = "✅ 已掌握"; }
      else if (status === "learning") { statusCls = "learning"; statusText = "📝 学习中"; }
      const card = document.createElement("div");
      card.className = "record-card " + statusCls;
      card.innerHTML = `
        <div class="record-info">
          <span class="record-grade-tag">${poem.grade}年级</span>
          <span class="record-title">${poem.title}</span>
          <span class="record-meta">「${poem.dynasty}」${poem.author}</span>
        </div>
        <span class="record-status ${statusCls}">${statusText}</span>
      `;
      card.addEventListener("click", () => {
        // 跳到古诗学习并选中该诗
        $$(".tab").forEach(t => t.classList.toggle("active", t.dataset.tab === "learn"));
        $$(".view").forEach(v => v.classList.remove("active"));
        $("#learnView").classList.add("active");
        $("#learnSelect").value = poem.id;
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
      list.appendChild(card);
    });
  }

  /* ---------- 背诵自测 ---------- */
  let reciteState = {
    poemId: null,
    questionIdx: 0,
    score: 0,
    total: 0
  };

  function initRecite() {
    const box = $("#reciteBox");
    box.innerHTML = `
      <div class="recite-select">
        <label>选择古诗：</label>
        <select id="reciteSelect">
          ${POEMS.map(p => `<option value="${p.id}">${p.title} · ${p.author}</option>`).join("")}
        </select>
        <button class="quiz-btn submit" id="reciteStart" style="margin-left:8px;">开始自测</button>
      </div>
      <div id="quizArea"></div>
    `;
    $("#reciteStart").addEventListener("click", startQuiz);
  }

  function startQuiz() {
    const id = parseInt($("#reciteSelect").value, 10);
    const poem = POEMS.find(p => p.id === id);
    if (!poem) return;

    // 为每句生成一道填空题（随机挖一个字）
    const questions = poem.lines.map(line => {
      const blankIdx = Math.floor(Math.random() * line.length);
      return {
        line: line,
        blankIdx: blankIdx,
        answer: line[blankIdx][0]
      };
    });

    reciteState = {
      poemId: id,
      questions: questions,
      questionIdx: 0,
      score: 0,
      total: questions.length
    };
    renderQuestion();
  }

  function renderQuestion() {
    const area = $("#quizArea");
    const q = reciteState.questions[reciteState.questionIdx];

    area.innerHTML = `
      <div class="quiz-card">
        <div class="quiz-meta">第 ${reciteState.questionIdx + 1} / ${reciteState.total} 题</div>
        <div class="quiz-prompt">请填出空缺的字：</div>
        <div class="quiz-title">${POEMS.find(p => p.id === reciteState.poemId).title}</div>
        <div class="quiz-lines">
          ${q.line.map((c, i) =>
            i === q.blankIdx
              ? `<span class="quiz-blank" id="quizBlank">？</span>`
              : `<span class="char-cell" style="display:inline-flex;"><span class="ch">${c[0]}</span></span>`
          ).join("")}
        </div>
        <input type="text" class="quiz-input" id="quizInput" maxlength="1" autocomplete="off" placeholder="输入一个字">
        <div class="quiz-actions">
          <button class="quiz-btn submit" id="quizSubmit">提交答案</button>
          <button class="quiz-btn next" id="quizNext" style="display:none;">下一题</button>
        </div>
        <div class="quiz-result" id="quizResult"></div>
      </div>
    `;

    const input = $("#quizInput");
    input.focus();
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") handleSubmit();
    });
    $("#quizSubmit").addEventListener("click", handleSubmit);
    $("#quizNext").addEventListener("click", handleNext);
  }

  function handleSubmit() {
    const q = reciteState.questions[reciteState.questionIdx];
    const input = $("#quizInput");
    const blank = $("#quizBlank");
    const result = $("#quizResult");
    const userAns = input.value.trim();

    if (!userAns) {
      result.textContent = "请输入一个字哦～";
      result.className = "quiz-result wrong";
      return;
    }

    const correct = userAns === q.answer;
    blank.textContent = userAns;
    if (correct) {
      blank.classList.add("filled");
      result.textContent = "🎉 答对了！真棒！";
      result.className = "quiz-result correct";
      reciteState.score++;
    } else {
      blank.classList.add("wrong");
      result.textContent = `💡 再想想，正确答案是「${q.answer}」`;
      result.className = "quiz-result wrong";
    }

    input.disabled = true;
    $("#quizSubmit").style.display = "none";
    $("#quizNext").style.display = "inline-block";
  }

  function handleNext() {
    reciteState.questionIdx++;
    if (reciteState.questionIdx >= reciteState.total) {
      showReciteResult();
    } else {
      renderQuestion();
    }
  }

  function showReciteResult() {
    const area = $("#quizArea");
    const poem = POEMS.find(p => p.id === reciteState.poemId);
    const rate = Math.round((reciteState.score / reciteState.total) * 100);
    let comment = "";
    if (rate === 100) comment = "🏆 太厉害了，全部答对！背诵小达人就是你！";
    else if (rate >= 60) comment = "👍 不错哦，继续加油！";
    else comment = "💪 别灰心，多读几遍一定能背下来！";

    area.innerHTML = `
      <div class="quiz-card">
        <div class="quiz-title">自测完成！</div>
        <div style="text-align:center;font-size:18px;margin:16px 0;">《${poem.title}》</div>
        <div class="quiz-score">
          得分：${reciteState.score} / ${reciteState.total} （${rate}分）<br>
          ${comment}
        </div>
        <div class="quiz-actions">
          <button class="quiz-btn submit" id="quizRetry">再做一次</button>
          <button class="quiz-btn next" id="quizChange">换一首</button>
        </div>
      </div>
    `;
    $("#quizRetry").addEventListener("click", startQuiz);
    $("#quizChange").addEventListener("click", () => {
      $("#quizArea").innerHTML = "";
      $("#reciteSelect").focus();
    });
  }

  /* ---------- 启动 ---------- */
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
