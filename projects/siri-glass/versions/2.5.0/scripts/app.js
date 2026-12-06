/* Siri Glass · 灵动岛 → Siri 气泡
 *
 * 全部交互只有一件事：轻点顶部的灵动岛，它撑成 iOS 27 那种
 * 黑顶 + 液态玻璃 + Siri 波纹的大气泡；再点一次收回。
 *
 * 麦克风只在本机测音量来驱动波纹，音频不出设备。
 */

(function () {
  'use strict';

  const doc = document;
  const $ = function (s) { return doc.querySelector(s); };

  const bgCanvas = $('#bg');
  const bgCtx = bgCanvas.getContext('2d');
  const glassCanvas = $('#glass');
  const islandHit = $('#island-hit');
  const hint = $('#hint');
  const bubbleHit = $('#bubble-hit');
  const assistantBar = $('#assistant-bar');
  const assistantInput = $('#assistant-input');
  const transcriptEl = $('#transcript');
  const loadingDots = $('#loading-dots');

  let renderer = null;
  let rendererError = '';
  try {
    renderer = new window.SiriGlassRenderer.GlassRenderer(glassCanvas);
  } catch (e) {
    rendererError = e.message || String(e);
  }

  const voice = new window.SiriGlassVoice();
  const compact = Math.min(window.innerWidth, window.innerHeight) < 520;
  const baseDpr = Math.min(window.devicePixelRatio || 1, compact ? 1.75 : 2);
  let dpr = baseDpr;
  const QUALITY = [
    { dpr: baseDpr * 0.7, spec: 4 },
    { dpr: baseDpr * 0.85, spec: 6 },
    { dpr: baseDpr, spec: 9 }
  ];
  const quality = { spec: compact ? 6 : 9, level: compact ? 1 : 2, avg: 16, since: performance.now() };

  const clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  const lerp = function (a, b, t) { return a + (b - a) * t; };

  /* ───────────────────────── 布局 ───────────────────────── */

  const L = {
    compute() {
      const W = window.innerWidth, H = window.innerHeight;
      this.islandHalfX = Math.round(clamp(W * 0.16, 56, 76));
      this.islandHalfY = this.islandHalfX * (37.33 / 126);
      this.islandTop = Math.round(11 * (this.islandHalfX / 63));
      this.bubbleHalfX = Math.round(clamp(Math.min(W * 0.26, H * 0.19), 82, 160));
      this.bubbleHalfY = Math.round(this.bubbleHalfX * 0.78);
      this.bubbleBottom = this.islandTop + this.bubbleHalfY * 2;
      return this;
    }
  };

  /* ───────────────────────── 形变 ───────────────────────── */

  const morph = { value: 0, vel: 0, target: 0 };
  let open = false;
  let uiState = 'closed';
  let intro = 0;
  let recognition = null;
  let transcript = '';

  function stopRecognition() {
    if (recognition) {
      try { recognition.stop(); } catch (e) { /* noop */ }
      recognition = null;
    }
  }

  function startRecognition() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return;
    stopRecognition();
    try {
      recognition = new SpeechRecognition();
      recognition.lang = 'zh-CN';
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.onresult = function (event) {
        let text = '';
        for (let i = 0; i < event.results.length; i++) text += event.results[i][0].transcript;
        transcript = text.trim();
        if (transcriptEl) {
          transcriptEl.textContent = transcript;
          transcriptEl.classList.toggle('is-visible', !!transcript);
        }
      };
      recognition.onerror = function () {};
      recognition.onend = function () { recognition = null; };
      recognition.start();
    } catch (e) { recognition = null; }
  }

  function setState(next) {
    uiState = next;
    /* processing 仍然是展开气泡的视觉状态；不能把 morph 收回，也不能停掉波纹音量驱动 */
    open = next === 'bubble' || next === 'processing';
    morph.target = open ? 1 : 0;
    doc.body.dataset.state = next;
    if (hint) hint.classList.add('is-hidden');

    if (next === 'bubble') {
      if (voice.micState !== 'on' && voice.available()) voice.enableMic();
      else if (!voice.available()) voice.startSim();
      if (!transcript) startRecognition();
    } else if (next === 'processing') {
      /* 停止语音转写，但保留本机麦克风分析/模拟音量，让彩色波纹继续运动 */
      stopRecognition();
      if (voice.micState !== 'on' && !voice.available()) voice.startSim();
    } else {
      stopRecognition();
      voice.stopSim();
      if (voice.disableMic) voice.disableMic();
    }

    if (next === 'input' && assistantInput) {
      assistantInput.value = transcript;
      window.setTimeout(function () { assistantInput.focus(); }, 180);
    }
  }

  function toggle() {
    setState(uiState === 'closed' ? 'bubble' : 'closed');
  }

  /* ───────────────────────── 壁纸 ───────────────────────── */

  function paintWallpaper() {
    const W = Math.max(1, Math.round(window.innerWidth * dpr));
    const H = Math.max(1, Math.round(window.innerHeight * dpr));
    bgCanvas.width = W;
    bgCanvas.height = H;
    bgCanvas.style.width = window.innerWidth + 'px';
    bgCanvas.style.height = window.innerHeight + 'px';
    const source = window.SiriGlassRenderer.buildWallpaper(W, H);
    bgCtx.drawImage(source, 0, 0);
    if (renderer) {
      renderer.setPage(W, H);
      renderer.setWallpaper(source);
    }
  }

  /* ───────────────────────── 主循环 ───────────────────────── */

  const perf = { prev: performance.now() };
  let last = performance.now();

  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;

    /* 自适应画质 */
    quality.avg = quality.avg * 0.92 + (now - perf.prev) * 0.08;
    perf.prev = now;
    if (quality.avg > 26 && quality.level > 0 && now - quality.since > 1500) {
      quality.level--; quality.since = now;
      quality.spec = QUALITY[quality.level].spec; dpr = QUALITY[quality.level].dpr;
    } else if (quality.avg < 13 && quality.level < 2 && now - quality.since > 2500) {
      quality.level++; quality.since = now;
      quality.spec = QUALITY[quality.level].spec; dpr = QUALITY[quality.level].dpr;
    }

    /* 二阶弹簧 */
    const step = Math.min(dt, 1 / 30);
    const omega = 11.0;       // ported from the reference search-pill spring
    const damping = 0.72;     // ported damping ratio
    const acc = omega * omega * (morph.target - morph.value) - 2 * damping * omega * morph.vel;
    morph.vel += acc * step;
    morph.value += morph.vel * step;
    const m = clamp(morph.value, 0, 1);
    const eased = m * m * (3 - 2 * m);

    if (renderer) {
      L.compute();
      const top = L.islandTop;
      /* 胶囊 ⇄ 超椭圆：两个形状各自固定，按进度插值距离场 */
      const pillCy = L.islandTop + L.islandHalfY;
      const sqCy = L.islandTop + L.bubbleHalfY;
      const curCy = lerp(pillCy, sqCy, eased);
      const curHalfX = lerp(L.islandHalfX, L.bubbleHalfX, eased);
      const curHalfY = lerp(L.islandHalfY, L.bubbleHalfY, eased);

      const margin = 46;
      const canvasW = Math.min(window.innerWidth, L.bubbleHalfX * 2 + margin * 2);
      const canvasH = Math.min(window.innerHeight, L.bubbleBottom + margin);
      const canvasLeft = (window.innerWidth - canvasW) / 2;
      renderer.setViewport(canvasLeft, 0, canvasW, canvasH, dpr);

      const cx = (window.innerWidth / 2 - canvasLeft) * dpr;
      const cy = curCy * dpr;

      /* 波纹入场：气泡撑开后逐层错峰亮起 */
      intro += (open ? dt / 0.65 : -dt / 0.35);
      intro = Math.max(0, Math.min(1, intro));

      const level = clamp(voice.level, 0, 1);
      renderer.render({
        time: now / 1000,
        bubble: [cx, cy, curHalfX * dpr, curHalfY * dpr],
        pill: [cx, pillCy * dpr, L.islandHalfX * dpr, L.islandHalfY * dpr],
        sq: [cx, sqCy * dpr, L.bubbleHalfX * dpr, L.bubbleHalfY * dpr],
        prog: eased,
        splitY: (top + Math.min(curHalfY * 2, Math.max(L.islandHalfY * 2, curHalfY * 0.84))) * dpr,
        soft: lerp(1.2, 13, eased) * dpr,
        gate: eased,
        curve: eased * curHalfY * dpr * 0.10,
        intro: intro,
        voice: level,
        speak: voice.speaking ? 1 : 0,
        thickness: curHalfY * dpr * 0.62,
        bezel: curHalfY * dpr * 1.05,
        ior: 1.50,
        disp: 0.085,
        specN: quality.spec
      });
    }

    requestAnimationFrame(frame);
  }

  /* ───────────────────────── 交互 ───────────────────────── */

  islandHit.addEventListener('click', toggle);
  if (bubbleHit) bubbleHit.addEventListener('click', function (e) {
    e.preventDefault();
    e.stopPropagation();
    if (uiState === 'bubble') setState('processing');
  });
  if (assistantBar) assistantBar.addEventListener('click', function (e) {
    e.stopPropagation();
    if (uiState === 'processing') {
      setState('input');
      if (e.target !== assistantInput) e.preventDefault();
    }
  });
  if (assistantInput) {
    assistantInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        transcript = assistantInput.value.trim();
        if (transcriptEl) {
          transcriptEl.textContent = transcript;
          transcriptEl.classList.toggle('is-visible', !!transcript);
        }
        setState('bubble');
      } else if (e.key === 'Escape') {
        setState('closed');
      }
    });
  }
  doc.addEventListener('keydown', function (e) {
    if (e.code === 'Space') { e.preventDefault(); toggle(); }
    else if (e.key === 'Escape' && uiState !== 'closed') { e.preventDefault(); setState('closed'); }
  });

  function onResize() {
    L.compute();
    islandHit.style.width = (L.islandHalfX * 2) + 'px';
    islandHit.style.height = (L.islandHalfY * 2 + 12) + 'px';
    islandHit.style.top = (L.islandTop - 6) + 'px';
    if (bubbleHit) {
      /* 只把胶囊下沿以外的玻璃区域交给气泡点击层，避免与岛屿热区重叠 */
      const islandBottom = L.islandTop + L.islandHalfY * 2;
      bubbleHit.style.width = (L.bubbleHalfX * 2 + 20) + 'px';
      bubbleHit.style.height = Math.max(44, L.bubbleBottom - islandBottom + 24) + 'px';
      bubbleHit.style.top = (islandBottom + 2) + 'px';
    }
    doc.documentElement.style.setProperty('--island-bottom', (L.islandTop + L.islandHalfY * 2) + 'px');
    paintWallpaper();
  }

  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', onResize);

  paintWallpaper();
  onResize();
  if (rendererError && hint) {
    hint.textContent = rendererError;
    hint.classList.add('is-error');
  }
  requestAnimationFrame(frame);
})();
