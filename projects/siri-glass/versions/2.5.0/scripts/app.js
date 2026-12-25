/* Siri Glass 2.5.0 · 灵动岛 → Siri 卡片
 *
 * 打开态按苹果灵动岛的设计语言重建：
 *   纯黑胶囊（126×37.33 的比例）→ 宽度先展开、高度随后跟上的超椭圆卡片，
 *   足够大的连续圆角、极细的顶边高光、内容从中央错峰淡入。
 *
 * 形状由四个欠阻尼弹簧逐帧驱动（宽 / 高 / 圆角 / 内容），
 * 所以展开与收起都是连续的，不会出现「尺寸突然跳一下」。
 * 内容区只画两样东西：Siri 光球（canvas）与声波条（canvas）。
 */

(function () {
  'use strict';

  const doc = document;
  const $ = function (s) { return doc.querySelector(s); };

  const bgCanvas = $('#bg');
  const bgCtx = bgCanvas.getContext('2d');
  const island = $('#island-hit');
  const content = $('#island-content');
  const titleEl = $('#island-title');
  const orbCanvas = $('#orb');
  const orbCtx = orbCanvas.getContext('2d');
  const waveCanvas = $('#wave');
  const waveCtx = waveCanvas.getContext('2d');
  const hint = $('#hint');

  const clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  const lerp = function (a, b, t) { return a + (b - a) * t; };
  const ease = function (t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const TAU = Math.PI * 2;

  const reduceMotion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  const voice = new window.SiriGlassVoice();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  /* ───────────────────────── 尺寸（CSS px） ───────────────────────── */

  const L = {
    W: 0, H: 0,
    closedW: 126, closedH: 37.33, closedR: 18.665,
    openW: 360, openH: 104, openR: 42,
    top: 11, split: 0,
    compute: function () {
      const W = window.innerWidth, H = window.innerHeight;
      const compact = Math.min(W, H) < 520;
      /* 收起态：与苹果灵动岛同样的 126 : 37.33 比例，两端半圆 */
      this.closedW = Math.round(clamp(W * 0.16, 56, 76) * 2);
      this.closedH = this.closedW * (37.33 / 126);
      this.closedR = this.closedH / 2;
      /* 展开态：接近屏宽、圆角约等于 0.40 倍高度（苹果展开卡片的连续圆角观感） */
      this.openW = Math.round(Math.min(W - (compact ? 24 : 44), 420));
      this.openH = Math.round(clamp(this.openW * 0.285, compact ? 88 : 96, 112));
      this.openR = Math.round(this.openH * 0.40);
      this.top = Math.round(11 * (this.closedW / 126));
      this.split = this.top + this.openH * 0.52;
      return this;
    }
  };

  /* ───────────────────────── 弹簧 ───────────────────────── */

  /* 形状三条不同的弹簧：宽度最快、圆角居中、高度最慢 —— 展开时先横向拉开，
     高度随后落下，正是灵动岛那种液态的拉伸感；收起时反向收拢。 */
  const spW = { x: 0, v: 0 };
  const spH = { x: 0, v: 0 };
  const spR = { x: 0, v: 0 };
  const spC = { x: 0, v: 0 };   /* 内容 */

  function springStep(s, target, omega, zeta, dt) {
    const acc = omega * omega * (target - s.x) - 2 * zeta * omega * s.v;
    s.v += acc * dt;
    s.x += s.v * dt;
  }

  /* ───────────────────────── 状态 ───────────────────────── */

  const forceThinkingPreview = new URLSearchParams(window.location.search).get('state') === 'thinking';
  let open = forceThinkingPreview;
  let state = forceThinkingPreview ? 'thinking' : 'idle';
  let quietFor = 0;
  let stateFor = 0;

  const HINTS = { idle: '轻点灵动岛', listening: '正在聆听…', thinking: '思考中…' };
  const TITLES = { idle: 'Siri', listening: '正在聆听…', thinking: '思考中…' };

  function setState(next) {
    if (state === next) return;
    state = next;
    quietFor = 0;
    stateFor = 0;
    doc.body.dataset.state = state;
    if (hint) hint.textContent = HINTS[state] || HINTS.idle;
    if (titleEl) titleEl.textContent = TITLES[state] || TITLES.listening;
  }

  function toggle() {
    open = !open;
    island.setAttribute('aria-expanded', open ? 'true' : 'false');
    island.setAttribute('aria-label', open ? '收起 Siri 灵动岛' : '展开 Siri 灵动岛');
    if (open) {
      setState('listening');
      if (voice.micState !== 'on' && voice.available()) voice.enableMic();
      voice.startSim();
    } else {
      setState('idle');
      voice.stopSim();
    }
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
  }

  /* ───────────────────────── Siri 光球 ───────────────────────── */

  const SIRI_COLORS = [
    '58,160,255',   /* 蓝 */
    '118,110,255',  /* 靛 */
    '192,98,255',   /* 紫 */
    '255,98,156',   /* 粉 */
    '255,168,84'    /* 暖橙 */
  ];

  function drawOrb(t, level, thinking) {
    const S = orbCanvas.width;
    const cx = S / 2, cy = S / 2, R = S * 0.34;
    orbCtx.clearRect(0, 0, S, S);
    orbCtx.save();

    /* 外圈柔光 */
    const halo = orbCtx.createRadialGradient(cx, cy, R * 0.55, cx, cy, S * 0.5);
    halo.addColorStop(0, 'rgba(126,150,255,0.34)');
    halo.addColorStop(0.6, 'rgba(150,110,255,0.14)');
    halo.addColorStop(1, 'rgba(150,110,255,0)');
    orbCtx.fillStyle = halo;
    orbCtx.beginPath();
    orbCtx.arc(cx, cy, S * 0.5, 0, TAU);
    orbCtx.fill();

    /* 五团颜色绕着中心慢慢转，声音越大越散、越亮 */
    const spin = t * (thinking ? 1.1 : 0.5);
    for (let i = 0; i < 5; i++) {
      const a = spin + i * (TAU / 5);
      const wob = 0.5 + 0.5 * Math.sin(t * 2.1 + i * 1.7);
      const dist = R * (0.34 + 0.12 * wob + 0.12 * level);
      const bx = cx + Math.cos(a) * dist;
      const by = cy + Math.sin(a) * dist * 0.94;
      const br = R * (0.70 + 0.18 * Math.sin(t * 1.6 + i * 2.3) + 0.12 * level);
      const g = orbCtx.createRadialGradient(bx, by, 0, bx, by, br);
      g.addColorStop(0, 'rgba(' + SIRI_COLORS[i] + ',0.92)');
      g.addColorStop(0.55, 'rgba(' + SIRI_COLORS[i] + ',0.55)');
      g.addColorStop(1, 'rgba(' + SIRI_COLORS[i] + ',0)');
      orbCtx.globalCompositeOperation = i === 0 ? 'source-over' : 'lighter';
      orbCtx.fillStyle = g;
      orbCtx.beginPath();
      orbCtx.arc(bx, by, br, 0, TAU);
      orbCtx.fill();
    }

    /* 中心亮核：小而亮，外面的颜色要透出来 */
    orbCtx.globalCompositeOperation = 'lighter';
    const core = orbCtx.createRadialGradient(cx - R * 0.10, cy - R * 0.14, 0, cx, cy, R * 0.62);
    core.addColorStop(0, 'rgba(255,255,255,0.88)');
    core.addColorStop(0.45, 'rgba(226,236,255,0.34)');
    core.addColorStop(1, 'rgba(150,180,255,0)');
    orbCtx.fillStyle = core;
    orbCtx.beginPath();
    orbCtx.arc(cx, cy, R * 0.62, 0, TAU);
    orbCtx.fill();
    orbCtx.restore();

    /* 把光团收进一个圆里：球体边缘才是干净的，外面只剩一圈柔光 */
    orbCtx.globalCompositeOperation = 'destination-in';
    const mask = orbCtx.createRadialGradient(cx, cy, R * 0.84, cx, cy, R * 1.06);
    mask.addColorStop(0, 'rgba(0,0,0,1)');
    mask.addColorStop(1, 'rgba(0,0,0,0)');
    orbCtx.fillStyle = mask;
    orbCtx.fillRect(0, 0, S, S);
    orbCtx.globalCompositeOperation = 'source-over';
  }

  /* ───────────────────────── 声波条 ───────────────────────── */

  const BAR_COLORS = ['#4cc4ff', '#6f8cff', '#a26bff', '#e06bff', '#ff6f9d'];

  function bar(x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    waveCtx.beginPath();
    if (waveCtx.roundRect) { waveCtx.roundRect(x, y, w, h, rr); }
    else {
      waveCtx.moveTo(x + rr, y);
      waveCtx.lineTo(x + w - rr, y);
      waveCtx.quadraticCurveTo(x + w, y, x + w, y + rr);
      waveCtx.lineTo(x + w, y + h - rr);
      waveCtx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
      waveCtx.lineTo(x + rr, y + h);
      waveCtx.quadraticCurveTo(x, y + h, x, y + h - rr);
      waveCtx.lineTo(x, y + rr);
      waveCtx.quadraticCurveTo(x, y, x + rr, y);
    }
    waveCtx.closePath();
    waveCtx.fill();
  }

  function drawWave(t, level, thinking) {
    const W = waveCanvas.width, H = waveCanvas.height;
    waveCtx.clearRect(0, 0, W, H);
    const n = 5;
    const gap = W * 0.06;
    const bw = (W - gap * (n - 1)) / n;
    const mid = (n - 1) / 2;
    for (let i = 0; i < n; i++) {
      const falloff = 1 - (Math.abs(i - mid) / (mid + 1)) * 0.45;
      let amp;
      if (thinking) {
        /* 思考中：五根条收成呼吸一样的矮条 */
        amp = 0.16 + 0.09 * Math.sin(t * 3.4 + i * 0.85);
      } else {
        amp = 0.20 + level * 0.80 * falloff * (0.55 + 0.45 * Math.sin(t * 7.8 + i * 1.9));
      }
      const hh = Math.max(H * 0.15, H * clamp(amp, 0, 1));
      waveCtx.fillStyle = BAR_COLORS[i];
      waveCtx.globalAlpha = thinking ? 0.62 : 0.96;
      bar(i * (bw + gap), (H - hh) / 2, bw, hh, bw / 2);
    }
    waveCtx.globalAlpha = 1;
  }

  /* ───────────────────────── 主循环 ───────────────────────── */

  const perf = { last: performance.now() };
  let lastHintTop = -1;
  let lastContentW = -1, lastContentH = -1;

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - perf.last) / 1000, 0.05);
    perf.last = now;
    const t = now / 1000;
    const calm = reduceMotion.matches;

    /* 形状：三条弹簧，子步积分保证掉帧也稳定 */
    const sub = 2, h = dt / sub;
    for (let i = 0; i < sub; i++) {
      if (calm) {
        spW.x = open ? 1 : 0; spW.v = 0;
        spH.x = open ? 1 : 0; spH.v = 0;
        spR.x = open ? 1 : 0; spR.v = 0;
      } else {
        springStep(spW, open ? 1 : 0, 14.5, 0.74, h);
        springStep(spH, open ? 1 : 0, 12, 0.80, h);
        springStep(spR, open ? 1 : 0, 13.5, 0.77, h);
      }
      /* 内容要等形状拉到一半以上才入场；收起时立刻退场 */
      const cTarget = (open && spW.x > 0.42) ? 1 : 0;
      if (calm) { spC.x = cTarget; spC.v = 0; }
      else springStep(spC, cTarget, 24, 0.88, h);
    }

    const mw = spW.x, mh = clamp(spH.x, -0.02, 1.04), mr = clamp(spR.x, -0.02, 1.04);
    const mc = clamp(spC.x, 0, 1.04);

    const w = lerp(L.closedW, L.openW, mw);
    const hgt = lerp(L.closedH, L.openH, mh);
    const rad = clamp(lerp(L.closedR, L.openR, mr), 0, Math.min(w, hgt) / 2);

    island.style.top = L.top + 'px';
    island.style.width = w.toFixed(2) + 'px';
    island.style.height = hgt.toFixed(2) + 'px';
    island.style.borderRadius = rad.toFixed(2) + 'px';

    /* 内容：尺寸按展开态排好，随进度从中央放大淡入 */
    if (lastContentW !== L.openW || lastContentH !== L.openH) {
      lastContentW = L.openW; lastContentH = L.openH;
      content.style.width = L.openW + 'px';
      content.style.height = L.openH + 'px';
    }
    const ce = ease(clamp(mc, 0, 1));
    const cScale = lerp(0.86, 1, ce) + Math.max(0, mc - 1) * 0.06;
    content.style.opacity = ce.toFixed(3);
    content.style.visibility = ce > 0.004 ? 'visible' : 'hidden';
    content.style.transform = 'translate3d(-50%,' + ((1 - ce) * 8).toFixed(2) + 'px,0) scale(' + cScale.toFixed(4) + ')';

    /* 提示文字始终落在岛的下方 16px */
    const hintTop = Math.round(L.top + hgt + 16);
    if (hintTop !== lastHintTop) {
      lastHintTop = hintTop;
      doc.documentElement.style.setProperty('--hint-top', hintTop + 'px');
    }

    /* 聆听 → 安静太久转思考，再出声回到聆听 */
    stateFor += dt;
    if (open) {
      const loud = voice.level > 0.16;
      quietFor = loud ? 0 : quietFor + dt;
      if (state === 'listening' && quietFor > 1.5) setState('thinking');
      else if (state === 'thinking' && stateFor > 2.2 && loud) setState('listening');
    }

    if (ce > 0.004) {
      const level = 0.42 + 0.58 * Math.max(voice.level, 0.30 + 0.18 * Math.sin(now / 900));
      const thinking = state === 'thinking';
      drawOrb(t, level, thinking);
      drawWave(t, level, thinking);
    }
  }

  /* ───────────────────────── 交互 ───────────────────────── */

  island.addEventListener('click', function (e) {
    const r = island.getBoundingClientRect();
    const y = e.clientY - r.top;
    /* 展开态点下半区 = 让它收拢思考；点上半区 / 收起态任意位置 = 开关 */
    if (open && y >= r.height * 0.52) {
      setState('thinking');
      if (voice.micState !== 'on') voice.startSim();
      return;
    }
    toggle();
  });

  doc.addEventListener('keydown', function (e) {
    if (e.target === island) return;   /* 按钮自己的空格 / 回车走原生 click */
    if (e.code === 'Space') { e.preventDefault(); toggle(); }
    else if (e.key === 'Escape' && open) { e.preventDefault(); toggle(); }
  });

  function onResize() {
    L.compute();
    doc.documentElement.style.setProperty('--island-bottom', (L.top + L.closedH) + 'px');
    paintWallpaper();
  }

  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', onResize);

  L.compute();
  onResize();
  island.setAttribute('aria-expanded', open ? 'true' : 'false');
  doc.body.dataset.state = state;
  if (hint) hint.textContent = HINTS[state] || HINTS.idle;
  if (titleEl) titleEl.textContent = TITLES[state] || TITLES.listening;
  if (forceThinkingPreview) voice.startSim();
  requestAnimationFrame(frame);
})();
