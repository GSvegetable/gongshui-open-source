/* Siri Glass · 声音层
 *
 * 只做两件事，且都不把音频送出去：
 *   1. getUserMedia + AnalyserNode 取本机音量，驱动液滴发光与波纹幅度
 *   2. speechSynthesis 朗读回复，用 boundary 事件驱动波纹
 * 麦克风不可用时自动退回到合成的音节包络，保证演示永远不会哑掉。
 */

(function (global) {
  'use strict';

  function Voice() {
    this.level = 0;          // 平滑后的音量 0..1
    this.raw = 0;
    this.speaking = false;
    this.micState = 'idle';  // idle | asking | on | denied
    this.ctx = null;
    this.analyser = null;
    this.stream = null;
    this.buf = null;
    this.voice = null;       // speechSynthesis 语音
    this.sim = false;        // 是否使用合成包络
    this._simPhase = 0;
    this._simOn = false;
    this._raf = null;
    this._micRequest = 0;
  }

  Voice.prototype.available = function () {
    return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  };

  Voice.prototype.levelSupported = function () {
    return this.available() || typeof speechSynthesis !== 'undefined';
  };

  /* 请求麦克风；被拒绝或无设备时退到合成包络 */
  Voice.prototype.enableMic = function () {
    const self = this;
    if (!this.available()) {
      this.micState = 'denied';
      this.startSim();
      return Promise.resolve(false);
    }
    this.micState = 'asking';
    const requestId = ++this._micRequest;
    return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
      .then(function (stream) {
        if (requestId !== self._micRequest) {
          stream.getTracks().forEach(function (track) { track.stop(); });
          return false;
        }
        self.stream = stream;
        const Ctx = global.AudioContext || global.webkitAudioContext;
        self.ctx = new Ctx();
        const src = self.ctx.createMediaStreamSource(stream);
        self.analyser = self.ctx.createAnalyser();
        self.analyser.fftSize = 1024;
        self.analyser.smoothingTimeConstant = 0.75;
        src.connect(self.analyser);
        self.buf = new Float32Array(self.analyser.fftSize);
        self.micState = 'on';
        self.sim = false;
        self.loop();
        return true;
      })
      .catch(function () {
        if (requestId !== self._micRequest) return false;
        self.micState = 'denied';
        self.startSim();
        return false;
      });
  };

  Voice.prototype.startSim = function () {
    this.sim = true;
    this._simOn = true;
    if (!this._raf) this.loop();
  };

  Voice.prototype.stopSim = function () {
    this._simOn = false;
  };

  Voice.prototype.disableMic = function () {
    this._micRequest++;
    if (this.stream) {
      this.stream.getTracks().forEach(function (track) { track.stop(); });
      this.stream = null;
    }
    if (this.ctx) {
      try { this.ctx.close(); } catch (e) { /* noop */ }
      this.ctx = null;
    }
    this.analyser = null;
    this.buf = null;
    this.raw = 0;
    this.level = 0;
    this.micState = 'idle';
  };

  /* 合成音节包络：模拟一句正在被说的话 */
  Voice.prototype.simLevel = function (dt) {
    if (!this._simOn) return 0;
    this._simPhase += dt;
    const t = this._simPhase;
    const syllable = 0.5 + 0.5 * Math.sin(t * 11.3) * Math.sin(t * 4.1 + 0.7);
    const phrase = 0.55 + 0.45 * Math.sin(t * 1.7);
    const gate = Math.max(0, Math.sin(t * 0.9));
    return Math.max(0, Math.min(1, syllable * phrase * gate));
  };

  Voice.prototype.loop = function () {
    const self = this;
    let last = performance.now();
    const tick = function (now) {
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      if (self.analyser) {
        self.analyser.getFloatTimeDomainData(self.buf);
        let sum = 0;
        for (let i = 0; i < self.buf.length; i++) sum += self.buf[i] * self.buf[i];
        const rms = Math.sqrt(sum / self.buf.length);
        /* 经验映射：安静 ~0.003，讲话 ~0.12 */
        self.raw = Math.max(0, Math.min(1, (rms - 0.004) / 0.09));
      } else {
        self.raw = self.simLevel(dt);
      }
      const k = self.raw > self.level ? 0.30 : 0.10;
      self.level += (self.raw - self.level) * k;
      self._raf = requestAnimationFrame(tick);
    };
    this._raf = requestAnimationFrame(tick);
  };

  /* 朗读：优先中文嗓音；没有就只跑波纹动画 */
  Voice.prototype.speak = function (text, onEnd) {
    const self = this;
    this.stopSpeaking();
    if (typeof speechSynthesis === 'undefined' || !text) {
      this._simulateSpeech(text ? 2.2 : 0, onEnd);
      return false;
    }
    try {
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'zh-CN';
      utter.rate = 1.02;
      utter.pitch = 1.0;
      const voices = speechSynthesis.getVoices() || [];
      const zh = voices.filter(function (v) { return /^zh/i.test(v.lang); });
      if (zh.length) utter.voice = zh[0];
      utter.onstart = function () { self.speaking = true; };
      utter.onboundary = function () { self.raw = Math.max(self.raw, 0.55); };
      utter.onend = function () { self.speaking = false; if (onEnd) onEnd(); };
      utter.onerror = function () { self.speaking = false; if (onEnd) onEnd(); };
      speechSynthesis.speak(utter);
      return true;
    } catch (e) {
      this._simulateSpeech(2.0, onEnd);
      return false;
    }
  };

  /* 没有 TTS 时，用合成包络跑一遍同样的时序 */
  Voice.prototype._simulateSpeech = function (duration, onEnd) {
    const self = this;
    this.speaking = true;
    this.startSim();
    setTimeout(function () {
      self.speaking = false;
      if (onEnd) onEnd();
    }, duration * 1000);
  };

  Voice.prototype.stopSpeaking = function () {
    if (typeof speechSynthesis !== 'undefined') {
      try { speechSynthesis.cancel(); } catch (e) { /* noop */ }
    }
    this.speaking = false;
  };

  global.SiriGlassVoice = Voice;
})(window);
