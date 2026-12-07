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

  // 明确的上下半区触控层：不再依赖 document 坐标猜测点击位置。
  const upperHit = doc.createElement('button');
  const lowerHit = doc.createElement('button');
  const processingFx = doc.createElement('div');
  processingFx.setAttribute('aria-hidden', 'true');
  processingFx.innerHTML = '<i class="sg-wave sg-wave-a"></i><i class="sg-wave sg-wave-b"></i><i class="sg-wave sg-wave-c"></i><i class="sg-core"></i><span class="sg-eq"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span>';
  processingFx.style.cssText = 'position:fixed;z-index:3;pointer-events:none;overflow:hidden;border-radius:0 0 28px 28px;opacity:0;transition:opacity .22s ease;mix-blend-mode:screen;';
  const processingStyle = doc.createElement('style');
  processingStyle.textContent = '@keyframes sgWave{0%{transform:translate(-50%,-50%) scale(.3);opacity:.9}100%{transform:translate(-50%,-50%) scale(3.4);opacity:0}}@keyframes sgCore{0%,100%{transform:translate(-50%,-50%) scale(.75);opacity:.65}50%{transform:translate(-50%,-50%) scale(1.3);opacity:1}}@keyframes sgEq{from{height:4px}to{height:23px}}#sg-processing-fx .sg-wave{position:absolute;left:50%;top:52%;width:58px;height:28px;border:1.5px solid rgba(255,255,255,.95);border-radius:50%;animation:sgWave 2.2s ease-out infinite;box-shadow:0 0 12px rgba(124,198,255,.45)}#sg-processing-fx .sg-wave-b{animation-delay:.73s;border-color:rgba(133,242,225,.95)}#sg-processing-fx .sg-wave-c{animation-delay:1.46s;border-color:rgba(191,163,255,.95)}#sg-processing-fx .sg-core{position:absolute;left:50%;top:52%;width:30px;height:18px;border-radius:50%;background:radial-gradient(ellipse,white,rgba(129,194,255,.8) 42%,transparent 75%);filter:blur(2px);animation:sgCore 1.5s ease-in-out infinite}#sg-processing-fx .sg-eq{position:absolute;left:50%;bottom:14px;display:flex;align-items:center;gap:4px;transform:translateX(-50%);height:24px}#sg-processing-fx .sg-eq i{width:3px;height:7px;border-radius:4px;background:rgba(255,255,255,.96);box-shadow:0 0 8px rgba(132,195,255,.95);animation:sgEq .7s ease-in-out infinite alternate}#sg-processing-fx .sg-eq i:nth-child(2n){animation-delay:-.3s}#sg-processing-fx .sg-eq i:nth-child(3n){animation-delay:-.5s}';
  processingStyle.id = 'sg-processing-style';
  doc.head.appendChild(processingStyle);
  processingFx.id = 'sg-processing-fx';
  doc.body.appendChild(processingFx);
  upperHit.type = lowerHit.type = 'button';
  upperHit.setAttribute('aria-label', '收起 Siri 气泡');
  lowerHit.setAttribute('aria-label', '进入 Siri 处理状态');
  [upperHit, lowerHit].forEach(function (el) {
    el.style.cssText = 'position:fixed;display:block;padding:0;margin:0;border:0;border-radius:0;background:transparent;z-index:2147483647;pointer-events:none;touch-action:none;appearance:none;-webkit-appearance:none;cursor:pointer;-webkit-tap-highlight-color:transparent;';
    doc.body.appendChild(el);
  });
  let hitBounds = null;
  function updateBubbleHitAreas(left, top, width, splitY, bottom) {
    const mid = Math.max(top + 1, Math.min(bottom - 1, splitY));
    hitBounds = { left: left, right: left + width, top: top, splitY: mid, bottom: bottom };
    processingFx.style.left = left + 'px';
    processingFx.style.top = mid + 'px';
    processingFx.style.width = width + 'px';
    processingFx.style.height = Math.max(1, bottom - mid) + 'px';
    processingFx.style.opacity = processing ? '1' : '0';
    upperHit.style.left = lowerHit.style.left = left + 'px';
    upperHit.style.width = lowerHit.style.width = width + 'px';
    upperHit.style.top = top + 'px';
    upperHit.style.height = (mid - top) + 'px';
    lowerHit.style.top = mid + 'px';
    lowerHit.style.height = Math.max(1, bottom - mid) + 'px';
    const enabled = open && morph.value > 0.94;
    upperHit.style.pointerEvents = lowerHit.style.pointerEvents = enabled ? 'auto' : 'none';
  }
  function collapseFromHit(e) {
    e.preventDefault();
    e.stopPropagation();
    if (open) toggle();
  }
  function enterProcessingFromHit(e) {
    e.preventDefault();
    e.stopPropagation();
    if (!open) return;
    if (voice.micState !== 'on') voice.startSim();
    processing = true;
    doc.body.dataset.state = 'processing';
    lowerHit.setAttribute('aria-pressed', 'true');
  }
  // Pointer Events fire at contact time on touchscreens; click is retained only
  // for keyboard activation (detail === 0) to avoid a double state transition.
  upperHit.addEventListener('pointerdown', collapseFromHit, { passive: false });
  lowerHit.addEventListener('pointerdown', enterProcessingFromHit, { passive: false });
  upperHit.addEventListener('click', function (e) { if (e.detail === 0) collapseFromHit(e); });
  lowerHit.addEventListener('click', function (e) { if (e.detail === 0) enterProcessingFromHit(e); });
  // Capture at document level as a touch fallback. This runs before any
  // underlying canvas/button can consume the pointer, using the same live
  // bubble bounds that drive the visible shader split.
  function handleBubbleContact(e) {
    if (!open || morph.value <= 0.94 || !hitBounds) return;
    const point = e.touches && e.touches.length ? e.touches[0] : e;
    const x = point.clientX, y = point.clientY;
    if (x < hitBounds.left || x > hitBounds.right || y < hitBounds.top || y > hitBounds.bottom) return;
    if (y >= hitBounds.splitY) enterProcessingFromHit(e);
    else collapseFromHit(e);
  }
  doc.addEventListener('pointerdown', handleBubbleContact, true);
  // Legacy touch fallback for embedded mobile browsers without Pointer Events.
  doc.addEventListener('touchstart', handleBubbleContact, { capture: true, passive: false });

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

  const forceProcessingPreview = new URLSearchParams(window.location.search).get('state') === 'processing';
  const morph = { value: 0, vel: 0, target: forceProcessingPreview ? 1 : 0 };
  let open = forceProcessingPreview;
  let processing = forceProcessingPreview;
  let intro = 0;

  function toggle() {
    open = !open;
    processing = false;
    morph.target = open ? 1 : 0;
    doc.body.dataset.state = open ? 'open' : 'closed';
    if (open && voice.micState !== 'on' && voice.available()) voice.enableMic();
    if (open) voice.startSim();
    else voice.stopSim();
    if (hint) hint.classList.add('is-hidden');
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

      const level = 0.42 + 0.58 * Math.max(voice.level, 0.30 + 0.18 * Math.sin(now / 900));
      const bubbleTop = curCy - curHalfY;
      const bubbleBottom = curCy + curHalfY;
      const splitYCss = bubbleTop + Math.min(
        curHalfY * 2,
        Math.max(L.islandHalfY * 2, curHalfY * 0.84)
      );
      updateBubbleHitAreas(
        window.innerWidth / 2 - curHalfX,
        bubbleTop,
        curHalfX * 2,
        splitYCss,
        bubbleBottom
      );

      renderer.render({
        time: (now / 1000) * (processing ? 1.45 : 1),
        activity: processing ? 1 : 0,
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
   * - 透明下半区：进入独立的 processing 态，保持展开并增强波纹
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
  if (forceProcessingPreview) {
    doc.body.dataset.state = 'processing';
    if (hint) hint.classList.add('is-hidden');
    voice.startSim();
  }
  if (rendererError && hint) {
    hint.textContent = rendererError;
    hint.classList.add('is-error');
  }
  requestAnimationFrame(frame);
})();
