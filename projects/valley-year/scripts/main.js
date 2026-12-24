/* 山谷一年 · 主程序：布局、状态、输入、光照、倒影、界面与宿主协议。 */
(() => {
  'use strict';
  const V = window.Valley;
  const { clamp, lerp, hex, css, mix, mul, canvas } = V;
  const WW = V.WW;

  const cv = document.getElementById('valley');
  const ctx = cv.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const params = new URLSearchParams(location.search);
  const embedded = params.has('embed');

  /* ---------------- 状态 ---------------- */
  const DAY_SECONDS = 100;          /* 1× 速度下，一昼夜 100 秒；一个季节 = 一昼夜 */
  const S = (V.state = {
    W: 480, H: 270, waterY: 206, horizonY: 148, camX: 420, tod: 0.34, season: 0,
    time: 0, frame: 0, wind: 0.15, speed: 1, auto: true, dayClock: 0,
    w: { rain: 0, snow: 0, fog: 0, storm: 0, cloud: 0.15 },
    weather: 'clear', flash: 0, bolt: null, quality: 1,
    ctx, skyImg: null,
  });
  const WEATHERS = ['clear', 'rain', 'snow', 'fog', 'storm'];
  const TARGET = {
    clear: { rain: 0, snow: 0, fog: 0, storm: 0, cloud: 0.15, wind: 0.15 },
    rain: { rain: 0.85, snow: 0, fog: 0.08, storm: 0, cloud: 0.95, wind: 0.5 },
    snow: { rain: 0, snow: 0.95, fog: 0.16, storm: 0, cloud: 0.95, wind: 0.2 },
    fog: { rain: 0, snow: 0, fog: 0.95, storm: 0, cloud: 0.55, wind: 0.1 },
    storm: { rain: 1, snow: 0, fog: 0.1, storm: 1, cloud: 1, wind: 1 },
  };
  const SPEEDS = [0, 1, 4, 12];

  /* ---------------- 缓冲 ---------------- */
  let skyC, skyX, terC, terX, litC, litX, terLitC, terLitX, snapC, snapX;
  function makeBuffers() {
    [skyC, skyX] = canvas(S.W, S.H);
    [terC, terX] = canvas(S.W, S.H);
    [litC, litX] = canvas(S.W, S.H);
    [terLitC, terLitX] = canvas(S.W, S.H);
    [snapC, snapX] = canvas(S.W, S.H);
    S.skyImg = skyX.createImageData(S.W, S.H);
    S.skyCtx = skyX;
    S.ctx = ctx;
  }

  function resize() {
    const iw = Math.max(240, window.innerWidth), ih = Math.max(200, window.innerHeight);
    const aspect = iw / ih;
    const W = clamp(Math.round(270 * aspect), 240, 700);
    const H = clamp(Math.round(W / aspect), 270, 560);
    S.W = W; S.H = H;
    S.waterY = H - V.WATER_H;
    S.camX = clamp(S.camX, 0, Math.max(0, WW - W));
    cv.width = W; cv.height = H;
    const scale = Math.min(iw / W, ih / H);
    cv.style.width = Math.floor(W * scale) + 'px';
    cv.style.height = Math.floor(H * scale) + 'px';
    ctx.imageSmoothingEnabled = false;
    makeBuffers();
  }

  /* ---------------- 季节 / 天气 / 速度 ---------------- */
  function setSeason(idx) {
    idx = ((idx % 4) + 4) % 4;
    if (idx === S.season) return;
    V.world.setSeason(idx);
    V.world.prebuild((idx + 1) % 4);
    syncHud();
  }
  function setWeather(name) {
    if (!TARGET[name]) return;
    S.weather = name;
    syncHud();
  }
  function setSpeed(v) {
    S.speed = v;
    syncHud();
  }
  function setAuto(on) { S.auto = !!on; syncHud(); }

  /* ---------------- 界面 ---------------- */
  const LANG = {
    'zh-CN': { season: '季节', weather: '天气', speed: '时间', sound: '声音', auto: '自动',
      seasons: ['春', '夏', '秋', '冬'], weathers: { clear: '晴', rain: '雨', snow: '雪', fog: '雾', storm: '雷' },
      speeds: ['停', '1×', '4×', '12×'], on: '开', off: '关' },
    en: { season: 'Season', weather: 'Weather', speed: 'Time', sound: 'Sound', auto: 'Auto',
      seasons: ['Spring', 'Summer', 'Autumn', 'Winter'], weathers: { clear: 'Clear', rain: 'Rain', snow: 'Snow', fog: 'Fog', storm: 'Storm' },
      speeds: ['Pause', '1×', '4×', '12×'], on: 'On', off: 'Off' },
    ja: { season: '季節', weather: '天気', speed: '時間', sound: '音', auto: '自動',
      seasons: ['春', '夏', '秋', '冬'], weathers: { clear: '晴', rain: '雨', snow: '雪', fog: '霧', storm: '雷' },
      speeds: ['停止', '1×', '4×', '12×'], on: '入', off: '切' },
  };
  const langKey = (params.get('lang') || document.documentElement.lang || navigator.language || 'en');
  const L = LANG[langKey] || (langKey.startsWith('zh') ? LANG['zh-CN'] : (langKey.startsWith('ja') ? LANG.ja : LANG.en));

  const hud = {
    root: document.getElementById('hud'),
    readout: document.getElementById('readout'),
    season: document.getElementById('btn-season'),
    weather: document.getElementById('btn-weather'),
    speed: document.getElementById('btn-speed'),
    sound: document.getElementById('btn-sound'),
    auto: document.getElementById('btn-auto'),
  };
  let lastReadout = '';
  function syncHud() {
    if (!hud.root) return;
    hud.season.textContent = L.seasons[S.season];
    hud.weather.textContent = L.weathers[S.weather];
    hud.speed.textContent = L.speeds[SPEEDS.indexOf(S.speed)] || String(S.speed);
    hud.sound.textContent = V.audio.enabled ? L.on : L.off;
    hud.auto.textContent = S.auto ? L.on : L.off;
    hud.season.title = L.season;
    hud.weather.title = L.weather;
    hud.speed.title = L.speed;
    hud.sound.title = L.sound;
    hud.auto.title = L.auto;
    const h = Math.floor(S.tod * 24), m = Math.floor((S.tod * 24 - h) * 60);
    const clock = String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
    const text = L.seasons[S.season] + ' · ' + clock + ' · ' + L.weathers[S.weather];
    if (text !== lastReadout) { lastReadout = text; hud.readout.textContent = text; }
  }

  const actions = {
    season() { setSeason(S.season + 1); },
    weather() { setWeather(WEATHERS[(WEATHERS.indexOf(S.weather) + 1) % WEATHERS.length]); },
    speed() { setSpeed(SPEEDS[(SPEEDS.indexOf(S.speed) + 1) % SPEEDS.length]); },
    sound() { V.audio.toggle(); syncHud(); },
    auto() { setAuto(!S.auto); },
  };
  for (const key of Object.keys(actions)) {
    const el = hud[key];
    if (!el) continue;
    el.addEventListener('click', ev => { ev.preventDefault(); actions[key](); });
  }

  /* ---------------- 输入 ---------------- */
  const toLogical = ev => {
    const r = cv.getBoundingClientRect();
    return { x: (ev.clientX - r.left) / r.width * S.W, y: (ev.clientY - r.top) / r.height * S.H };
  };
  let drag = null;
  cv.addEventListener('pointerdown', ev => {
    if (ev.button !== undefined && ev.button !== 0) return;
    const p = toLogical(ev);
    drag = { id: ev.pointerId, x0: ev.clientX, y0: ev.clientY, cam0: S.camX, moved: false, lx: p.x, ly: p.y };
    try { cv.setPointerCapture(ev.pointerId); } catch (_) {}
    cv.classList.add('dragging');
  });
  cv.addEventListener('pointermove', ev => {
    if (!drag || ev.pointerId !== drag.id) return;
    const dx = ev.clientX - drag.x0, dy = ev.clientY - drag.y0;
    if (!drag.moved && Math.hypot(dx, dy) > 6) drag.moved = true;
    if (drag.moved) {
      const scale = cv.getBoundingClientRect().width / S.W;
      S.camX = clamp(drag.cam0 - dx / scale, 0, Math.max(0, WW - S.W));
    }
  });
  const endDrag = ev => {
    if (!drag || ev.pointerId !== drag.id) return;
    const moved = drag.moved, p = toLogical(ev);
    cv.classList.remove('dragging');
    drag = null;
    if (moved) return;
    const wx = p.x + S.camX;
    if (p.y >= S.waterY) {
      V.life.ripple(S, wx, clamp(p.y, S.waterY + 6, S.H - 4));
      if (Math.random() < 0.6) V.life.jumpFish(S, wx);
    } else if (p.y >= S.horizonY) {
      V.life.plant(S, wx);
    } else {
      V.life.launchLantern(S, wx, p.y);
      V.audio.chime();
    }
  };
  cv.addEventListener('pointerup', endDrag);
  cv.addEventListener('pointercancel', () => { drag = null; cv.classList.remove('dragging'); });
  cv.addEventListener('wheel', ev => {
    ev.preventDefault();
    const scale = cv.getBoundingClientRect().width / S.W;
    S.camX = clamp(S.camX + (ev.deltaX + ev.deltaY) / scale, 0, Math.max(0, WW - S.W));
  }, { passive: false });

  window.addEventListener('keydown', ev => {
    const tag = (ev.target && ev.target.tagName) || '';
    if (tag === 'BUTTON' || tag === 'INPUT' || tag === 'SELECT') return;
    const k = ev.key.toLowerCase();
    if (k === 'arrowleft') S.camX = clamp(S.camX - 40, 0, Math.max(0, WW - S.W));
    else if (k === 'arrowright') S.camX = clamp(S.camX + 40, 0, Math.max(0, WW - S.W));
    else if (k >= '1' && k <= '4') setSeason(Number(k) - 1);
    else if (k === 'w') actions.weather();
    else if (k === 't') actions.speed();
    else if (k === 'm') actions.sound();
    else if (k === 'a') actions.auto();
    else if (k === 'h') document.documentElement.classList.toggle('hud-hidden');
    else if (k === ' ') { ev.preventDefault(); setSpeed(S.speed === 0 ? 1 : 0); }
    else return;
    syncHud();
  });

  /* ---------------- 宿主协议：按钮可以搬进站点详情面板 ---------------- */
  window.addEventListener('gongshui:work:command', ev => {
    const d = (ev.detail || {});
    const id = d.id, value = d.value;
    if (id === 'season') {
      const i = V.SEASON_IDS.indexOf(value);
      setSeason(i >= 0 ? i : S.season + 1);
    } else if (id === 'weather') {
      setWeather(TARGET[value] ? value : WEATHERS[(WEATHERS.indexOf(S.weather) + 1) % WEATHERS.length]);
    } else if (id === 'speed') {
      setSpeed(value === 'pause' ? 0 : (Number(value) || 1));
    } else if (id === 'sound') {
      const want = value === 'on' ? true : (value === 'off' ? false : !V.audio.enabled);
      if (want !== V.audio.enabled) V.audio.toggle();
      syncHud();
    } else if (id === 'auto') {
      setAuto(value === 'on' ? true : (value === 'off' ? false : !S.auto));
    }
  });

  /* ---------------- 光照 ---------------- */
  function lightPass() {
    const over = clamp(S.w.cloud * 0.6 + S.w.rain * 0.35 + S.w.storm * 0.45, 0, 1);
    const stormDark = clamp(S.w.storm * 0.6 + S.w.rain * 0.18, 0, 1);
    const amb = mul(V.skyState.ambient, mix([1, 1, 1], [0.72, 0.76, 0.86], over)).map(v => v * (1 - 0.34 * stormDark));
    litX.globalCompositeOperation = 'source-over';
    litX.fillStyle = css(mix(amb, [255, 255, 255], clamp(S.flash, 0, 1)));
    litX.fillRect(0, 0, S.W, S.H);
    litX.globalCompositeOperation = 'lighter';
    const lights = V.life.lights(S);
    for (const L of lights) {
      const g = litX.createRadialGradient(L.x, L.y, 0, L.x, L.y, L.r);
      const a = clamp(L.a, 0, 1);
      g.addColorStop(0, 'rgba(' + L.c[0] + ',' + L.c[1] + ',' + L.c[2] + ',' + a.toFixed(3) + ')');
      g.addColorStop(0.45, 'rgba(' + L.c[0] + ',' + L.c[1] + ',' + L.c[2] + ',' + (a * 0.42).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      litX.fillStyle = g;
      litX.fillRect(L.x - L.r, L.y - L.r, L.r * 2, L.r * 2);
    }
    /* 月光：夜里给整片地形一点冷色边光 */
    if (V.skyState.moonAlt > 0.05 && V.skyState.night > 0.3) {
      const g = litX.createRadialGradient(V.skyState.moonX, V.skyState.moonY, 0, V.skyState.moonX, V.skyState.moonY, 150);
      const a = 0.34 * V.skyState.night * clamp(V.skyState.moonAlt * 2, 0, 1);
      g.addColorStop(0, 'rgba(150,176,255,' + a.toFixed(3) + ')');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      litX.fillStyle = g;
      litX.fillRect(0, 0, S.W, S.H);
    }
    litX.globalCompositeOperation = 'source-over';
    return lights;
  }

  /* ---------------- 水面：倒影 + 水色 + 波光 ---------------- */
  function drawWater() {
    const { W, H, waterY } = S;
    const wh = H - waterY;
    snapX.drawImage(cv, 0, 0);
    const amb = V.skyState.ambient.map(v => v / 255);
    const season = V.SEASONS[S.season];
    const waterDeep = mul(hex(S.season === 3 ? '#12283e' : '#102f44'), amb);
    ctx.fillStyle = css(waterDeep);
    ctx.fillRect(0, waterY, W, wh);

    const ratio = S.quality === 0 ? 2.4 : 1.75;
    const step = S.quality === 0 ? 2 : 1;
    for (let i = 0; i < wh; i += step) {
      const srcY = Math.round(waterY - 1 - i * ratio);
      if (srcY < 0) break;
      const off = Math.round(Math.sin(i * 0.42 + S.time * 2.1) * (0.6 + i * 0.05));
      ctx.drawImage(snapC, 0, srcY, W, 1, off, waterY + i, W, step);
    }

    const g = ctx.createLinearGradient(0, waterY, 0, H);
    g.addColorStop(0, 'rgba(8,22,38,0.16)');
    g.addColorStop(1, 'rgba(4,14,28,0.66)');
    ctx.fillStyle = g;
    ctx.fillRect(0, waterY, W, wh);

    /* 波光：太阳或月亮正下方的一串碎光 */
    const sunAlt = V.skyState.sunAlt, moonAlt = V.skyState.moonAlt;
    const lx = sunAlt > 0 ? V.skyState.sunX : V.skyState.moonX;
    const la = sunAlt > 0 ? clamp(sunAlt * 1.6, 0, 1) * (1 - S.w.cloud * 0.7) : clamp(moonAlt * 1.4, 0, 0.7) * (1 - S.w.cloud * 0.7);
    if (la > 0.05 && S.quality > 0) {
      for (let i = 0; i < 72; i++) {
        const k = V.hash(i, 3, 17);
        const y = waterY + 2 + Math.floor(k * (wh - 3));
        const spread = 6 + (y - waterY) * 1.15;
        const x = lx + (V.hash(i, 5, 19) - 0.5) * spread * 2 + Math.sin(S.time * 1.6 + i) * 2;
        const on = Math.sin(S.time * 2.4 + i * 1.7) > -0.25;
        if (!on) continue;
        ctx.fillStyle = 'rgba(255,248,224,' + (la * (0.35 + 0.55 * V.hash(i, 7, 23))).toFixed(3) + ')';
        ctx.fillRect(Math.round(x), y, 2 + (i % 3), 1);
      }
    }
    /* 岸线 */
    ctx.fillStyle = css(mul(hex('#cfe6f2'), amb), 0.3);
    ctx.fillRect(0, waterY, W, 1);
    for (let x = 0; x < W; x += 2) {
      if (V.hash(x + Math.round(S.camX), 11, 3) > 0.88) {
        ctx.fillStyle = css(mul(hex('#eaf6fb'), amb), 0.75);
        ctx.fillRect(x, waterY, 2, 1);
      }
    }
  }

  /* ---------------- 一帧 ---------------- */
  let last = 0, slow = 0, fast = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const raw = last ? now - last : 16.7;
    last = now;
    const dt = Math.min(0.05, raw / 1000);
    S.time += dt;
    S.frame += 1;

    /* 画质自适应：连续掉帧就降一档，稳定后再升回去 */
    if (raw > 30) { slow++; fast = 0; } else if (raw < 20) { fast++; if (slow > 0) slow--; }
    if (slow > 40 && S.quality > 0) { S.quality--; slow = 0; }
    if (fast > 300 && S.quality < 2) { S.quality++; fast = 0; }

    /* 时间、季节、天气 */
    const flow = dt * S.speed * (reduced ? 0.5 : 1);
    const prevTod = S.tod;
    S.tod = (S.tod + flow / DAY_SECONDS) % 1;
    /* 每天黄昏放一次灯：秋天放得最多 */
    if (prevTod < 0.74 && S.tod >= 0.74 && S.speed > 0) {
      const n = [2, 2, 5, 2][S.season];
      for (let i = 0; i < n; i++) {
        V.life.launchLantern(S, S.camX + (i + 0.5) * S.W / n + (V.hash(i, 7, S.season) - 0.5) * 60, S.waterY - 40 - V.hash(i, 9, S.season) * 50);
      }
    }
    if (S.auto && S.speed > 0) {
      S.dayClock += flow / DAY_SECONDS;
      if (S.dayClock >= 1) { S.dayClock = 0; setSeason(S.season + 1); }
    }
    const target = TARGET[S.weather];
    for (const k of Object.keys(target)) S.w[k] += (target[k] - S.w[k]) * Math.min(1, dt * 0.9);
    S.wind += (target.wind - S.wind) * Math.min(1, dt * 0.6);
    if (!drag && !reduced) S.camX = clamp(S.camX + dt * 2.2 * (0.4 + S.wind), 0, Math.max(0, WW - S.W));
    if (S.camX >= WW - S.W - 1) S.camX = 0;

    /* 闪电 */
    if (!reduced && S.w.storm > 0.5 && Math.random() < dt * 0.22) {
      S.flash = 1;
      const x = Math.random() * S.W;
      const pts = [];
      let px = x, py = 0;
      while (py < S.horizonY + 30) { pts.push([px, py]); px += (Math.random() - 0.5) * 16; py += 6 + Math.random() * 10; }
      S.bolt = pts;
      V.audio.thunder();
    }
    S.flash = Math.max(0, S.flash - dt * 3.4);

    V.world.tick();
    V.world.fade = Math.min(1, V.world.fade + dt / 1.6);
    V.life.update(S, dt);
    V.audio.update(S);

    /* 天空 */
    if (S.frame % 3 === 0 || S.frame < 4) V.sky.render(S);
    else { S.horizonY = Math.max(40, S.waterY - 58); }

    /* 地形 */
    terX.clearRect(0, 0, S.W, S.H);
    for (const def of V.LAYERS) {
      const cur = V.world.layer(def);
      const x = -Math.round(S.camX * def.parallax), y = S.waterY - def.maxH;
      const prev = V.world.from !== V.world.season && V.world.fade < 1 ? V.world.prevLayer(def) : null;
      if (prev) {
        terX.globalAlpha = 1;
        terX.drawImage(prev, x, y);
        terX.globalAlpha = V.world.fade;
        terX.drawImage(cur, x, y);
        terX.globalAlpha = 1;
      } else {
        terX.drawImage(cur, x, y);
      }
      if (def.id === 'mid') V.sky.fog(terX, S, S.w.fog);
    }
    V.life.drawTerrain(S, terX);

    /* 光照：地形 ×（环境光 + 灯） */
    lightPass();
    terLitX.globalCompositeOperation = 'source-over';
    terLitX.clearRect(0, 0, S.W, S.H);
    terLitX.drawImage(terC, 0, 0);
    terLitX.globalCompositeOperation = 'multiply';
    terLitX.drawImage(litC, 0, 0);
    terLitX.globalCompositeOperation = 'destination-in';
    terLitX.drawImage(terC, 0, 0);
    terLitX.globalCompositeOperation = 'source-over';

    /* 合成 */
    ctx.drawImage(skyC, 0, 0);
    ctx.drawImage(terLitC, 0, 0);
    V.life.drawEmissive(S, ctx);
    drawWater();
    V.life.drawFront(S, ctx);

    if (S.bolt && S.flash > 0.5) {
      ctx.fillStyle = 'rgba(244,248,255,0.95)';
      for (let i = 0; i < S.bolt.length - 1; i++) {
        const [x0, y0] = S.bolt[i], [x1, y1] = S.bolt[i + 1];
        const steps = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0)));
        for (let s = 0; s <= steps; s++) ctx.fillRect(Math.round(x0 + (x1 - x0) * s / steps), Math.round(y0 + (y1 - y0) * s / steps), 1, 1);
      }
    }

    if (S.frame % 20 === 0) syncHud();
  }

  V.api = {
    setSeason, setWeather, setSpeed, setAuto,
    setTod(t) { S.tod = ((t % 1) + 1) % 1; },
    setCam(x) { S.camX = clamp(x, 0, Math.max(0, WW - S.W)); },
    state: S,
  };

  /* ---------------- 启动 ---------------- */
  resize();
  V.life.init();
  V.world.ensure(S.season);
  V.world.prebuild((S.season + 1) % 4);
  syncHud();
  window.addEventListener('resize', () => { resize(); lastKeyReset(); });
  function lastKeyReset() { S.frame = 0; }
  requestAnimationFrame(frame);
  if (embedded) document.documentElement.classList.add('is-embedded');
  if (params.get('ui') === '0') document.documentElement.classList.add('hud-hidden');
})();
