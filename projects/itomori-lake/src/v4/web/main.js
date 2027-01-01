/* 糸守湖 v4 — 入口
 * 加载实测数据 -> 建场景 -> 起相机 -> 昼夜过渡 -> 对外通信（首页详情面板）。
 */
import * as THREE from 'three';
import { createWorld } from './scene.js';
import { createRig } from './controls.js';
import { PRESETS, COLOR_KEYS, NUMBER_KEYS } from './presets.js';

const Q = new URLSearchParams(location.search);
const reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const easeInOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

const boot = document.getElementById('boot');
const bootBar = boot ? boot.querySelector('i') : null;
const fallback = document.getElementById('fallback');

let loaded = 0;
const TOTAL = 9;
function progress(weight) {
  loaded += weight;
  if (bootBar) bootBar.style.transform = 'scaleX(' + clamp(loaded / TOTAL, 0, 1).toFixed(3) + ')';
}

function hasWebGL2() {
  try {
    const c = document.createElement('canvas');
    return !!c.getContext('webgl2');
  } catch (_) {
    return false;
  }
}

/* ------------------------------------------------------------- 状态插值 */
const resolved = {};
for (const mode of ['dusk', 'day']) {
  resolved[mode] = {};
  for (const key of COLOR_KEYS) resolved[mode][key] = new THREE.Color(PRESETS[mode][key]);
  for (const key of NUMBER_KEYS) resolved[mode][key] = PRESETS[mode][key];
}
const state = {};
for (const key of COLOR_KEYS) state[key] = new THREE.Color();
for (const key of NUMBER_KEYS) state[key] = 0;

function blendState(t) {
  const a = resolved.dusk, b = resolved.day;
  for (const key of NUMBER_KEYS) state[key] = a[key] + (b[key] - a[key]) * t;
  for (const key of COLOR_KEYS) state[key].copy(a[key]).lerp(b[key], t);
}

/* ------------------------------------------------------------------ 启动 */
/* 弱网也要能起来：单个请求卡死不能把整个作品挂住。 */
async function fetchRetry(url, tries = 3, timeoutMs = 30000) {
  let lastError;
  for (let i = 0; i < tries; i++) {
    try {
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), timeoutMs);
      const res = await fetch(url, { signal: ctl.signal });
      clearTimeout(timer);
      if (!res.ok) throw new Error('HTTP ' + res.status + ' for ' + url);
      return res;
    } catch (error) {
      lastError = error;
      if (i < tries - 1) await new Promise(resolve => setTimeout(resolve, 800 * (i + 1)));
    }
  }
  throw lastError;
}

async function boot3d() {
  const canvas = document.getElementById('view');

  if (!hasWebGL2()) {
    if (fallback) fallback.hidden = false;
    if (boot) boot.remove();
    return;
  }

  const meta = await (await fetchRetry('data/meta.json')).json();
  progress(1);

  const gridBuf = await (await fetchRetry('data/grid.f32')).arrayBuffer();
  const heights = new Float32Array(gridBuf);
  progress(1);

  const binBuf = await (await fetchRetry('data/buildings.bin')).arrayBuffer();
  const dv = new DataView(binBuf);
  const magic = String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3));
  if (magic !== 'ITMB') throw new Error('buildings.bin 头不对');
  const bCount = dv.getUint32(4, true);
  const bStride = dv.getUint32(8, true);
  const bData = new Float32Array(binBuf, 16, bCount * bStride);
  progress(1);

  const lakePoly = await (await fetchRetry('data/lake_poly.json')).json();
  progress(0.5);
  const ridgeData = await (await fetchRetry('data/far_ridge.json')).json();
  progress(0.5);

  const loader = new THREE.TextureLoader();
  const loadTex = (url, weight) => new Promise((resolve, reject) => {
    const attempt = n => {
      loader.load(url, resolve, evt => {
        if (evt.total) progress(weight * (evt.loaded / evt.total) * 0.9);
      }, undefined, error => {
        if (n < 2) setTimeout(() => attempt(n + 1), 900 * (n + 1));
        else reject(error);
      });
    };
    attempt(0);
  });
  const farTex = await loadTex('data/ground_far.webp', 1);
  farTex.colorSpace = THREE.SRGBColorSpace;
  farTex.anisotropy = 8;
  progress(0.1);
  const midTex = await loadTex('data/ground_mid.webp', 2);
  midTex.colorSpace = THREE.SRGBColorSpace;
  midTex.anisotropy = 8;
  progress(0.2);
  const nearTex = await loadTex('data/ground_near.webp', 2);
  nearTex.colorSpace = THREE.SRGBColorSpace;
  nearTex.anisotropy = 8;
  progress(0.4);
  const lakeDistTex = await loadTex('data/lake_dist.png', 0.2);
  lakeDistTex.colorSpace = THREE.NoColorSpace;
  progress(0.2);
  const ultraTex = await loadTex('data/ground_ultra.webp', 0.7);
  ultraTex.colorSpace = THREE.SRGBColorSpace;
  ultraTex.anisotropy = 8;
  progress(0.5);
  const aoTex = await loadTex('data/ao_near.png', 0.3);
  aoTex.colorSpace = THREE.NoColorSpace;
  progress(0.2);

  const w = canvas.clientWidth || window.innerWidth;
  const h = canvas.clientHeight || window.innerHeight;

  const renderer = new THREE.WebGLRenderer({
    canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance',
  });
  // 像素比上限：手机和桌面都别把帧缓冲撑太大（同时限制总像素数）
  const dpr = Q.get('pr')
    ? parseFloat(Q.get('pr'))
    : Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(2600000 / Math.max(1, w * h)));
  renderer.setPixelRatio(dpr);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const segd = Q.get('segd') ? parseInt(Q.get('segd'), 10) : 1;
  const world = createWorld({
    renderer, meta,
    heights, shape: [meta.gh, meta.gw],
    buildings: { data: bData, count: bCount },
    lakePoly, ridgeData, farTex, midTex, nearTex, ultraTex, lakeDistTex, aoTex,
    segd, width: w, height: h,
    useBloom: Q.get('bloom') !== '0',
  });

  /* ---- 初始机位 ---- */
  const cam = meta.cam;
  const camX = world.xOf(cam.lon);
  const camZ = world.zOf(cam.lat);
  const groundY = world.sampleHeight(camX, -camZ) || 780;
  const lookX = world.xOf(cam.look_lon);
  const lookZ = world.zOf(cam.look_lat);
  const lookY = meta.water_el + 6;
  const dx = lookX - camX, dz = lookZ - camZ, dy = lookY - (groundY + cam.up);
  const flatDist = Math.hypot(dx, dz);
  const home = {
    x: camX, y: groundY + cam.up, z: camZ,
    yaw: Math.atan2(dx, -dz),
    pitch: Math.atan2(dy, flatDist),
    fov: cam.fov,
    up: cam.up,
    groundY,
  };

  const rig = createRig({
    camera: world.camera,
    dom: canvas,
    home,
    sampleHeight: world.sampleHeight,
    moveRadius: 170,
  });

  /* ---- 昼夜 ---- */
  let mode = Q.get('mode') === 'day' ? 'day' : 'dusk';
  let blend = mode === 'day' ? 1 : 0;
  let anim = null;
  blendState(blend);
  world.apply(state);

  function notify() {
    const payload = { type: 'itomori:state', mode, blend, moved: rig.touched };
    if (window.parent && window.parent !== window) {
      try { window.parent.postMessage(payload, '*'); } catch (_) {}
    }
  }

  function setMode(next) {
    next = next === 'day' ? 'day' : 'dusk';
    if (next === mode) return;
    mode = next;
    anim = { from: blend, to: next === 'day' ? 1 : 0, t0: performance.now(), dur: reduce ? 1 : 1400 };
    notify();
  }

  window.addEventListener('message', event => {
    const data = event.data;
    if (!data || typeof data !== 'object') return;
    if (event.source !== window.parent) return;
    if (data.type === 'itomori:mode') setMode(data.mode);
    else if (data.type === 'itomori:command' && data.command === 'reset') rig.reset();
  });

  window.addEventListener('keydown', event => {
    if (event.key === '1') setMode('dusk');
    else if (event.key === '2') setMode('day');
  });

  /* ---- 尺寸 ---- */
  function layout() {
    const cw = Math.max(1, canvas.clientWidth);
    const ch = Math.max(1, canvas.clientHeight);
    world.resize(cw, ch);
    // 小卡片里让竖向滑动留给页面滚动；画面够大（详情面板 / 独立打开）就全权接管，
    // 上、下、左、右都能转。
    canvas.style.touchAction = ch > 300 ? 'none' : 'pan-y';
  }
  layout();
  if ('ResizeObserver' in window) new ResizeObserver(layout).observe(canvas);
  window.addEventListener('resize', layout);

  /* ---- 主循环 ---- */
  let last = performance.now();
  let fpsAcc = 0, fpsFrames = 0, fps = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.06, (now - last) / 1000);
    last = now;
    rig.update(dt);
    if (anim) {
      const t = clamp((now - anim.t0) / anim.dur, 0, 1);
      blend = anim.from + (anim.to - anim.from) * easeInOut(t);
      if (t >= 1) { blend = anim.to; anim = null; }
      blendState(blend);
      world.apply(state);
    }
    world.render(now);
    fpsAcc += dt; fpsFrames++;
    if (fpsAcc >= 1) { fps = Math.round(fpsFrames / fpsAcc); fpsAcc = 0; fpsFrames = 0; }
  }
  requestAnimationFrame(frame);

  // 测试钩子：把昼夜直接拨到某个中间态，方便截图核对过渡。
  function setBlend(value) {
    anim = null;
    blend = clamp(Number(value) || 0, 0, 1);
    blendState(blend);
    world.apply(state);
    notify();
  }

  window.Itomori = {
    setMode,
    setBlend,
    toggle: () => setMode(mode === 'dusk' ? 'day' : 'dusk'),
    reset: () => rig.reset(),
    state: () => ({ mode, blend, moved: rig.touched, fps, buildings: world.counts.buildings }),
  };
  window.__ITOMORI_READY__ = true;

  if (boot) {
    boot.classList.add('is-done');
    setTimeout(() => boot.remove(), 700);
  }
  notify();
}

boot3d().catch(error => {
  console.error(error);
  window.__ITOMORI_ERROR__ = String((error && error.stack) || error);
  if (fallback) fallback.hidden = false;
  if (boot) boot.remove();
});
