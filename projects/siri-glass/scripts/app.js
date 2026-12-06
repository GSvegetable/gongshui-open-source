/* Siri Glass · 灵动岛 → Siri 气泡
 *
 * 全部交互只有一件事：轻点顶部的灵动岛，它撑成 iOS 27 那种
 * 黑顶 + 液态玻璃 + Siri 波纹的大气泡；再点一次收回。
 *
 * 麦克风只在本机测音量来驱动波纹，音频不出设备。
 *
 * 材质行为按 Apple 官方口径实现（WWDC25 Session 219 / HIG Materials）：
 *   1. 形变不是淡入淡出，而是逐渐调制光线弯曲与 lensing
 *   2. 尺寸变大 → 阴影更深、折射更明显、散射更柔
 *   3. 高光沿轮廓游走
 *   4. 触摸时从内部点亮并向外蔓延
 *
 * 这一份文件同时服务两个版本：
 *   · 复刻版  index.html —— 参数锁死在官方口径
 *   · 参数版  versions/params/ —— 同一套渲染，外挂一块可拖参数的面板
 */

(function (global) {
  'use strict';

  const doc = document;
  const $ = function (s) { return doc.querySelector(s); };

  const bgCanvas = $('#bg');
  const bgCtx = bgCanvas.getContext('2d');
  const glassCanvas = $('#glass');
  const islandHit = $('#island-hit');
  const hint = $('#hint');

  /* 材质参数。默认值按 Apple 官方口径与真机量测校准。 */
  const DEFAULTS = {
    exposure: 1,      // 通透度：0 = 完全着色，1 = 完全通透（iOS 27 官方滑块）
    lensing: 1,       // 折射强度倍率
    ior: 1.52,        // 冕牌玻璃折射率 n_d
    disp: 0.085,      // 色散强度
    thickness: 0.62,  // 穹顶厚度倍率
    squircle: 2.4,    // 超椭圆指数
    splitRatio: 0.42, // 黑顶占整泡高度
    waveThick: 1,     // 波纹粗细倍率
    waveAmp: 1,       // 波纹幅度倍率
    shadow: 1,        // 阴影强度
    dim: 0.35,        // HIG：清透材质压在很亮的背景上时，加一层压暗
    light: 0,         // 主光方位角（弧度）
    drift: 1,         // 高光是否沿轮廓巡游
    specN: 0          // 0 = 跟随自适应画质
  };
  const params = Object.assign({}, DEFAULTS);

  let renderer = null;
  let rendererError = '';
  try {
    renderer = new global.SiriGlassRenderer.GlassRenderer(glassCanvas);
  } catch (e) {
    rendererError = e.message || String(e);
  }

  const voice = new global.SiriGlassVoice();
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
  let intro = 0;

  function toggle() {
    open = !open;
    morph.target = open ? 1 : 0;
    doc.body.dataset.state = open ? 'open' : 'closed';
    if (open && voice.micState !== 'on' && voice.available()) voice.enableMic();
    if (open) voice.startSim();
    else voice.stopSim();
    if (hint) hint.classList.add('is-hidden');
  }

  /* ───────────────────────── 触摸：从内部点亮并蔓延 ───────────────────────── */

  /* 触点坐标用画布局部像素（y 向下），与着色器里的 c 同一套坐标系 */
  const touch = { x: 0, y: 0, r: 0, i: 0 };
  const geom = { cx: 0, cy: 0, hx: 1, hy: 1 };

  function onPointer(e) {
    if (!open) return;
    const rect = glassCanvas.getBoundingClientRect();
    const px = (e.clientX - rect.left) * dpr;
    const py = (e.clientY - rect.top) * dpr;
    const dx = Math.abs((px - geom.cx) / Math.max(geom.hx, 1));
    const dy = Math.abs((py - geom.cy) / Math.max(geom.hy, 1));
    const e2 = Math.max(params.squircle, 1.2);
    if (Math.pow(dx, e2) + Math.pow(dy, e2) > 1.3) return;   // 落在气泡外
    touch.x = px;
    touch.y = py;
    touch.r = Math.max(10, Math.min(geom.hx, geom.hy) * 0.16);
    touch.i = 1;
  }
  doc.addEventListener('pointermove', onPointer, { passive: true });
  doc.addEventListener('pointerdown', onPointer, { passive: true });

  function stepTouch(dt) {
    if (touch.i <= 0) return;
    const base = Math.min(geom.hx, geom.hy);
    touch.r = Math.min(base * 1.6, touch.r + base * 0.55 * dt);  // 向外蔓延
    touch.i = Math.max(0, touch.i - dt * 1.25);                  // 逐渐熄灭
    if (touch.i === 0) touch.r = 0;
  }

  /* ───────────────────────── 壁纸 ───────────────────────── */

  function paintWallpaper() {
    const W = Math.max(1, Math.round(window.innerWidth * dpr));
    const H = Math.max(1, Math.round(window.innerHeight * dpr));
    bgCanvas.width = W;
    bgCanvas.height = H;
    bgCanvas.style.width = window.innerWidth + 'px';
    bgCanvas.style.height = window.innerHeight + 'px';
    const source = global.SiriGlassRenderer.buildWallpaper(W, H);
    bgCtx.drawImage(source, 0, 0);
    if (renderer) {
      renderer.setPage(W, H);
      renderer.setWallpaper(source);
    }
  }

  /* ───────────────────────── 主循环 ───────────────────────── */

  const perf = { prev: performance.now() };
  let last = performance.now();
  const LIGHT_PERIOD = 12.5;   // 高光绕轮廓一圈的周期（秒）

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

      geom.cx = cx; geom.cy = cy;
      geom.hx = curHalfX * dpr; geom.hy = curHalfY * dpr;
      stepTouch(dt);

      /* 波纹入场：气泡撑开后逐层错峰亮起 */
      intro += (open ? dt / 0.65 : -dt / 0.35);
      intro = Math.max(0, Math.min(1, intro));

      const level = 0.42 + 0.58 * Math.max(voice.level, 0.30 + 0.18 * Math.sin(now / 900));
      const specN = params.specN > 0 ? Math.round(params.specN) : quality.spec;
      /* 高光沿轮廓游走：主光方位角缓慢绕一圈 */
      const light = params.light + (params.drift ? (now / 1000) * (Math.PI * 2 / LIGHT_PERIOD) : 0);

      renderer.render({
        time: now / 1000,
        bubble: [cx, cy, curHalfX * dpr, curHalfY * dpr],
        pill: [cx, pillCy * dpr, L.islandHalfX * dpr, L.islandHalfY * dpr],
        sq: [cx, sqCy * dpr, L.bubbleHalfX * dpr, L.bubbleHalfY * dpr],
        prog: eased,
        /* 黑顶高度：收起时整颗岛是黑的，展开后落到 42%（真机量测值） */
        splitY: (top + curHalfY * 2 * lerp(1, params.splitRatio, eased)) * dpr,
        soft: lerp(1.2, 13, eased) * dpr,
        gate: eased,
        curve: eased * curHalfY * dpr * 0.10,
        intro: intro,
        voice: level,
        speak: voice.speaking ? 1 : 0,
        thickness: curHalfY * dpr * params.thickness,
        bezel: curHalfY * dpr * 1.05,
        ior: params.ior,
        disp: params.disp,
        specN: specN,
        /* 材质化过程靠调制光线弯曲，而不是淡入淡出 */
        lensing: lerp(0.42, 1, eased) * params.lensing,
        exposure: params.exposure,
        touch: [touch.x, touch.y, touch.r, touch.i],
        light: light,
        squircle: params.squircle,
        waveThick: params.waveThick,
        waveAmp: params.waveAmp,
        /* 尺寸变大 → 阴影更深 */
        shadow: lerp(0.55, 1, eased) * params.shadow,
        dim: params.dim
      });
    }

    requestAnimationFrame(frame);
  }

  /* ───────────────────────── 交互 ───────────────────────── */

  if (islandHit) islandHit.addEventListener('click', toggle);
  doc.addEventListener('keydown', function (e) {
    if (e.code === 'Space') { e.preventDefault(); toggle(); }
    else if (e.key === 'Escape' && open) { e.preventDefault(); toggle(); }
  });

  function onResize() {
    L.compute();
    if (islandHit) {
      islandHit.style.width = (L.islandHalfX * 2) + 'px';
      islandHit.style.height = (L.islandHalfY * 2 + 12) + 'px';
      islandHit.style.top = (L.islandTop - 6) + 'px';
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

  /* ───────────────────────── 对外接口（参数版面板用） ───────────────────────── */

  const listeners = [];
  global.SiriGlassApp = {
    defaults: DEFAULTS,
    params: params,
    setParam: function (key, value) {
      if (!(key in DEFAULTS)) return;
      params[key] = value;
      listeners.forEach(function (fn) { fn(key, value); });
    },
    setParams: function (patch) {
      if (!patch) return;
      Object.keys(patch).forEach(function (key) {
        if (key in DEFAULTS) params[key] = patch[key];
      });
      listeners.forEach(function (fn) { fn('*', params); });
    },
    onChange: function (fn) {
      listeners.push(fn);
      return function () {
        const i = listeners.indexOf(fn);
        if (i >= 0) listeners.splice(i, 1);
      };
    },
    toggle: toggle,
    isOpen: function () { return open; }
  };
})(window);
