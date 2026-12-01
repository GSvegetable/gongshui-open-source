/*!
 * <liquid-toggle-math2>  水银数学增强版 2.0
 * 继承原版 1.7.3 的视觉与交互，增加质量/动量/碰撞/阻力/表面张力数值模型
 *
 * 用法:
 *   <script src="/math2-toggle.js"></script>
 *   <liquid-toggle-math2 checked aria-label="夜间模式"></liquid-toggle-math2>
 *
 * 属性:  checked  disabled  glow="#dce2eb"  name  value
 * 事件:  input / change   (e.detail.checked)
 * 方法:  el.toggle()      属性: el.checked / el.disabled
 * 尺寸:  liquid-toggle-math2 { --lt-width: 280px }   高度按比例自动
 * 颜色:  glow="#ff7a59"  或  liquid-toggle-math2 { --lt-glow: #ff7a59 }
 *
 * 注意: 普通组件实例的水珠活动范围受组件画布约束；独立预览可通过 splash-viewport 扩展到整个可视屏幕。
 */
(() => {
  'use strict';
  if (window.customElements && customElements.get('liquid-toggle-math2')) return;

  /* ================= 几何(逻辑单位,整体按宿主宽度等比缩放) ================= */
  const W = 240, H = 112, BZ = 11, PAD = 66, R0 = 44, CY = H / 2;
  const XL = BZ + R0 + 5, XR = W - BZ - R0 - 5;      // 水银静止时的圆心位置
  const WALL_L = BZ, WALL_R = W - BZ;                // 凹槽内壁
  const MAXN = 36, TAIL = 5;
  const TR = [0.86, 0.74, 0.62, 0.50, 0.40];         // 拖尾各节半径比例
  const TAIL_RATE = [30, 21, 15, 11, 8];             // 拖尾各节跟随速度,越小越滞后
  const DT = 1 / 120;

  // Physics-enhanced legacy model. Length is in scene pixels; mass is proportional to area.
  const PHYS = Object.freeze({ bodyMass:R0*R0*0.65, maxDetachedFraction:0.46, gravity:9.81, airDensity:0.0012, dragCoefficient:0.47, dynamicViscosity:0.006, surfaceTension:1200, capillaryRange:12, bulkModulus:22, pressureScale:0.003, restitution:0.34, friction:0.16, rollingFriction:0.08, mergeSpeed:42, cfl:0.45, maxSubsteps:8 }); // Scene-scale physical coefficients.
  const VIEWPORT_SPLASH = 'splash-viewport';
  const MAX_BEADS = MAXN - TAIL - 1;

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  function parseColor(str) {
    const c = document.createElement('canvas').getContext('2d');
    c.fillStyle = '#000'; c.fillStyle = str;
    const v = c.fillStyle;
    if (v[0] === '#') return [1, 3, 5].map(i => parseInt(v.slice(i, i + 2), 16) / 255);
    const m = v.match(/[\d.]+/g);
    return [m[0] / 255, m[1] / 255, m[2] / 255];
  }

  /* ================= 着色器 ================= */
  const VERT = '#version 300 es\n' + `
void main(){
  vec2 v = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(v * 2.0 - 1.0, 0.0, 1.0);
}`;

  const FRAG = '#version 300 es\n' + `
precision highp float;
#define MAXN ${MAXN}
#define K 0.115
out vec4 oc;

uniform vec2  uRes;
uniform vec2  uSize;
uniform vec2  uPad;
uniform float uPx;
uniform vec2  uTrack;
uniform float uBz;
uniform vec4  uHead;
uniform int   uN;
uniform vec4  uA[MAXN];
uniform float uR[MAXN];
uniform vec4  uBox;
uniform float uOn;
uniform float uAg;
uniform float uT;
uniform vec3  uGlow;
uniform vec2  uRest;
uniform vec2  uMotion;

float hash(vec2 p){
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec4 over(vec4 a, vec4 b){ return a + b * (1.0 - a.a); }

float sdTrack(vec2 p, out vec2 g){
  vec2 q = p - uTrack * 0.5;
  float hh = uTrack.y * 0.5;
  float hw = uTrack.x * 0.5 - hh;
  vec2 v = vec2(max(abs(q.x) - hw, 0.0) * sign(q.x), q.y);
  float l = length(v);
  g = v / max(l, 1e-4);
  return l - hh;
}
float sdTrackD(vec2 p){ vec2 g; return sdTrack(p, g); }

// Rectangular studio cards reflected by an opaque liquid-metal surface.
float studioCard(vec3 r, vec3 direction, float halfWidth, float halfHeight, float feather){
  vec3 center = normalize(direction);
  vec3 right = normalize(cross(vec3(0.0, 0.0, 1.0), center));
  vec3 up = normalize(cross(center, right));
  float depth = dot(r, center);
  float x = abs(dot(r, right) / max(depth, 1e-3));
  float y = abs(dot(r, up) / max(depth, 1e-3));
  float face = smoothstep(0.02, 0.22, depth);
  float sx = 1.0 - smoothstep(halfWidth, halfWidth + feather, x);
  float sy = 1.0 - smoothstep(halfHeight, halfHeight + feather, y);
  return face * sx * sy;
}

vec3 env(vec3 r){
  // A quiet black-chrome cyclorama with broad, deliberately shaped reflection cards.
  // The silver reads from alternating bright and dark studio geometry, not painted gradients.
  float h = smoothstep(-0.10,0.16,r.z);
  vec3 ceiling = mix(vec3(0.075,0.076,0.078),vec3(0.22,0.225,0.23),smoothstep(0.02,0.96,r.z));
  vec3 floorTone = mix(vec3(0.020,0.020,0.021),vec3(0.078,0.080,0.083),smoothstep(0.0,0.92,-r.z));
  vec3 c = mix(floorTone,ceiling,h);

  // Main overhead softbox: wide enough to create a continuous liquid highlight.
  float softbox = studioCard(r,vec3(-0.42,-0.48,0.77),0.34,0.82,0.12);
  // Narrow vertical strip gives the characteristic bright-to-dark roll on curved metal.
  float verticalStrip = studioCard(r,vec3(0.78,0.43,0.46),0.052,0.88,0.045);
  // A secondary, lower card creates a softer reflected band rather than a white outline.
  float lowerCard = studioCard(r,vec3(-0.12,-0.94,0.32),0.42,0.105,0.075);
  float edgeCard = studioCard(r,vec3(-0.86,0.12,0.50),0.085,0.42,0.055);
  c += vec3(1.08,1.09,1.10)*softbox;
  c += vec3(0.83,0.85,0.87)*verticalStrip;
  c += vec3(0.43,0.44,0.46)*lowerCard;
  c += vec3(0.49,0.50,0.52)*edgeCard;

  // Negative fill cards are essential to a convincing chrome reflection.
  float flagWide = studioCard(r,vec3(0.10,0.72,0.68),0.16,0.66,0.045);
  float flagNarrow = studioCard(r,vec3(-0.94,-0.10,0.32),0.065,0.78,0.035);
  float flagTop = studioCard(r,vec3(0.18,-0.22,0.96),0.54,0.060,0.035);
  c *= 1.0-0.78*flagWide;
  c *= 1.0-0.68*flagNarrow;
  c *= 1.0-0.46*flagTop;

  // A subtle grazing reflection keeps the silhouette metallic without a fake rim.
  c += vec3(0.056,0.058,0.061)*pow(1.0-clamp(r.z,0.0,1.0),2.6);
  return clamp(c,0.0,1.0);
}

void main(){
  vec2 fc = gl_FragCoord.xy;
  vec2 p = vec2(fc.x, uRes.y - fc.y) / uRes * uSize - vec2(uPad);
  float px = uPx;
  float cy = uTrack.y * 0.5;

  vec2 g0;
  float dt = sdTrack(p, g0);

  // 1) 外部投影 + 开启时的光晕
  float dsh = sdTrackD(p - vec2(2.0, 12.0));
  vec4 col = vec4(0.0, 0.0, 0.0, 0.60 * (1.0 - smoothstep(-10.0, 26.0, dsh)));
  // No colored outer halo: the metal is defined by reflected studio highlights.

  // 2) 开关本体:金属斜面边框 + 凹槽
  float cov = 1.0 - smoothstep(-0.7 * px, 0.7 * px, dt);
  if (cov > 0.0) {
    float u = clamp(-dt / uBz, 0.0, 1.0);

    float sOut = (1.0 - smoothstep(0.0, 0.42, u)) * 0.93;
    float sIn  = smoothstep(0.58, 1.0, u) * 0.93;
    vec2 bn = g0 * (sOut - sIn);
    float bz = sqrt(max(1.0 - dot(bn, bn), 0.03));
    vec3 bR = vec3(2.0 * bz * bn, 2.0 * bz * bz - 1.0);
    vec3 bez = env(bR) * vec3(0.58, 0.61, 0.68) + 0.012;
    bez += vec3(0.035) * uOn * smoothstep(0.62, 1.0, u);
    bez *= 0.965 + 0.07 * hash(fc);

    float dw = -dt - uBz;
    float wm = smoothstep(-0.8 * px, 0.8 * px, dw);
    vec3 wc = vec3(0.030, 0.032, 0.035) + vec3(0.010, 0.011, 0.012) * clamp(1.0 - p.y / uTrack.y, 0.0, 1.0);
    float ao = exp(-max(dw, 0.0) / 10.0);
    float cs = smoothstep(-uBz - 3.0, -uBz + 3.0, sdTrackD(p + vec2(-0.7071, -0.7071) * 8.0));
    wc *= (1.0 - 0.60 * ao) * (1.0 - 0.55 * cs);

    vec2 hv = (p - uHead.xy) * vec2(0.62, 1.0);
    float glw = uOn * (0.20 + 1.0 * exp(-length(hv) / 58.0));
    wc += vec3(0.13) * glw * (0.45 + 0.55 * (1.0 - 0.7 * ao));

    // 凹刻标记:左边圆环(关),右边竖线(开)
    float mr = abs(length(p - vec2(uRest.x, cy)) - 8.5) - 1.3;
    vec2 pb = p - vec2(uRest.y, cy);
    float mb = length(vec2(pb.x, pb.y - clamp(pb.y, -8.5, 8.5))) - 1.5;
    float mk = 1.0 - smoothstep(-px, px, min(mr, mb));
    wc = mix(wc, vec3(0.17, 0.18, 0.20), mk * 0.9);

    vec3 body = mix(bez, wc, wm);
    col = over(vec4(body * cov, cov), col);
  }

  // 3) 水银
  if (p.x > uBox.x && p.y > uBox.y && p.x < uBox.z && p.y < uBox.w) {
    vec2 psh = p - vec2(2.0, 7.0);
    float S = 0.0, SR = 0.0, ds = 1e4;
    vec2 SG = vec2(0.0);
    {
      vec2 ab = uHead.zw;
      vec2 q = p - uHead.xy;
      float rr = min(ab.x, ab.y);
      float dh = (length(q / ab) - 1.0) * rr;
      vec2 gq = q / (ab * ab);
      float e = exp(-K * dh);
      S += e; SR += e * rr; SG += e * gq / max(length(gq), 1e-4);
      ds = min(ds, (length((psh - uHead.xy) / ab) - 1.0) * rr);
    }
    for (int i = 0; i < MAXN; i++) {
      if (i >= uN) break;
      vec4 a = uA[i];
      float r = uR[i];
      vec2 ba = a.zw;
      float il = 1.0 / max(dot(ba, ba), 1e-4);
      vec2 pa = p - a.xy;
      vec2 v = pa - ba * clamp(dot(pa, ba) * il, 0.0, 1.0);
      float l = length(v);
      float e = exp(-K * (l - r));
      S += e; SR += e * r; SG += e * v / max(l, 1e-4);
      vec2 pq = psh - a.xy;
      vec2 vq = pq - ba * clamp(dot(pq, ba) * il, 0.0, 1.0);
      ds = min(ds, length(vq) - r);
    }
    float d = -log(max(S, 1e-9)) / K;

    float shA = (1.0 - smoothstep(-4.0, 9.0, ds)) * 0.22;
    col = over(vec4(0.0, 0.0, 0.0, shA), col);

    if (d < px) {
      float reff = max(SR / S,1.0);
      vec2 dir = SG / max(length(SG),1e-4);
      // The implicit field supplies the broad shape; curvature is strongest at the meniscus.
      float m = pow(clamp(1.0 + d / reff,0.0,1.0),1.22);
      float motionAmp = clamp(length(uMotion),0.0,1.0);
      vec2 bodyQ = (p-uHead.xy)/max(uHead.zw,vec2(1.0));
      float bodyR = length(bodyQ);

      // Surface motion is advected from the moving body. At rest it nearly disappears:
      // no arbitrary sine texture crawling over an otherwise motionless metal surface.
      vec2 flowDir = normalize(uMotion+vec2(0.0001,0.0));
      float advected = dot(p-uHead.xy,flowDir)*0.082-uT*3.8;
      float wake = sin(advected+sin(p.y*0.105+uT*1.2))*exp(-bodyR*0.62);
      float capillaryPhase = bodyR*20.0-uT*(4.0+4.0*motionAmp);
      float capillary = cos(capillaryPhase)*exp(-bodyR*1.65)*motionAmp;
      float microWave = sin(p.x*0.21+p.y*0.16-uT*1.4)*0.0025*motionAmp;
      vec2 radial = normalize(bodyQ+vec2(1e-4));
      vec2 nxy = dir*m
        + radial*(capillary*0.020)
        + vec2(wake,-wake*0.58)*(0.006+0.012*motionAmp)*motionAmp*m
        + vec2(microWave,-microWave*0.7);

      // Slightly flatten the central surface and sharpen the transition at the edge.
      float edge = 1.0-smoothstep(0.48,0.98,bodyR);
      nxy *= mix(0.92,1.0,edge);
      float nl = length(nxy);
      nxy *= min(1.0,0.998/max(nl,1e-4));
      float nz = sqrt(max(1.0-dot(nxy,nxy),0.0));
      vec3 n = vec3(nxy,nz);
      vec3 R = normalize(vec3(2.0*nz*nxy,2.0*nz*nz-1.0));

      // Opaque silver conductor. Reflection remains the dominant source of brightness.
      vec3 sharpReflection = env(R);
      // A small, curvature-dependent reflection footprint gives the surface body,
      // while preserving crisp studio-card edges on the calmer central area.
      vec3 blurReflection =
        env(normalize(R+vec3(0.018,0.0,0.0)))*0.28+
        env(normalize(R-vec3(0.018,0.0,0.0)))*0.28+
        env(normalize(R+vec3(0.0,0.018,0.0)))*0.22+
        env(normalize(R-vec3(0.0,0.018,0.0)))*0.22;
      float roughness = clamp(0.035+0.075*motionAmp+0.035*(1.0-edge),0.025,0.15);
      vec3 mc = mix(sharpReflection,blurReflection,roughness);

      // Silver has high, neutral reflectance; avoid the tinted plastic look.
      mc *= vec3(0.95,0.95,0.96);
      float grazing = pow(1.0-nz,4.0);
      mc = mix(mc,mc*vec3(1.025,1.03,1.04),grazing*0.22);

      // A single restrained specular glint follows the reflected key light.
      vec3 L = normalize(vec3(-0.42,-0.48,0.77));
      vec3 H = normalize(L+vec3(0.0,0.0,1.0));
      float nh = max(dot(n,H),0.0);
      mc += vec3(pow(nh,220.0)*0.095);
      mc += uGlow*(pow(nh,190.0)*uOn*0.008);

      // Thin liquid edge: a soft meniscus transition, not a bright drawn contour.
      float meniscus = exp(-abs(d)/max(1.35*px,0.9));
      mc += vec3(0.045,0.052,0.060)*meniscus*(0.22+0.18*motionAmp);
      mc = clamp(mc,0.0,1.0);

      float aa = 1.0 - smoothstep(-0.6 * px, 0.6 * px, d);
      col = over(vec4(mc * aa, aa), col);
    }
  }

  col.rgb += vec3((hash(fc) - 0.5) * (1.5 / 255.0)) * col.a;   // 抖动,消除暗部色带
  col.rgb = min(col.rgb, vec3(col.a));
  oc = col;
}`;

  const CSS = `
:host{
  --lt-width:240px;
  display:inline-block;position:relative;vertical-align:middle;
  width:var(--lt-width);aspect-ratio:${W}/${H};border-radius:999px;
  cursor:pointer;outline:none;touch-action:pan-y;
  user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;
}
:host([disabled]),:host([data-form-disabled]){cursor:not-allowed;opacity:.45;filter:grayscale(.5)}
:host(:focus-visible){outline:2px solid var(--lt-focus,rgba(255,255,255,.85));outline-offset:7px}
canvas{
  position:absolute;pointer-events:none;
  left:${-PAD / W * 100}%;top:${-PAD / H * 100}%;
  width:${(W + 2 * PAD) / W * 100}%;height:${(H + 2 * PAD) / H * 100}%;
}
.fb{display:none;position:absolute;inset:0;border-radius:999px;box-sizing:border-box;
  border:calc(var(--u,1) * ${BZ}px) solid transparent;
  background:
    radial-gradient(120% 160% at 30% 10%,#1a2030,#080a0f 70%) padding-box,
    linear-gradient(160deg,#b4bccd,#4a5263 22%,#12151c 50%,#323a4b 78%,#b9c1d2) border-box;
  box-shadow:inset 0 6px 14px rgba(0,0,0,.85),0 12px 28px rgba(0,0,0,.55),
    0 0 calc(var(--on,0) * 18px) rgba(220,228,240,calc(var(--on,0) * .16))}
:host(.is-fallback) .fb{display:block}
:host([splash-viewport]) canvas{position:fixed;left:0;top:0;width:100vw;height:100vh;z-index:9999}
`;

  class LiquidToggle extends HTMLElement {
    static get observedAttributes() { return ['checked', 'disabled', 'glow', 'value', 'mode', 'splash-viewport']; }
    static get formAssociated() { return true; }

    constructor() {
      super();
      try { this._in = this.attachInternals(); } catch (_) { this._in = null; }
      const root = this.attachShadow({ mode: 'open' });
      root.innerHTML = '<style>' + CSS + '</style><div class="fb"></div>';
      this._fb = root.querySelector('.fb');
      this._A = new Float32Array(MAXN * 4);
      this._Rr = new Float32Array(MAXN);
      this._glow = [0.92, 0.92, 0.93];
      this._initialChecked = null;
      this._formDisabled = false;
      this._q = 1; this._ft = 0.0167; this._warm = 0; this._acc = 0; this._last = 0;
      this._running = false; this._ready = false; this._lost = false;
      this._gl = null; this._ctx2d = null; this._n = 0; this._box = [0, 0, 0, 0];
      this._sh = { a: R0, b: R0 };
      this._rm = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
      this._s = {
        x: XL, v: 0, on: false, aim: XL,
        drag: false, moved: false, pid: -1, startPx: 0, startX: XL, dragTarget: XL,
        press: 0, pressT: 0, comp: 0, compV: 0, bul: 0, bulV: 0, ag: 0,
        hit: 0, emit: 0, t: 0, gx: 0, gy: 0, pulse: 0, pulseV: 0, massDetached: 0, beads: [], ledger: { air:0, viscosity:0, wall:0, collision:0 }, diagnostics: null,
        tail: Array.from({ length: TAIL }, () => ({ x: XL, y: CY }))
      };
      this._frame = this._frame.bind(this);
      this._orientation = this._onOrientation.bind(this);
      this._onViewportResize = () => this._resize();
      this._view = null;
      this._makeCanvas();

      this.addEventListener('pointerdown', e => this._down(e));
      this.addEventListener('pointermove', e => this._move(e));
      this.addEventListener('pointerup', e => this._up(e));
      this.addEventListener('pointercancel', e => this._up(e));
      this.addEventListener('lostpointercapture', e => this._up(e));
      this.addEventListener('keydown', e => this._key(e));
      this.addEventListener('contextmenu', e => e.preventDefault());
      this.addEventListener('click', e => { if (e.detail === 0 && !this.disabled) this._commit(!this.checked); });
    }

    /* ---------- 生命周期与属性 ---------- */
    connectedCallback() {
      if (this._initialChecked === null) this._initialChecked = this.checked;
      if (!this.hasAttribute('role')) this.setAttribute('role', 'switch');
      this._syncDisabled();
      this.setMode(this.getAttribute('mode') || 'return');
      this._readGlow();
      this._initRenderer();
      this._syncState(true);
      window.addEventListener('resize', this._onViewportResize, { passive: true });
      this._ro = new ResizeObserver(() => this._resize());
      this._ro.observe(this);
      this._ready = true;
      this._resize();
    }
    disconnectedCallback() {
      if (this._ro) this._ro.disconnect();
      window.removeEventListener('resize', this._onViewportResize);
      this.disableGyro();
      cancelAnimationFrame(this._raf);
      this._running = false;
    }
    attributeChangedCallback(name, oldV, newV) {
      if (oldV === newV) return;
      if (name === 'checked') this._syncState(false);
      else if (name === 'disabled') this._syncDisabled();
      else if (name === 'glow') { this._readGlow(); this._render(); }
      else if (name === 'value') this._syncFormValue();
      else if (name === 'mode') this.setMode(newV || 'return');
      else if (name === VIEWPORT_SPLASH) this._resize();
    }

    get checked() { return this.hasAttribute('checked'); }
    set checked(v) { this.toggleAttribute('checked', !!v); }
    get disabled() { return this.hasAttribute('disabled') || this._formDisabled; }
    set disabled(v) { this.toggleAttribute('disabled', !!v); }
    get value() { return this.getAttribute('value') || 'on'; }
    set value(v) { this.setAttribute('value', String(v)); }
    get mode() { return this._mode || 'return'; }
    set mode(v) { this.setMode(v); }
    formDisabledCallback(disabled) { this._formDisabled = !!disabled; this._syncDisabled(); }
    formResetCallback() { if (this._initialChecked !== null) this.checked = this._initialChecked; }
    formStateRestoreCallback(state) { this.checked = state === 'checked'; }
    toggle() { if (!this.disabled) this._commit(!this.checked); }
    getPhysicsDiagnostics() { return this._s.diagnostics ? { ...this._s.diagnostics, dissipated: { ...this._s.diagnostics.dissipated } } : null; }

    setMode(mode) {
      const next = ['return', 'pulse', 'gyro'].includes(mode) ? mode : 'return';
      if (next === this._mode) return this;
      const previous = this._mode;
      this._mode = next;
      if (previous === 'gyro' && next !== 'gyro') { this._s.gx = 0; this._s.gy = 0; }
      for (const b of this._s.beads) {
        if (next === 'return' || next === 'pulse') { b.mode = 1; b.rt = 0; }
        else { b.mode = 0; b.age = 0; b.hold = Infinity; b.k = 1; }
      }
      this._wake();
      this.dispatchEvent(new CustomEvent('modechange', { bubbles: true, composed: true, detail: { mode: next } }));
      return this;
    }

    async enableGyro() {
      if (!('DeviceOrientationEvent' in window)) return false;
      try {
        if (typeof DeviceOrientationEvent.requestPermission === 'function') {
          const permission = await DeviceOrientationEvent.requestPermission();
          if (permission !== 'granted') return false;
        }
        window.removeEventListener('deviceorientation', this._orientation);
        window.addEventListener('deviceorientation', this._orientation, { passive: true });
        this._gyroActive = true;
        this.setMode('gyro');
        return true;
      } catch (_) { return false; }
    }

    disableGyro() {
      window.removeEventListener('deviceorientation', this._orientation);
      this._gyroActive = false;
      this._s.gx = this._s.gy = 0;
      this._wake();
    }

    _onOrientation(event) {
      if (!this._gyroActive || event.gamma == null || event.beta == null) return;
      let gx = clamp(event.gamma / 38, -1, 1);
      let gy = clamp(event.beta / 55, -1, 1);
      const angle = screen.orientation && Number.isFinite(screen.orientation.angle) ? screen.orientation.angle : (window.orientation || 0);
      if (angle === 90) { const t = gx; gx = gy; gy = -t; }
      else if (angle === -90 || angle === 270) { const t = gx; gx = -gy; gy = t; }
      else if (Math.abs(angle) === 180) { gx = -gx; gy = -gy; }
      const s = this._s;
      s.gx += (gx - s.gx) * 0.22;
      s.gy += (gy - s.gy) * 0.22;
      this._wake();
    }

    _syncDisabled() {
      const d = this.disabled;
      this.setAttribute('aria-disabled', String(d));
      this.toggleAttribute('data-form-disabled', this._formDisabled);
      this.tabIndex = d ? -1 : 0;
      if (d && this._s.drag) {
        const pointerId = this._s.pid;
        this._s.drag = false; this._s.pressT = 0; this._s.aim = this._s.on ? XR : XL;
        try { if (this.hasPointerCapture(pointerId)) this.releasePointerCapture(pointerId); } catch (_) { /* 忽略 */ }
        this._wake();
      }
    }
    _readGlow() {
      const v = this.getAttribute('glow') || getComputedStyle(this).getPropertyValue('--lt-glow').trim();
      this._glow = [0.86, 0.89, 0.94];
      if (v) { try { this._glow = parseColor(v); } catch (_) { /* 保持默认色 */ } }
    }
    _syncState(force) {
      const on = this.hasAttribute('checked'), s = this._s;
      if (on === s.on && !force) return;
      s.on = on;
      this.setAttribute('aria-checked', String(on));
      this._syncFormValue();
      if (force || !this._ready) {
        s.x = s.aim = on ? XR : XL; s.v = 0;
        s.tail.forEach(n => { n.x = s.x; n.y = CY; });
        s.beads.length = 0; s.massDetached = 0; s.comp = s.compV = s.bul = s.bulV = 0;
      } else {
        s.aim = on ? XR + 70 : XL - 70;      // 瞄准墙外,保证以足够速度撞到头
        this._wake();
      }
    }
    _syncFormValue() {
      if (!this._in || typeof this._in.setFormValue !== 'function') return;
      try { this._in.setFormValue(this.checked ? this.value : null, this.checked ? 'checked' : null); } catch (_) { /* 忽略 */ }
    }
    _commit(on) {
      if (on === this.checked) return;
      this.toggleAttribute('checked', on);
      if (this._mode === 'pulse') { this._s.pulseV += on ? 5.2 : -5.2; this._s.compV += 12; this._wake(); }
      const detail = { checked: on };
      this.dispatchEvent(new CustomEvent('input', { bubbles: true, composed: true, detail }));
      this.dispatchEvent(new CustomEvent('change', { bubbles: true, composed: true, detail }));
    }

    /* ---------- 交互 ---------- */
    _lx(e) { const r = this.getBoundingClientRect(); return (e.clientX - r.left) / r.width * W; }
    _down(e) {
      if (this.disabled || (e.pointerType === 'mouse' && e.button !== 0)) return;
      const s = this._s;
      try { this.setPointerCapture(e.pointerId); } catch (_) { /* 忽略 */ }
      s.drag = true; s.moved = false; s.pid = e.pointerId;
      s.startPx = this._lx(e); s.startX = s.x; s.dragTarget = s.x;
      s.pressT = 1;
      this._wake();
    }
    _move(e) {
      const s = this._s;
      if (!s.drag || e.pointerId !== s.pid) return;
      const dx = this._lx(e) - s.startPx;
      if (Math.abs(dx) > 4) s.moved = true;
      s.dragTarget = s.startX + dx;
    }
    _up(e) {
      const s = this._s;
      if (!s.drag || e.pointerId !== s.pid) return;
      s.drag = false; s.pressT = 0;
      try { this.releasePointerCapture(e.pointerId); } catch (_) { /* 忽略 */ }
      const cancelled = e.type !== 'pointerup';
      let on = s.on;
      if (s.moved) on = (s.x + s.v * 0.10) > (XL + XR) / 2;   // 拖动:按位置加一点速度判断
      else if (!cancelled) on = !s.on;                         // 点击:直接切换
      if (on !== s.on) this._commit(on); else s.aim = s.on ? XR : XL;
      this._wake();
    }
    _key(e) {
      if (this.disabled) return;
      const k = e.key;
      if (k === ' ' || k === 'Enter') { e.preventDefault(); this._commit(!this.checked); }
      else if (k === 'ArrowRight' || k === 'End') { e.preventDefault(); this._commit(true); }
      else if (k === 'ArrowLeft' || k === 'Home') { e.preventDefault(); this._commit(false); }
    }

    /* ---------- 物理 ---------- */
    _shape() {
      const s = this._s;
      const st = clamp(Math.abs(s.v) / 1000, 0, 0.26) * (this._rm ? 0.3 : 1);   // 速度拉长
      const sq = s.comp * 0.017;                                                // 撞墙挤压(负值=拉伸)
      const pr = s.press * 0.06;                                                // 按下时鼓起
      const bl = 1 + s.bul;
      const massScale = Math.sqrt(Math.max(0.72, 1 - s.massDetached / (R0 * R0 * 0.65)));
      const pulse = this._mode === 'pulse' ? s.pulse : 0;
      // Pulse scales the droplet uniformly; it must not distort the aspect ratio.
      const pulseScale = 1 + pulse * 0.10;
      const a = R0 * bl * massScale * (1 + st - sq + pr * 0.8) * pulseScale;
      const b = Math.min(R0 * bl * massScale * (1 + pr * 0.2) / Math.pow(Math.max(1 + st - sq, 0.5), 0.9) * pulseScale, 47);
      return { a, b };
    }

    _step(dt) {
      const s = this._s, rm = this._rm;
      s.t += dt;
      const sh = this._shape();
      const lo = WALL_L + sh.a, hi = WALL_R - sh.a;

      let k, c, target;
      if (s.drag) { k = 820; c = 44; target = clamp(s.dragTarget, lo, hi); }
      else { k = 90; c = rm ? 24 : 19; target = s.aim; }

      let compT = 0;
      if (s.drag) {
        const over = s.dragTarget > hi ? s.dragTarget - hi : s.dragTarget < lo ? lo - s.dragTarget : 0;
        compT = clamp(over * 0.14, 0, 6);          // 硬顶着墙拖:水银被挤扁
      }

      s.v += (k * (target - s.x) - c * s.v) * dt;
      s.x += s.v * dt;

      // 撞墙:挤压回弹 + 向外溅出
      if (s.x > hi || s.x < lo) {
        const dir = s.x > hi ? 1 : -1, vin = s.v * dir;
        s.x = dir > 0 ? hi : lo;
        if (vin > 0) {
          s.v = -s.v * 0.2;
          s.compV += clamp(vin * 0.2, 0, 150);
          if (vin > 170 && s.hit <= 0) { this._splash(dir, vin); s.hit = 0.25; }
        }
        if (!s.drag) s.aim = s.on ? XR : XL;
      }
      s.hit -= dt;

      s.compV += (520 * (compT - s.comp) - 15 * s.compV) * dt; s.comp += s.compV * dt;
      // 2D bulk-pressure / Laplace-pressure correction: p=K[(A0/A)^7-1], pL=sigma(1/a+1/b).
      const bodyArea = Math.max(1, Math.PI * sh.a * sh.b);
      const densityRatio = (Math.PI * R0 * R0) / bodyArea;
      const equationOfStatePressure = PHYS.bulkModulus * (Math.pow(densityRatio, 7) - 1);
      const laplacePressure = PHYS.surfaceTension * (1 / sh.a + 1 / sh.b);
      s.compV += clamp((laplacePressure - equationOfStatePressure) * PHYS.pressureScale, -18, 18) * dt;
      s.bulV += (260 * -s.bul - 9 * s.bulV) * dt; s.bulV = clamp(s.bulV, -1.2, 1.2);
      s.bul = clamp(s.bul + s.bulV * dt, -0.08, 0.16);
      s.pulseV += (-s.pulse * 190 - s.pulseV * 20) * dt;
      s.pulse = clamp(s.pulse + s.pulseV * dt, -0.34, 0.34);
      s.press += (s.pressT - s.press) * (1 - Math.exp(-dt * 18));
      const agitation = Math.max(clamp(Math.abs(s.v) / 500, 0, 1), this._mode === 'pulse' ? Math.abs(s.pulse) * 2.2 : 0);
      s.ag += (agitation - s.ag) * (1 - Math.exp(-dt * 8));

      // 拖尾:逐节弹性跟随,速度越快拉得越长
      let px = s.x, py = CY;
      const wig = Math.min(Math.abs(s.v) / 520, 1) * 2.2 + (this._mode === 'pulse' ? Math.abs(s.pulse) * 8 : 0);
      for (let i = 0; i < TAIL; i++) {
        const n = s.tail[i], f = 1 - Math.exp(-dt * TAIL_RATE[i]);
        n.x += (px - n.x) * f;
        n.y += (CY + Math.sin(s.t * 17 - i * 1.35) * wig * (0.5 + i * 0.45) - n.y) * f;
        px = n.x; py = n.y;
      }

      // 路径残留:按走过的距离,从拖尾里"漏"出小水珠
      const sp = Math.abs(s.v);
      if (sp > 130 && !rm) {
        s.emit += sp * dt;
        const gap = lerp(15, 9, clamp(sp / 700, 0, 1));
        while (s.emit > gap) { s.emit -= gap * rnd(0.7, 1.3); this._emitTrail(sp); }
      } else s.emit = Math.min(s.emit, 4);

      this._stepBeads(dt, sh);
    }

    _addBead(x, y, vx, vy, r, fr) {
      const s = this._s, B = s.beads;
      if (B.length >= MAX_BEADS - 4 && (this._mode === 'return' || this._mode === 'pulse')) {
        const o = B.find(b => b.mode === 0);
        if (o) { o.mode = 1; o.rt = 0; }
      }
      if (B.length >= MAX_BEADS) return;
      // A droplet's 2D mass is proportional to area: m = r^2.
      const maxDetached = PHYS.bodyMass * PHYS.maxDetachedFraction;
      const available = Math.max(0, maxDetached - s.massDetached);
      const mass = Math.min(r * r, available);
      if (mass < 0.64) return;
      r = Math.sqrt(mass);
      const bodyMassBefore = Math.max(PHYS.bodyMass - s.massDetached, 1);
      const bodyMassAfter = Math.max(bodyMassBefore - mass, 1);
      // X momentum at separation: M_before V_before = M_after V_after + m_d v_d.
      s.v = (bodyMassBefore * s.v - mass * vx) / bodyMassAfter;
      B.push({ x, y, vx, vy, r, fr, mass, omega:0, angle:0, age:0, hold:Infinity, mode:0, rt:0, separated:false, ph:Math.random()*6.283, k:1, dead:false });
      s.massDetached += mass;
    }
    _emitTrail(sp) {
      const s = this._s, sf = clamp((sp - 130) / 600, 0, 1);
      const nd = s.tail[1 + Math.floor(Math.random() * (TAIL - 1))];
      const r = lerp(2.3, 6.2, clamp(sf * Math.random() * 0.7 + sf * 0.3, 0, 1)) * rnd(0.8, 1.1);
      const spread = 8 * (0.5 + sf * 0.7);
      this._addBead(nd.x + rnd(-3, 3), CY + (Math.random() + Math.random() - 1) * spread, s.v * rnd(0.04, 0.14), 0, r, 10);
    }
    _splash(dir, vin) {
      if (this._rm) return;
      const s = this._s, sf = clamp((Math.abs(vin) - 170) / 520, 0, 1);
      const n = Math.round((this._mode === 'pulse' ? 3 : 7) + sf * (this._mode === 'pulse' ? 3 : 9));
      for (let i = 0; i < n; i++) {
        const ang = this._mode === 'pulse' ? rnd(0, Math.PI * 2) : rnd(-1.15, 1.15), t = Math.random();
        const r = this._mode === 'pulse' ? (t < 0.82 ? rnd(1.4, 2.6) : rnd(2.7, 4.0)) : t < 0.68 ? rnd(1.8, 3.4) : t < 0.93 ? rnd(3.6, 5.6) : rnd(5.8, 7.6);
        const spd = (this._mode === 'pulse' ? lerp(650, 1450, sf) : lerp(130, 640, sf)) * rnd(0.92, 1.08) * Math.pow(3.6 / r, 0.35);
        const dx = this._mode === 'pulse' ? Math.cos(ang) : dir * Math.cos(ang);
        const dy = Math.sin(ang);
        this._addBead(s.x + (this._mode === 'pulse' ? dx : dir) * (28 + rnd(0, 4)), CY + (this._mode === 'pulse' ? dy * 12 : dy * rnd(6, 22)),
          dx * spd, dy * spd, r, 5.2);
      }
      s.bulV += 0.25 * sf;
    }
    _particleBounds() {
      if (!this.hasAttribute(VIEWPORT_SPLASH) || !this._view) return { left: -PAD, top: -PAD, right: W + PAD, bottom: H + PAD };
      const v = this._view;
      return { left: -v.left / v.scale, top: -v.top / v.scale, right: (v.width - v.left) / v.scale, bottom: (v.height - v.top) / v.scale };
    }

    _stepBeads(dt, sh) {
      const s = this._s, B = s.beads, a = sh.a, b = sh.b;
      const bodyMass = () => Math.max(PHYS.bodyMass - s.massDetached, PHYS.bodyMass * (1 - PHYS.maxDetachedFraction));
      const bounds = this._particleBounds();

      // Semi-implicit force integration with explicit work accounting.
      for (const p of B) {
        if (p.dead) continue;
        p.age += dt;
        const m = p.mass || p.r * p.r;
        const dx = s.x - p.x, dy = CY - p.y;
        const centerDistance = Math.hypot(dx, dy) || 1;
        const ellipseRadius = Math.sqrt((dx * dx) / (a * a) + (dy * dy) / (b * b));
        const gap = Math.max(0, (ellipseRadius - 1) * Math.min(a, b));
        const nx = dx / centerDistance, ny = dy / centerDistance;

        let fx = 0, fy = m * PHYS.gravity;
        const speed = Math.hypot(p.vx, p.vy);
        const projectedArea = 2 * p.r;
        const dragScale = 0.5 * PHYS.airDensity * PHYS.dragCoefficient * projectedArea * speed;
        const viscousScale = 6 * Math.PI * PHYS.dynamicViscosity * p.r;
        fx -= dragScale * p.vx; fy -= dragScale * p.vy;
        fx -= viscousScale * p.vx; fy -= viscousScale * p.vy;
        s.ledger.air += Math.max(0, dragScale * speed * speed) * dt;
        s.ledger.viscosity += Math.max(0, viscousScale * speed * speed) * dt;

        // Exponential capillary potential; gravity/drag remain active in every mode.
        if (this._mode !== 'gyro') {
          const lambda = PHYS.capillaryRange + 3 * p.r;
          const capillaryForce = PHYS.surfaceTension * 2 * Math.PI * p.r / lambda * Math.exp(-gap / lambda);
          fx += capillaryForce * nx; fy += capillaryForce * ny;
        } else {
          fx += s.gx * 270 * m; fy += s.gy * 270 * m;
        }

        p.vx += fx / m * dt; p.vy += fy / m * dt;
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.angle = (p.angle || 0) + (p.omega || 0) * dt;
        if (gap > p.r) p.separated = true;

        // Swept travel is bounded by adaptive substeps; resolve wall contact and spin friction.
        const xa=bounds.left+p.r+4, xb=bounds.right-p.r-4, ya=bounds.top+p.r+4, yb=bounds.bottom-p.r-4;
        let wallHit = false;
        const beforeWall = 0.5*m*(p.vx*p.vx+p.vy*p.vy) + 0.25*m*p.r*p.r*(p.omega||0)*(p.omega||0);
        if(p.x<xa){p.x=xa;if(p.vx<0){p.vx=-p.vx*PHYS.restitution;p.vy*=1-PHYS.friction;wallHit=true;}}
        else if(p.x>xb){p.x=xb;if(p.vx>0){p.vx=-p.vx*PHYS.restitution;p.vy*=1-PHYS.friction;wallHit=true;}}
        if(p.y<ya){p.y=ya;if(p.vy<0){p.vy=-p.vy*PHYS.restitution;p.vx*=1-PHYS.friction;wallHit=true;}}
        else if(p.y>yb){p.y=yb;if(p.vy>0){p.vy=-p.vy*PHYS.restitution;p.vx*=1-PHYS.friction;wallHit=true;}}
        if(wallHit){
          p.omega *= 1 - PHYS.rollingFriction;
          const afterWall = 0.5*m*(p.vx*p.vx+p.vy*p.vy) + 0.25*m*p.r*p.r*p.omega*p.omega;
          s.ledger.wall += Math.max(0,beforeWall-afterWall);
        }

        // Absorption transfers linear momentum back to the parent liquid mass.
        const bx=s.x-p.x, by=CY-p.y;
        const bodyGap=(Math.sqrt((bx*bx)/(a*a)+(by*by)/(b*b))-1)*Math.min(a,b);
        if(bodyGap<=p.r*0.55){
          const mb=bodyMass();
          s.v=(mb*s.v+m*p.vx)/(mb+m);
          s.massDetached=Math.max(0,s.massDetached-m);
          s.bulV+=0.028*m;
          s.compV+=clamp((p.vx-s.v)*m/Math.max(mb,1)*0.08,-10,10);
          p.dead=true;
        }
      }

      // Rigid-disc contact: normal impulse plus tangential impulse including spin.
      for(let i=0;i<B.length;i++){
        const p=B[i];if(p.dead)continue;
        for(let j=i+1;j<B.length;j++){
          const q=B[j];if(q.dead)continue;
          const dx=q.x-p.x,dy=q.y-p.y,distance=Math.hypot(dx,dy)||1,overlap=p.r+q.r-distance;
          if(overlap<=0)continue;
          const nx=dx/distance,ny=dy/distance,mp=p.mass||p.r*p.r,mq=q.mass||q.r*q.r;
          const invP=1/mp,invQ=1/mq,invSum=invP+invQ;
          const Ip=Math.max(0.5*mp*p.r*p.r,1e-6), Iq=Math.max(0.5*mq*q.r*q.r,1e-6);
          const before=0.5*mp*(p.vx*p.vx+p.vy*p.vy)+0.5*mq*(q.vx*q.vx+q.vy*q.vy)+0.5*Ip*p.omega*p.omega+0.5*Iq*q.omega*q.omega;
          const vn=(q.vx-p.vx)*nx+(q.vy-p.vy)*ny;
          let normalImpulse=0;
          if(vn<0){
            normalImpulse=-(1+PHYS.restitution)*vn/invSum;
            p.vx-=normalImpulse*nx*invP;p.vy-=normalImpulse*ny*invP;
            q.vx+=normalImpulse*nx*invQ;q.vy+=normalImpulse*ny*invQ;
            const tx=-ny,ty=nx;
            const vt=(q.vx-p.vx)*tx+(q.vy-p.vy)*ty-p.omega*p.r-q.omega*q.r;
            const tangentDenom=invSum+(p.r*p.r)/Ip+(q.r*q.r)/Iq;
            const jt=clamp(-vt/tangentDenom,-PHYS.friction*normalImpulse,PHYS.friction*normalImpulse);
            p.vx-=jt*tx*invP;p.vy-=jt*ty*invP;
            q.vx+=jt*tx*invQ;q.vy+=jt*ty*invQ;
            p.omega-=jt*p.r/Ip;q.omega-=jt*q.r/Iq;
          }
          const correction=Math.max(overlap-0.15,0)*0.72/invSum;
          p.x-=correction*invP*nx;p.y-=correction*invP*ny;
          q.x+=correction*invQ*nx;q.y+=correction*invQ*ny;
          const relativeSpeed=Math.hypot(q.vx-p.vx,q.vy-p.vy);
          if(relativeSpeed<PHYS.mergeSpeed&&overlap>Math.min(p.r,q.r)*0.18){
            // Coalescence conserves mass, linear momentum and angular momentum about the merged center.
            const total=mp+mq;
            const cx=(mp*p.x+mq*q.x)/total,cy=(mp*p.y+mq*q.y)/total;
            const vx=(mp*p.vx+mq*q.vx)/total,vy=(mp*p.vy+mq*q.vy)/total;
            const angularMomentum=Ip*p.omega+Iq*q.omega+
              mp*((p.x-cx)*(p.vy-vy)-(p.y-cy)*(p.vx-vx))+
              mq*((q.x-cx)*(q.vy-vy)-(q.y-cy)*(q.vx-vx));
            p.x=cx;p.y=cy;p.vx=vx;p.vy=vy;
            p.mass=total;p.r=Math.sqrt(total);
            p.omega=angularMomentum/Math.max(0.5*total*p.r*p.r,1e-6);
            p.hold=Infinity;q.dead=true;
          }
          const after=0.5*(p.mass||p.r*p.r)*(p.vx*p.vx+p.vy*p.vy)+
            (q.dead?0:0.5*mq*(q.vx*q.vx+q.vy*q.vy))+
            0.25*(p.mass||p.r*p.r)*p.r*p.r*p.omega*p.omega+
            (q.dead?0:0.25*mq*q.r*q.r*q.omega*q.omega);
          s.ledger.collision += Math.max(0,before-after);
        }
      }
      s.beads=B.filter(p=>!p.dead);
    }

    _stepAdaptive(dt) {
      const s = this._s, beads = s.beads;
      // Include the main slug as well as detached droplets in the travel bound.
      let maxSpeed = Math.abs(s.v), minRadius = Infinity;
      for (const p of beads) {
        if (p.dead) continue;
        maxSpeed = Math.max(maxSpeed, Math.hypot(p.vx,p.vy));
        minRadius = Math.min(minRadius, Math.max(p.r,0.5));
      }
      const travel = maxSpeed * dt;
      const limit = Number.isFinite(minRadius) ? minRadius * PHYS.cfl : 6;
      const steps = clamp(Math.ceil(travel / Math.max(limit,0.5)),1,PHYS.maxSubsteps);
      const h = dt / steps;
      for(let i=0;i<steps;i++) this._step(h);
      // Diagnostics are a read-only snapshot: compute once per 120 Hz tick, not once per substep.
      this._updatePhysicsDiagnostics(this._shape());
    }

    _updatePhysicsDiagnostics(sh = this._shape()) {
      const s=this._s, bodyMass=Math.max(PHYS.bodyMass-s.massDetached,PHYS.bodyMass*(1-PHYS.maxDetachedFraction));
      let translational=0,rotational=0,gravitational=0,capillary=0;
      for(const p of s.beads){
        if(p.dead)continue;
        const m=p.mass||p.r*p.r;
        translational+=0.5*m*(p.vx*p.vx+p.vy*p.vy);
        rotational+=0.25*m*p.r*p.r*(p.omega||0)*(p.omega||0);
        gravitational+=m*PHYS.gravity*(p.y-CY);
        const dx=s.x-p.x,dy=CY-p.y;
        const ellipse=Math.sqrt(dx*dx/(sh.a*sh.a)+dy*dy/(sh.b*sh.b));
        const gap=Math.max(0,(ellipse-1)*Math.min(this._sh.a,this._sh.b));
        const lambda=PHYS.capillaryRange+3*p.r;
        capillary-=PHYS.surfaceTension*2*Math.PI*p.r*Math.exp(-gap/lambda);
      }
      const bodyKinetic=0.5*bodyMass*s.v*s.v;
      const stored=0.5*90*(s.x-s.aim)*(s.x-s.aim)+0.5*520*s.comp*s.comp+0.5*260*s.bul*s.bul+0.5*190*s.pulse*s.pulse;
      const kinetic=bodyKinetic+translational+rotational;
      const potential=gravitational+capillary+stored;
      s.diagnostics={kinetic,potential,mechanical:kinetic+potential,bodyKinetic,translational,rotational,gravitational,capillary,stored,
        dissipated:{air:s.ledger.air,viscosity:s.ledger.viscosity,wall:s.ledger.wall,collision:s.ledger.collision},
        angularMomentum:s.beads.reduce((sum,p)=>sum+(p.mass||p.r*p.r)*0.5*p.r*p.r*(p.omega||0),0),
        beadCount:s.beads.length,substepCeiling:PHYS.maxSubsteps};
    }
    _settled() {
      const s = this._s;
      if (s.drag) return false;
      const rest = s.on ? XR : XL;
      return Math.abs(s.v) < 1.5 && Math.abs(s.x - rest) < 0.2 && Math.abs(s.comp) < 0.04 &&
        Math.abs(s.compV) < 0.4 && Math.abs(s.bul) < 0.002 && Math.abs(s.bulV) < 0.03 &&
        Math.abs(s.press - s.pressT) < 0.01 && Math.abs(s.pulse) < 0.002 && Math.abs(s.pulseV) < 0.03 && s.ag < 0.01 &&
        s.tail.every(n => Math.abs(n.x - s.x) < 0.4 && Math.abs(n.y - CY) < 0.4) &&
        s.beads.every(b => Math.hypot(b.vx, b.vy) < 0.35);
    }

    /* ---------- 循环(静止时自动停止,不耗电) ---------- */
    _wake() {
      if (this._running || !this._ready) return;
      this._running = true; this._warm = 0; this._acc = 0; this._last = performance.now();
      this._raf = requestAnimationFrame(this._frame);
    }
    _frame(now) {
      const dtr = clamp((now - this._last) / 1000, 0, 0.05);
      this._last = now;
      this._acc += dtr;
      let n = 0;
      while (this._acc >= DT && n < 10) { this._stepAdaptive(DT); this._acc -= DT; n++; }
      if (n === 10) this._acc = 0;
      this._render();
      // 自适应画质:帧率持续偏低就降低渲染分辨率
      if (++this._warm > 15) {
        this._ft += (dtr - this._ft) * 0.1;
        if (this._ft > 0.028 && this._q > 0.62) { this._q = Math.max(0.62, this._q - 0.13); this._ft = 0.0167; this._resize(); }
      }
      if (this._settled()) { this._running = false; return; }
      this._raf = requestAnimationFrame(this._frame);
    }

    /* ---------- 渲染 ---------- */
    _makeCanvas() {
      if (this._cv) this._cv.remove();
      const cv = document.createElement('canvas');
      cv.setAttribute('aria-hidden', 'true');
      cv.addEventListener('webglcontextlost', e => { e.preventDefault(); this._lost = true; });
      cv.addEventListener('webglcontextrestored', () => {
        this._lost = false;
        try { this._buildGL(); this._resize(); } catch (_) { /* 忽略 */ }
      });
      this.shadowRoot.appendChild(cv);
      this._cv = cv;
    }
    _initRenderer() {
      if (this._gl || this._ctx2d) return;
      let ok = false;
      try { ok = this._buildGL(); } catch (err) { console.warn('[liquid-toggle-math2] WebGL2 不可用,降级为 2D:', err); }
      if (!ok) {
        this._gl = null;
        this._makeCanvas();                       // 画布一旦创建过 webgl 上下文就不能再取 2d,所以换一块
        this._ctx2d = this._cv.getContext('2d');
        this.classList.add('is-fallback');
      }
    }
    _buildGL() {
      const gl = this._cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
      if (!gl) return false;
      const mk = (type, src) => {
        const sh = gl.createShader(type);
        gl.shaderSource(sh, src); gl.compileShader(sh);
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
        return sh;
      };
      const pr = gl.createProgram();
      gl.attachShader(pr, mk(gl.VERTEX_SHADER, VERT));
      gl.attachShader(pr, mk(gl.FRAGMENT_SHADER, FRAG));
      gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
      gl.useProgram(pr);
      const U = {};
      ['uRes', 'uSize', 'uPad', 'uPx', 'uTrack', 'uBz', 'uHead', 'uN', 'uA', 'uR', 'uBox', 'uOn', 'uAg', 'uT', 'uGlow', 'uRest', 'uMotion']
        .forEach(n => { U[n] = gl.getUniformLocation(pr, n); });
      gl.uniform2f(U.uSize, W + 2 * PAD, H + 2 * PAD);
      gl.uniform2f(U.uPad, PAD, PAD);
      gl.uniform2f(U.uTrack, W, H);
      gl.uniform1f(U.uBz, BZ);
      gl.uniform2f(U.uRest, XL, XR);
      gl.uniform2f(U.uMotion, 0, 0);
      this._gl = gl; this._U = U;
      return true;
    }
    _resize() {
      const cv = this._cv;
      if (!cv || !this.isConnected) return;
      const r = this.getBoundingClientRect();
      if (!r.width) return;
      const dpr = Math.min(window.devicePixelRatio || 1, this.hasAttribute(VIEWPORT_SPLASH) ? 1.25 : 2.5) * this._q;
      if (this.hasAttribute(VIEWPORT_SPLASH)) {
        const scale = r.width / W, width = window.innerWidth, height = window.innerHeight;
        const cw = Math.max(2, Math.round(width * dpr)), ch = Math.max(2, Math.round(height * dpr));
        if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
        this._view = { width, height, left: r.left, top: r.top, scale, dpr };
        if (this._gl) {
          this._gl.uniform2f(this._U.uSize, width / scale, height / scale);
          this._gl.uniform2f(this._U.uPad, r.left / scale, r.top / scale);
        }
      } else {
        const sc = r.width / W * dpr;
        const cw = Math.max(2, Math.round((W + 2 * PAD) * sc)), ch = Math.max(2, Math.round((H + 2 * PAD) * sc));
        if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
        this._view = null;
        if (this._gl) {
          this._gl.uniform2f(this._U.uSize, W + 2 * PAD, H + 2 * PAD);
          this._gl.uniform2f(this._U.uPad, PAD, PAD);
        }
      }
      this._fb.style.setProperty('--u', (this.offsetWidth / W).toFixed(4));
      this._render();
    }
    _scene() {
      const s = this._s, A = this._A, Rr = this._Rr, sh = this._shape();
      let n = 0, x0 = s.x - sh.a, x1 = s.x + sh.a, y0 = CY - sh.b, y1 = CY + sh.b;
      const put = (x, y, tx, ty, r) => {
        if (n >= MAXN) return;
        const i = n * 4;
        A[i] = x; A[i + 1] = y; A[i + 2] = tx; A[i + 3] = ty; Rr[n] = r; n++;
        x0 = Math.min(x0, x - r, x + tx - r); x1 = Math.max(x1, x + r, x + tx + r);
        y0 = Math.min(y0, y - r, y + ty - r); y1 = Math.max(y1, y + r, y + ty + r);
      };
      for (let i = 0; i < TAIL; i++) {
        const nd = s.tail[i];
        const vis = sstep(2.5, 15, Math.abs(s.x - nd.x) + Math.abs(nd.y - CY) * 0.5);   // 贴着主体时缩到 0,不鼓包
        const r = R0 * TR[i] * vis * (1 + s.bul);
        if (r > 0.7) put(nd.x, nd.y, 0, 0, r);
      }
      for (const b of s.beads) {
        const r = b.r * (1 + 0.05 * Math.sin(s.t * 8 + b.ph)) * b.k;
        if (r < 0.35) continue;
        put(b.x, b.y, clamp(-b.vx * 0.011 + Math.cos(b.angle||0)*(b.omega||0)*0.04, -9, 9), clamp(-b.vy * 0.011 + Math.sin(b.angle||0)*(b.omega||0)*0.04, -9, 9), r);   // 快速飞行的水珠被拉成水滴状
      }
      this._n = n; this._sh = sh;
      this._box = [x0 - 30, y0 - 30, x1 + 30, y1 + 30];
    }
    _render() {
      if (!this._cv || this._lost || !this._ready) return;
      const s = this._s;
      this._scene();
      const on = sstep(0.04, 0.96, clamp((s.x - XL) / (XR - XL), 0, 1));
      if (this._gl) this._draw(on); else if (this._ctx2d) this._draw2d(on);
    }
    _draw(on) {
      const gl = this._gl, U = this._U, cv = this._cv, s = this._s, sh = this._sh, g = this._glow, bx = this._box;
      gl.viewport(0, 0, cv.width, cv.height);
      gl.uniform2f(U.uRes, cv.width, cv.height);
      gl.uniform1f(U.uPx, this._view ? 1 / (this._view.scale * this._view.dpr) : (W + 2 * PAD) / cv.width);
      gl.uniform4f(U.uHead, s.x, CY, sh.a, sh.b);
      gl.uniform1i(U.uN, this._n);
      gl.uniform4fv(U.uA, this._A);
      gl.uniform1fv(U.uR, this._Rr);
      gl.uniform4f(U.uBox, bx[0], bx[1], bx[2], bx[3]);
      gl.uniform1f(U.uOn, on);
      gl.uniform1f(U.uAg, s.ag);
      gl.uniform1f(U.uT, s.t % 1000);
      gl.uniform3f(U.uGlow, g[0], g[1], g[2]);
      gl.uniform2f(U.uMotion, clamp(s.v / 900, -1, 1), clamp(s.ag, 0, 1));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    _draw2d(on) {
      const c = this._ctx2d, cv = this._cv, s = this._s, sh = this._sh;
      const k = this._view ? this._view.scale * this._view.dpr : cv.width / (W + 2 * PAD);
      const ox = this._view ? this._view.left / this._view.scale : -PAD;
      const oy = this._view ? this._view.top / this._view.scale : -PAD;
      c.setTransform(k, 0, 0, k, this._view ? this._view.left * this._view.dpr : PAD * k, this._view ? this._view.top * this._view.dpr : PAD * k);
      c.clearRect(this._view ? -ox : -PAD, this._view ? -oy : -PAD, this._view ? this._view.width / this._view.scale : W + 2 * PAD, this._view ? this._view.height / this._view.scale : H + 2 * PAD);
      c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 8 * k; c.shadowOffsetY = 6 * k;
      const blob = (x, y, rx, ry) => {
        c.save();
        c.shadowColor = 'rgba(0,0,0,.22)'; c.shadowBlur = 3*k; c.shadowOffsetX = 1*k; c.shadowOffsetY = 2*k;
        const gr = c.createRadialGradient(x-rx*0.34,y-ry*0.42,Math.max(1,rx*0.025),x+rx*0.04,y+ry*0.05,Math.max(rx,ry)*1.12);
        gr.addColorStop(0,'#f8fafc');
        gr.addColorStop(0.075,'#e7edf4');
        gr.addColorStop(0.19,'#aab5c3');
        gr.addColorStop(0.31,'#303a48');
        gr.addColorStop(0.43,'#dce3eb');
        gr.addColorStop(0.52,'#f4f7fa');
        gr.addColorStop(0.62,'#596575');
        gr.addColorStop(0.77,'#171d27');
        gr.addColorStop(0.91,'#8793a2');
        gr.addColorStop(1,'#242c37');
        c.fillStyle=gr; c.beginPath(); c.ellipse(x,y,rx,ry,0,0,6.2832); c.fill();
        c.shadowColor='transparent'; c.lineWidth=Math.max(0.55,0.8/k);
        c.strokeStyle='rgba(245,249,255,.34)'; c.stroke();
        c.restore();
      };
      for (let i = 0; i < this._n; i++) blob(this._A[i * 4], this._A[i * 4 + 1], this._Rr[i], this._Rr[i]);
      blob(s.x, CY, sh.a, sh.b);
      this._fb.style.setProperty('--on', on.toFixed(3));
    }
  }

  customElements.define('liquid-toggle-math2', LiquidToggle);
})();
