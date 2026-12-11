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

  // 只记录当前 WebGL 气泡的几何边界；状态视觉完全由 fragment shader 绘制。
  let hitBounds = null;
  function updateBubbleHitAreas(left, top, width, splitY, bottom) {
    hitBounds = {
      left: left,
      right: left + width,
      top: top,
      splitY: Math.max(top + 1, Math.min(bottom - 1, splitY)),
      bottom: bottom
    };
  }
  function handleBubbleContact(e) {
    if (!open || morph.value <= 0.94 || !hitBounds) return;
    const point = e.changedTouches && e.changedTouches.length ? e.changedTouches[0]
      : (e.touches && e.touches.length ? e.touches[0] : e);
    const x = point.clientX, y = point.clientY;
    if (x < hitBounds.left || x > hitBounds.right || y < hitBounds.top || y > hitBounds.bottom) return;
    if (e.cancelable) e.preventDefault();
    e.stopPropagation();
    if (y >= hitBounds.splitY) {
      /* 点玻璃：让它收拢思考 */
      setState('thinking');
      if (voice.micState !== 'on') voice.startSim();
    } else if (open) {
      toggle();
    }
  }
  // Android / modern browsers use Pointer Events; only older browsers need touchstart.
  if (window.PointerEvent) {
    doc.addEventListener('pointerdown', handleBubbleContact, { capture: true, passive: false });
  } else {
    doc.addEventListener('touchstart', handleBubbleContact, { capture: true, passive: false });
  }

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

  const forceThinkingPreview = new URLSearchParams(window.location.search).get('state') === 'thinking';
  const morph = { value: 0, vel: 0, target: forceThinkingPreview ? 1 : 0 };
  let open = forceThinkingPreview;
  /* idle（只有灵动岛）→ listening（水滴挂出、随声音亮起）→ thinking（收拢思考）→ listening …
     关闭后回到 idle：玻璃滑回岛里，什么都不画。 */
  let state = forceThinkingPreview ? 'thinking' : 'idle';
  let quietFor = 0;
  let stateFor = 0;
  let intro = 0;

  const HINTS = { idle: '轻点灵动岛', listening: '正在聆听…', thinking: '思考中…' };

  function setState(next) {
    if (state === next) return;
    state = next;
    quietFor = 0;
    stateFor = 0;
    doc.body.dataset.state = state;
    if (hint) hint.textContent = HINTS[state] || HINTS.idle;
  }

  function toggle() {
    open = !open;
    morph.target = open ? 1 : 0;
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
      quality.spec = QUALITY[quality.level].spec; dpr = QUALITY[quality.level].dpr; paintWallpaper();
    } else if (quality.avg < 13 && quality.level < 2 && now - quality.since > 2500) {
      quality.level++; quality.since = now;
      quality.spec = QUALITY[quality.level].spec; dpr = QUALITY[quality.level].dpr; paintWallpaper();
    }

    /* 二阶弹簧 */
    const step = Math.min(dt, 1 / 30);
    const acc = 190 * (morph.target - morph.value) - 26 * morph.vel;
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

      /* 静音一拍就收拢思考；思考至少停留一会儿，再出声才回到聆听 */
      stateFor += dt;
      if (open) {
        const loud = voice.level > 0.16;
        quietFor = loud ? 0 : quietFor + dt;
        if (state === 'listening' && quietFor > 1.5) setState('thinking');
        else if (state === 'thinking' && stateFor > 2.2 && loud) setState('listening');
      }

      const level = 0.42 + 0.58 * Math.max(voice.level, 0.30 + 0.18 * Math.sin(now / 900));
      const bubbleTop = curCy - curHalfY;
      const bubbleBottom = curCy + curHalfY;
      /* 黑顶只保留灵动岛自己的高度，下面整片都是玻璃 */
      const splitYCss = bubbleTop + Math.min(curHalfY * 2, L.islandHalfY * 2 + curHalfY * 0.10);
      doc.documentElement.style.setProperty('--hint-top', Math.round((open ? bubbleBottom + 16 : L.islandTop + L.islandHalfY * 2 + 12)) + 'px');
      updateBubbleHitAreas(
        window.innerWidth / 2 - curHalfX,
        bubbleTop,
        curHalfX * 2,
        splitYCss,
        bubbleBottom
      );

      const thinking = state === 'thinking';
      renderer.render({
        time: (now / 1000) * (thinking ? 1.45 : 1),
        activity: thinking ? 1 : 0,
        waveAmp: open ? (thinking ? 1.25 : 1.0) * intro : 0,
        waveScale: 0.85,
        zoom: 1.0,
        bubble: [cx, cy, curHalfX * dpr, curHalfY * dpr],
        pill: [cx, pillCy * dpr, L.islandHalfX * dpr, L.islandHalfY * dpr],
        sq: [cx, sqCy * dpr, L.bubbleHalfX * dpr, L.bubbleHalfY * dpr],
        prog: eased,
        splitY: splitYCss * dpr,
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

  /*
   * 展开后把气泡分成两个独立触控区域：
   * - 黑色上半区：收回灵动岛
   * - 透明下半区：让水滴收拢，进入 thinking 态
   *
   * 之前只有胶囊命中区绑定 toggle，气泡本身没有稳定的分区处理。
   * 这里在文档层做坐标命中，避免透明区域的点击误触发整体切换。
   */
  // 点击命中由明确的上下半区按钮负责。
  doc.addEventListener('keydown', function (e) {
    if (e.code === 'Space') { e.preventDefault(); toggle(); }
    else if (e.key === 'Escape' && open) { e.preventDefault(); toggle(); }
  });

  function onResize() {
    L.compute();
    islandHit.style.width = (L.islandHalfX * 2) + 'px';
    islandHit.style.height = (L.islandHalfY * 2 + 12) + 'px';
    islandHit.style.top = (L.islandTop - 6) + 'px';
    doc.documentElement.style.setProperty('--island-bottom', (L.islandTop + L.islandHalfY * 2) + 'px');
    paintWallpaper();
  }

  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', onResize);

  onResize();
  doc.body.dataset.state = state;
  if (hint) hint.textContent = HINTS[state] || HINTS.idle;
  if (forceThinkingPreview) voice.startSim();
  if (rendererError && hint) {
    hint.textContent = rendererError;
    hint.classList.add('is-error');
  }
  requestAnimationFrame(frame);
})();
