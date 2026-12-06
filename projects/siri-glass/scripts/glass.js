/* Siri Glass · WebGL2 液态玻璃渲染器
 *
 * 三层职责：
 *   1. 壁纸 —— 程序化生成，作为折射背景贴图（2D canvas）
 *   2. 灵动岛 —— 纯黑胶囊 + 摄像头镜片
 *   3. Siri 水滴 —— crystal 材质：穹顶折射 / 光谱色散 / 菲涅尔 / 内部语音波纹
 *
 * 材质规格参考 Apple 公开的 Liquid Glass 三种观感中的 crystal（iOS 27 Siri 水滴）：
 *   无磨砂、无薄纱；整体穹顶折射，边缘出现倒像与彩虹带；底缘强高光。
 */

(function (global) {
  'use strict';

  const VERT = `#version 300 es
void main(){
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

  const FRAG = `#version 300 es
precision highp float;
out vec4 fragColor;

uniform vec2  iRes;      // 玻璃画布尺寸（设备像素）
uniform vec2  uOrigin;   // 玻璃画布在页面中的原点（设备像素，y 向下）
uniform vec2  uPage;     // 页面尺寸（设备像素）
uniform float uTime;
uniform sampler2D uBg;   // 壁纸贴图

uniform vec4  uIsland;   // cx, cy, halfX, halfY（画布局部，y 向上）
uniform float uIslandR;
uniform vec4  uDrop;     // cx, cy, rx, ry（画布局部，y 向上）
uniform float uDropAmt;  // 水滴出现度 0..1
uniform float uNeckR;    // 倾泻时的液柱半径（px）
uniform float uNeckTop;  // 液柱顶端（画布局部 y 向上）
uniform float uWobble;   // 液态晃动强度
uniform float uVoice;    // 麦克风音量 0..1
uniform float uSpeak;    // 朗读中 0..1
uniform float uThickness;// 穹顶厚度（px）
uniform float uBezel;    // 弧面宽度（px）
uniform float uIor;      // 折射率
uniform float uDisp;     // 色散强度
uniform float uActive;   // 整体激活度 0..1
uniform int   uSpecN;    // 光谱采样数（移动端减少）

const float PI = 3.14159265359;

float sdRoundRect(vec2 p, vec2 b, float r){
  vec2 q = abs(p) - b + vec2(r);
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}

float sdCapsule(vec2 p, vec2 a, vec2 b, float r){
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h) - r;
}

float smin(float a, float b, float k){
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

/* 液滴：超椭圆（n≈2.35，接近 iOS 连续曲率）+ 三阶角向晃动 */
float blobSDF(vec2 p, vec4 d, float wob, float t){
  vec2 q = p - d.xy;
  float ang = atan(q.y, q.x);
  float w = 1.0 + wob * 0.11 * (0.55 * sin(3.0 * ang + t * 2.1)
                                 + 0.30 * sin(5.0 * ang - t * 1.6)
                                 + 0.16 * sin(2.0 * ang + t * 2.9));
  vec2 s = q / (d.zw * w);
  s.x *= 1.0 + 0.13 * clamp(-s.y, 0.0, 1.0);   // 上窄下宽：悬垂的水滴
  float n = 2.35;
  float f = pow(pow(abs(s.x), n) + pow(abs(s.y), n), 1.0 / n) - 1.0;
  return f * min(d.z, d.w);
}

/* 落影的便宜近似：避免每个波长都重算完整 SDF */
float shadowApprox(vec2 p){
  vec2 q = p - (uDrop.xy + vec2(12.0, 20.0));
  q.x /= max(uDrop.z, 1.0);
  q.y /= max(uDrop.w, 1.0);
  float d = (length(q) - 1.0) * min(uDrop.z, uDrop.w);
  return (1.0 - smoothstep(-4.0, 52.0, d)) * uDropAmt;
}

float glassSDF(vec2 p){
  /* 包围盒早退：屏幕上大部分像素根本不在液滴附近 */
  float bx = max(uDrop.z, uDrop.w) * 1.3;
  float top = uDrop.y - uDrop.w;
  if(uNeckR > 0.6) top = min(top, uNeckTop - uNeckR);
  if(abs(p.x - uDrop.x) > bx || p.y < top || p.y > uDrop.y + bx) return 1000.0;
  float d = blobSDF(p, uDrop, uWobble, uTime);
  if(uNeckR > 0.6){
    float neck = sdCapsule(p, vec2(uDrop.x, uNeckTop), vec2(uDrop.x, uDrop.y - uDrop.w * 0.55), uNeckR);
    d = smin(d, neck, 14.0);
  }
  return d;
}

/* 穹顶高度剖面：h(x) = (1-(1-x)^4)^(1/4)，x 为自边缘向内的归一化距离 */
float heightAt(vec2 p){
  float d = glassSDF(p);
  float x = clamp(-d / max(uBezel, 1.0), 0.0, 1.0);
  return pow(max(1.0 - pow(1.0 - x, 4.0), 0.0), 0.25);
}

/* CIE 1931 色彩匹配函数（Wyman 等人的高斯近似），用于光谱色散 */
float gauss(float x, float mu, float s1, float s2){
  float t = (x - mu) / (x < mu ? s1 : s2);
  return exp(-0.5 * t * t);
}
vec3 cieWeight(float l){
  float X = 1.056 * gauss(l, 599.8, 37.9, 31.0) + 0.362 * gauss(l, 442.0, 16.0, 26.7) - 0.065 * gauss(l, 501.1, 20.4, 26.2);
  float Y = 0.821 * gauss(l, 568.8, 46.9, 40.5) + 0.286 * gauss(l, 530.9, 16.3, 31.1);
  float Z = 1.217 * gauss(l, 437.0, 11.8, 36.0) + 0.681 * gauss(l, 459.0, 26.0, 13.8);
  return vec3(X, Y, Z);
}
vec3 xyzToRGB(vec3 c){
  return vec3(
    dot(c, vec3( 3.2406, -1.5372, -0.4986)),
    dot(c, vec3(-0.9689,  1.8758,  0.0415)),
    dot(c, vec3( 0.0557, -0.2040,  1.0570))
  );
}

/* 环境光照：天顶冷光 + 左上主光 + 地面回弹（底缘强高光的来源） */
vec3 envColor(vec3 d){
  float t = clamp(-d.y * 0.5 + 0.5, 0.0, 1.0);
  vec3 c = mix(vec3(0.020, 0.026, 0.044), vec3(0.26, 0.32, 0.46), smoothstep(0.30, 1.0, t));
  float key = pow(max(dot(d, normalize(vec3(-0.42, -0.66, 0.62))), 0.0), 22.0);
  c += vec3(1.00, 0.97, 0.92) * key * 1.15;
  float bounce = pow(max(d.y, 0.0), 2.2);
  c += vec3(0.20, 0.23, 0.32) * bounce * 0.85;
  return c;
}

/* Siri 语音波纹：白色支撑线 + 蓝 / 红 / 绿三色叠加 */
vec3 siriWave(vec2 p, float t, float amp){
  float env = cos(p.x * 1.5707963);
  env *= env;
  vec3 col = vec3(0.0);
  for(int i = 0; i < 4; i++){
    float fi = float(i);
    float freq = 1.9 + fi * 0.55;
    float speed = 1.0 + fi * 0.13;
    float a = (0.92 - fi * 0.10) * amp * (0.55 + 0.45 * sin(t * 0.9 + fi * 1.7));
    float y = env * a * sin(PI * freq * p.x * 0.5 + t * speed + fi * 0.9);
    float d = abs(p.y - y);
    float line = 0.032 / (d + 0.026);
    vec3 c;
    if(i == 0)      c = vec3(1.00, 1.00, 1.00) * 0.45;
    else if(i == 1) c = vec3(0.16, 0.52, 1.00);
    else if(i == 2) c = vec3(1.00, 0.32, 0.46);
    else            c = vec3(0.26, 0.96, 0.70);
    col += c * line;
  }
  return col;
}

void main(){
  vec2 c = vec2(gl_FragCoord.x, iRes.y - gl_FragCoord.y);   // 画布局部，y 向下（与 CSS 一致）
  vec2 page = vec2(c.x + uOrigin.x, uOrigin.y + c.y);           // 页面坐标，y 向下
  vec2 uv = page / uPage;

  vec3 bg = texture(uBg, uv).rgb;

  float d = glassSDF(c);
  float shadow = shadowApprox(c);

  vec4 outCol = vec4(0.0);

  if(d < 2.0){
    float e = 1.25;
    float hC = heightAt(c);
    float hX = heightAt(c + vec2(e, 0.0));
    float hY = heightAt(c + vec2(0.0, e));
    vec2 gradH = vec2(hX - hC, hY - hC) / e;
    float mask = 1.0 - smoothstep(-0.7, 0.7, d);

    vec3 I = vec3(0.0, 0.0, -1.0);
    vec3 N = normalize(vec3(-gradH * uThickness, 1.0));

    /* 光谱折射：9 个波长各自按斯涅尔定律折射，再按 CIE 响应合成 */
    vec3 acc = vec3(0.0);
    vec3 bandSum = vec3(0.0);
    vec2 midOff = vec2(0.0);
    for(int i = 0; i < 9; i++){
      if(i >= uSpecN) break;
      float t = float(i) / float(uSpecN - 1);
      float ior = uIor + uDisp * (t - 0.5);
      vec3 R = refract(I, N, 1.0 / ior);
      float dist = (hC * uThickness + 10.0) / max(-R.z, 1e-3);
      vec2 sp = c + R.xy * dist;
      if(i == 4) midOff = R.xy * dist;
      vec2 g = vec2(sp.x + uOrigin.x, uOrigin.y + sp.y);
      vec3 sampleCol = texture(uBg, g / uPage).rgb;
      float sh = shadowApprox(sp);
      sampleCol *= mix(1.0, 0.55, sh * 0.8);
      vec3 band = max(xyzToRGB(cieWeight(400.0 + t * 300.0)), vec3(0.0));
      acc += sampleCol * band;
      bandSum += band;
    }
    vec3 trans = acc / max(bandSum, vec3(0.02));

    /* 菲涅尔反射 */
    float cosT = clamp(dot(N, vec3(0.0, 0.0, 1.0)), 0.0, 1.0);
    float F = 0.04 + 0.96 * pow(1.0 - cosT, 5.0);
    vec3 env = envColor(reflect(I, N));
    vec3 glass = mix(trans, env, clamp(F * 0.95, 0.0, 0.62));

    /* 高光：柔一点，避免出现"划痕" */
    vec3 L = normalize(vec3(-0.42, -0.66, 0.62));
    vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
    glass += vec3(1.0, 0.98, 0.94) * pow(max(dot(N, H), 0.0), 42.0) * 0.42;

    /* 内侧接触暗环：让玻璃看起来"坐"在背景上 */
    glass *= mix(0.74, 1.0, smoothstep(-22.0, 0.0, d));

    /* 内部语音波纹（透过镜面折射采样，像悬在玻璃里） */
    float wAmt = max(uVoice, uSpeak);
    if(wAmt > 0.01){
      vec2 sp = c + midOff;
      vec2 wp = (sp - uDrop.xy) / (uDrop.zw * 0.72);
      wp.y *= 1.55;
      glass += siriWave(wp, uTime, 0.55 + 0.45 * wAmt) * (0.55 + 1.05 * wAmt);
    }

    /* 边缘：内侧一道细亮线，底缘更亮（crystal 的标志） */
    float rim = exp(-abs(d) / 1.7);
    float innerLine = exp(-abs(d + 3.0) / 1.6);
    float ny = (c.y - uDrop.y) / max(uDrop.w, 1.0);
    float bottom = smoothstep(-0.4, 0.95, ny);
    glass += rim * (vec3(0.55, 0.66, 0.88) * 0.16 + vec3(1.0, 0.96, 0.88) * bottom * 0.78);
    glass += innerLine * vec3(0.72, 0.82, 1.0) * (0.10 + 0.42 * bottom);

    /* 语音发光：液滴内部透出的彩色光 */
    float voiceGlow = smoothstep(-8.0, -70.0, d);
    glass += vec3(0.30, 0.55, 1.0) * voiceGlow * uVoice * 0.20;

    outCol = vec4(glass, mask);
  }

  /* 影子单独以 alpha 叠在壁纸上 */
  if(shadow > 0.001 && outCol.a < 0.001){
    outCol = vec4(0.0, 0.0, 0.0, shadow * 0.45);
  } else if(shadow > 0.001){
    outCol.rgb *= mix(1.0, 0.55, shadow * 0.35);
    outCol.a = clamp(outCol.a + shadow * 0.45, 0.0, 1.0);
  }

  /* 灵动岛：纯黑胶囊 + 右侧摄像头镜片 */
  float dIsland = sdRoundRect(c - uIsland.xy, uIsland.zw, uIslandR);
  float islandMask = 1.0 - smoothstep(-0.6, 0.6, dIsland);
  vec3 islandCol = vec3(0.0);
  float lensR = min(uIsland.z, uIsland.w) * 0.30;
  vec2 lensC = uIsland.xy + vec2(uIsland.z - lensR * 1.9, 0.0);
  float dLens = length(c - lensC) - lensR;
  float lensMask = 1.0 - smoothstep(-0.6, 0.6, dLens);
  islandCol = mix(islandCol, vec3(0.035, 0.042, 0.088), lensMask);
  float dLensIn = length(c - lensC) - lensR * 0.42;
  islandCol = mix(islandCol, vec3(0.10, 0.13, 0.34), 1.0 - smoothstep(-0.6, 0.6, dLensIn));
  outCol.rgb = mix(outCol.rgb, islandCol, islandMask);
  outCol.a = max(outCol.a, islandMask);

  fragColor = vec4(outCol.rgb * outCol.a, outCol.a);
}`;

  /* ───────────────────────── 壁纸生成 ───────────────────────── */

  const PALETTES = {
    aurora: {
      base: ['#04091a', '#08122c', '#0d1b40', '#060b1c'],
      blooms: [[0.20, 0.16, 0.60, '#24e6c8', 0.55], [0.74, 0.10, 0.68, '#3b6cff', 0.60], [0.46, 0.74, 0.58, '#8a3cff', 0.50]],
      streak: 'rgba(150, 220, 255, .10)'
    },
    sunset: {
      base: ['#1d0a22', '#4a1436', '#8c2c46', '#c9683c'],
      blooms: [[0.24, 0.74, 0.62, '#ffb347', 0.58], [0.70, 0.26, 0.60, '#ff4d8d', 0.55], [0.48, 0.08, 0.66, '#5b2bd6', 0.62]],
      streak: 'rgba(255, 224, 196, .12)'
    },
    nebula: {
      base: ['#02030a', '#060814', '#0a0d20', '#03040b'],
      blooms: [[0.32, 0.30, 0.58, '#7b5cff', 0.52], [0.72, 0.60, 0.50, '#1fd3ff', 0.44], [0.52, 0.82, 0.44, '#ff5ea8', 0.40]],
      streak: 'rgba(200, 220, 255, .09)'
    }
  };

  function buildWallpaper(w, h, style) {
    const p = PALETTES[style] || PALETTES.aurora;
    const c = document.createElement('canvas');
    c.width = Math.max(2, Math.round(w));
    c.height = Math.max(2, Math.round(h));
    const x = c.getContext('2d');

    const g = x.createLinearGradient(0, 0, w * 0.35, h);
    g.addColorStop(0, p.base[0]);
    g.addColorStop(0.42, p.base[1]);
    g.addColorStop(0.72, p.base[2]);
    g.addColorStop(1, p.base[3]);
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);

    p.blooms.forEach(function (b) {
      const cx = b[0] * w, cy = b[1] * h, r = b[2] * Math.max(w, h);
      const rg = x.createRadialGradient(cx, cy, 0, cx, cy, r);
      rg.addColorStop(0, b[3]);
      rg.addColorStop(0.45, b[3] + '00');
      rg.addColorStop(1, b[3] + '00');
      x.globalCompositeOperation = 'screen';
      x.globalAlpha = b[4];
      x.fillStyle = rg;
      x.fillRect(0, 0, w, h);
    });
    x.globalCompositeOperation = 'source-over';
    x.globalAlpha = 1;

    /* 有机流体形状：给折射提供可读的结构 */
    x.save();
    x.globalCompositeOperation = 'screen';
    for (let i = 0; i < 3; i++) {
      const cx = (0.22 + i * 0.29) * w + Math.sin(i * 2.1) * w * 0.06;
      const cy = (0.30 + i * 0.22) * h;
      const r = Math.min(w, h) * (0.34 + i * 0.05);
      x.beginPath();
      for (let k = 0; k <= 64; k++) {
        const a = (k / 64) * Math.PI * 2;
        const rr = r * (0.72 + 0.22 * Math.sin(a * 3 + i * 1.7) + 0.12 * Math.sin(a * 5 - i));
        const px = cx + Math.cos(a) * rr * 1.25;
        const py = cy + Math.sin(a) * rr * 0.78;
        if (k === 0) x.moveTo(px, py); else x.lineTo(px, py);
      }
      x.closePath();
      const fg = x.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
      fg.addColorStop(0, 'rgba(255,255,255,.055)');
      fg.addColorStop(0.5, 'rgba(140,190,255,.035)');
      fg.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = fg;
      x.fill();
    }
    x.restore();

    /* 细斜纹：让镜面变形一眼可见 */
    x.save();
    x.strokeStyle = p.streak;
    x.lineWidth = Math.max(1, w / 800);
    x.beginPath();
    for (let i = -h; i < w; i += Math.max(26, w / 34)) {
      x.moveTo(i, 0);
      x.lineTo(i + h * 0.42, h);
    }
    x.stroke();
    x.restore();

    /* 同心涟漪 + 横向色带：这两样是折射是否"读得出来"的关键参照物 */
    x.save();
    const rcx = w * 0.5, rcy = h * 0.17;
    const maxR = Math.max(w, h) * 0.92;
    const rg = x.createRadialGradient(rcx, rcy, 0, rcx, rcy, maxR);
    rg.addColorStop(0, 'rgba(206,228,255,.20)');
    rg.addColorStop(0.40, 'rgba(206,228,255,.11)');
    rg.addColorStop(1, 'rgba(206,228,255,0)');
    x.strokeStyle = rg;
    x.lineWidth = Math.max(1, w / 760);
    const gap = Math.max(26, Math.min(w, h) * 0.105);
    for (let r = gap; r < maxR; r += gap) {
      x.beginPath();
      x.ellipse(rcx, rcy, r, r * 0.88, 0, 0, Math.PI * 2);
      x.stroke();
    }
    x.restore();

    x.save();
    x.globalCompositeOperation = 'screen';
    for (let i = 0; i < 5; i++) {
      const by = h * (0.12 + i * 0.115);
      const bg = x.createLinearGradient(0, by - h * 0.035, 0, by + h * 0.035);
      bg.addColorStop(0, 'rgba(255,255,255,0)');
      bg.addColorStop(0.5, 'rgba(255,255,255,' + (0.045 - i * 0.006).toFixed(3) + ')');
      bg.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = bg;
      x.fillRect(0, by - h * 0.035, w, h * 0.07);
    }
    x.restore();

    /* 颗粒 */
    const img = x.getImageData(0, 0, c.width, c.height);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (Math.random() - 0.5) * 9;
      d[i] = Math.max(0, Math.min(255, d[i] + n));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
    }
    x.putImageData(img, 0, 0);

    /* 暗角 */
    const vg = x.createRadialGradient(w * 0.5, h * 0.42, Math.min(w, h) * 0.15, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,.34)');
    x.fillStyle = vg;
    x.fillRect(0, 0, w, h);
    return c;
  }

  /* ───────────────────────── 渲染器 ───────────────────────── */

  function compile(gl, type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(s);
      gl.deleteShader(s);
      throw new Error('着色器编译失败：' + log);
    }
    return s;
  }

  function GlassRenderer(canvas) {
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true });
    if (!gl) throw new Error('WebGL2 不可用');
    this.canvas = canvas;
    this.gl = gl;

    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      throw new Error('渲染程序链接失败：' + gl.getProgramInfoLog(prog));
    }
    this.prog = prog;
    this.loc = {};
    this.vao = gl.createVertexArray();

    this.tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.pageW = 1; this.pageH = 1; this.originX = 0; this.originY = 0;
    this.wallpaper = null;
  }

  GlassRenderer.prototype.u = function (name) {
    if (!(name in this.loc)) this.loc[name] = this.gl.getUniformLocation(this.prog, name);
    return this.loc[name];
  };

  GlassRenderer.prototype.setPage = function (w, h) {
    this.pageW = Math.max(1, w);
    this.pageH = Math.max(1, h);
  };

  GlassRenderer.prototype.setViewport = function (cssLeft, cssTop, cssW, cssH, dpr) {
    const gl = this.gl;
    const w = Math.max(1, Math.round(cssW * dpr));
    const h = Math.max(1, Math.round(cssH * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.canvas.style.width = cssW + 'px';
    this.canvas.style.height = cssH + 'px';
    this.canvas.style.left = cssLeft + 'px';
    this.canvas.style.top = cssTop + 'px';
    this.originX = cssLeft * dpr;
    this.originY = cssTop * dpr;
  };

  GlassRenderer.prototype.setWallpaper = function (source) {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    this.wallpaper = source;
  };

  GlassRenderer.prototype.render = function (s) {
    const gl = this.gl;
    if (!this.wallpaper) return;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(this.prog);
    gl.bindVertexArray(this.vao);

    const u = this.u.bind(this);
    gl.uniform2f(u('iRes'), this.canvas.width, this.canvas.height);
    gl.uniform2f(u('uOrigin'), this.originX, this.originY);
    gl.uniform2f(u('uPage'), this.pageW, this.pageH);
    gl.uniform1f(u('uTime'), s.time);
    gl.uniform1i(u('uBg'), 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);

    gl.uniform4f(u('uIsland'), s.island[0], s.island[1], s.island[2], s.island[3]);
    gl.uniform1f(u('uIslandR'), s.islandR);
    gl.uniform4f(u('uDrop'), s.drop[0], s.drop[1], s.drop[2], s.drop[3]);
    gl.uniform1f(u('uDropAmt'), s.dropAmt);
    gl.uniform1f(u('uNeckR'), s.neckR);
    gl.uniform1f(u('uNeckTop'), s.neckTop);
    gl.uniform1f(u('uWobble'), s.wobble);
    gl.uniform1f(u('uVoice'), s.voice);
    gl.uniform1f(u('uSpeak'), s.speak);
    gl.uniform1f(u('uThickness'), s.thickness);
    gl.uniform1f(u('uBezel'), s.bezel);
    gl.uniform1f(u('uIor'), s.ior);
    gl.uniform1f(u('uDisp'), s.disp);
    gl.uniform1f(u('uActive'), s.active);
    gl.uniform1i(u('uSpecN'), s.specN || 9);

    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
  };

  global.SiriGlassRenderer = { GlassRenderer: GlassRenderer, buildWallpaper: buildWallpaper, WALLPAPERS: Object.keys(PALETTES) };
})(window);
