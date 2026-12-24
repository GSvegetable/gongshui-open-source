/* 山谷一年 · 环境声：风、雨、水、虫鸣、雷、点灯的钟声，全部用 Web Audio 实时合成，
 * 不加载任何音频文件。默认静音，点「声音」按钮或按 M 才启动（浏览器自动播放策略）。 */
(() => {
  'use strict';
  const V = window.Valley;
  let ac = null, master = null, nodes = null;

  function noiseBuffer(seconds) {
    const len = Math.floor(ac.sampleRate * seconds);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = w * 0.6 + last * 6; }
    return buf;
  }

  function cricketBuffer() {
    const len = Math.floor(ac.sampleRate * 2.2);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const d = buf.getChannelData(0);
    const chirps = [0.08, 0.3, 0.52, 1.2, 1.42];
    for (const t0 of chirps) {
      const start = Math.floor(t0 * ac.sampleRate), dur = Math.floor(0.07 * ac.sampleRate);
      for (let i = 0; i < dur && start + i < len; i++) {
        const k = i / dur;
        const env = Math.sin(k * Math.PI) * (0.5 + 0.5 * Math.sin(k * 40));
        d[start + i] = Math.sin(2 * Math.PI * 4350 * (i / ac.sampleRate)) * env * 0.5;
      }
    }
    return buf;
  }

  function loop(buffer, chain) {
    const src = ac.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    let node = src;
    for (const n of chain) { node.connect(n); node = n; }
    node.connect(master);
    src.start();
    return src;
  }

  V.audio = {
    enabled: false,
    supported: !!(window.AudioContext || window.webkitAudioContext),

    start() {
      if (!this.supported || ac) return;
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        ac = new AC();
        master = ac.createGain();
        master.gain.value = 0.0001;
        master.connect(ac.destination);
        const noise = noiseBuffer(3);
        const windF = ac.createBiquadFilter(); windF.type = 'bandpass'; windF.frequency.value = 420; windF.Q.value = 0.7;
        const windG = ac.createGain(); windG.gain.value = 0.0;
        const rainH = ac.createBiquadFilter(); rainH.type = 'highpass'; rainH.frequency.value = 900;
        const rainL = ac.createBiquadFilter(); rainL.type = 'lowpass'; rainL.frequency.value = 7000;
        const rainG = ac.createGain(); rainG.gain.value = 0.0;
        const waterL = ac.createBiquadFilter(); waterL.type = 'lowpass'; waterL.frequency.value = 520;
        const waterG = ac.createGain(); waterG.gain.value = 0.012;
        const cricketG = ac.createGain(); cricketG.gain.value = 0.0;
        loop(noise, [windF, windG]);
        loop(noise, [rainH, rainL, rainG]);
        loop(noise, [waterL, waterG]);
        loop(cricketBuffer(), [cricketG]);
        nodes = { windF, windG, rainG, cricketG, master };
      } catch (err) {
        ac = null;
        nodes = null;
      }
    },

    toggle() {
      if (!this.supported) return false;
      if (!ac) this.start();
      if (!ac) return false;
      this.enabled = !this.enabled;
      if (this.enabled && ac.state === 'suspended') ac.resume();
      const now = ac.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setTargetAtTime(this.enabled ? 0.55 : 0.0001, now, 0.12);
      return this.enabled;
    },

    /* 每帧按天气 / 昼夜调音量 */
    update(S) {
      if (!ac || !nodes || !this.enabled) return;
      const now = ac.currentTime;
      const night = V.skyState.night;
      nodes.windG.gain.setTargetAtTime(0.02 + S.wind * 0.05 + S.w.storm * 0.05, now, 0.4);
      nodes.windF.frequency.setTargetAtTime(320 + S.wind * 320, now, 0.6);
      nodes.rainG.gain.setTargetAtTime(Math.min(0.11, S.w.rain * 0.09 + S.w.storm * 0.05), now, 0.3);
      const season = V.SEASONS[S.season];
      nodes.cricketG.gain.setTargetAtTime(night * (season.id === 'winter' ? 0.0 : 0.045), now, 0.5);
    },

    chime() {
      if (!ac || !this.enabled) return;
      const now = ac.currentTime;
      for (const [freq, gain, dur] of [[880, 0.09, 0.9], [1318.5, 0.05, 0.7]]) {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = 'sine';
        o.frequency.value = freq;
        g.gain.setValueAtTime(gain, now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        o.connect(g); g.connect(master);
        o.start(now); o.stop(now + dur);
      }
    },

    thunder() {
      if (!ac || !this.enabled) return;
      const now = ac.currentTime;
      const src = ac.createBufferSource();
      src.buffer = noiseBuffer(2.2);
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass';
      lp.frequency.setValueAtTime(260, now);
      lp.frequency.exponentialRampToValueAtTime(70, now + 1.8);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.5, now + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 2.0);
      src.connect(lp); lp.connect(g); g.connect(master);
      src.start(now);
    },
  };
})();
