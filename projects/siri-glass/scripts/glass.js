/* Siri Glass · WebGL2 液态玻璃渲染器（灵动岛 → Siri 气泡）
 *
 * 只做一件事：把顶部的灵动岛撑成 iOS 27 那种黑顶 + 液态玻璃 + Siri 波纹的大气泡。
 *
 * 材质取 Apple Liquid Glass 里的 crystal 档（iOS 27 Siri 水滴那一档）：
 * 无磨砂、无薄纱，整体穹顶折射，边缘出现倒像与彩虹带，底缘一道强高光。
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

uniform vec2  iRes;      // 画布尺寸（设备像素）
uniform vec2  uOrigin;   // 画布在页面中的原点（设备像素，y 向下）
uniform vec2  uPage;     // 页面尺寸（设备像素）
uniform float uTime;
uniform sampler2D uBg;   // 壁纸贴图

uniform vec4  uBubble;   // cx, cy, halfX, halfY（画布局部，y 向下）
uniform vec4  uPill;     // 胶囊：cx, cy, halfX, halfY
uniform vec4  uSq;       // 超椭圆：cx, cy, halfX, halfY
uniform float uProg;     // 形变进度 0..1
uniform float uSplitY;   // 黑顶与玻璃的分界（局部 y）
uniform float uSoft;     // 分界过渡宽度
uniform float uVoice;    // 音量 0..1
uniform float uSpeak;    // 朗读中 0..1
uniform float uThickness;// 穹顶厚度（px）
uniform float uBezel;    // 弧面宽度（px）
uniform float uIor;
uniform float uDisp;
uniform int   uSpecN;
uniform float uGate;    // 展开度：波纹只在气泡打开时出现
uniform float uCurve;   // 黑顶下边界的下凹量
uniform float uIntro;    // 波纹入场进度 0..1
uniform float uLensing;   // 折射强度倍率：材质化过程靠调制弯曲，而不是淡入淡出
uniform float uExposure;  // 通透 ↔ 着色（iOS 27 的官方滑块）
uniform vec4  uTouch;     // 触点：x, y, 半径, 强度（从内部点亮）
uniform float uLight;     // 主光方位角：高光沿轮廓游走
uniform float uSquircle;  // 超椭圆指数
uniform float uWaveThick; // 波纹粗细倍率
uniform float uWaveAmp;   // 波纹幅度倍率
uniform float uShadow;    // 阴影强度
uniform float uDim;       // HIG：清透材质压在很亮的背景上时加一层压暗

const float PI = 3.14159265359;

/* 胶囊（灵动岛） */
float sdPill(vec2 p, vec2 b, float r){
  vec2 q = abs(p) - b + vec2(r);
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}

/* 连续曲率的超椭圆（squircle），n=2.4 逼近 iOS 的圆角 */
float sdSquircle(vec2 p, vec2 b){
  vec2 n = abs(p / max(b, vec2(0.001)));
  float e = max(uSquircle, 1.2);
  float f = pow(pow(n.x, e) + pow(n.y, e), 1.0 / e) - 1.0;
  return f * min(b.x, b.y);
}

/* 胶囊 ⇄ 超椭圆：两个距离场按形变进度线性插值 */
float shapeSDF(vec2 p){
  float d1 = sdPill(p - uPill.xy, uPill.zw, uPill.w);
  float d2 = sdSquircle(p - uSq.xy, uSq.zw);
  return mix(d1, d2, uProg);
}

/* 穹顶高度剖面：h(x) = (1-(1-x)^4)^(1/4) */
float heightAt(vec2 p, float bezel){
  float sd = shapeSDF(p);
  float x = clamp(-sd / max(bezel, 1.0), 0.0, 1.0);
  return pow(max(1.0 - pow(1.0 - x, 4.0), 0.0), 0.25);
}

/* CIE 1931 色彩匹配函数的高斯近似（Wyman 等，2013），用于光谱色散 */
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

/* 环境：左上主光 + 天顶冷光 + 地面回弹 */
vec3 envColor(vec3 d){
  float t = clamp(-d.y * 0.5 + 0.5, 0.0, 1.0);
  vec3 c = mix(vec3(0.24, 0.26, 0.32), vec3(0.74, 0.78, 0.86), smoothstep(0.30, 1.0, t));
  float key = pow(max(dot(d, normalize(vec3(-0.42, -0.66, 0.62))), 0.0), 22.0);
  c += vec3(1.00, 0.98, 0.94) * key * 0.85;
  float bounce = pow(max(d.y, 0.0), 2.2);
  c += vec3(0.30, 0.31, 0.34) * bounce * 0.55;
  return c;
}

/* 体积感纺锤波纹（经典 Siri 波形的透镜结构）
 * · 包络 pow(sin(nx*PI), 3.4) 让两端收尖
 * · 上下两条镜像曲线之间填一段白色透镜，两端自然合拢成尖角
 * · 彩边只挂在透镜的两条边上：上缘 绿→蓝，下缘 红→品红（横向走光谱）
 * · 四层只贡献亮度与粗细的错峰入场，波形共用一条
 */
vec3 siriSpindle(vec2 wp, float t, float intro, float gate){
  const float SPINDLE_W = 2.30;
  const float PIN_TAPER = 3.4;
  const float Y_SCALE = 0.185;
  const float X_SCALE = 1.60;
  const float EDGE_FADE = 0.22;

  float nx = wp.x / SPINDLE_W + 0.5;
  if(nx <= 0.0 || nx >= 1.0) return vec3(0.0);

  float env = pow(max(sin(nx * PI), 0.0), PIN_TAPER);
  float fade = smoothstep(0.0, EDGE_FADE, nx) * smoothstep(1.0, 1.0 - EDGE_FADE, nx);

  /* 逐层错峰入场 */
  float level = 0.0;
  float thick = 0.0;
  for(int i = 0; i < 4; i++){
    float fi = float(i);
    float prog = clamp((intro - fi * 0.14) / 0.58, 0.0, 1.0);
    prog = prog * prog * (3.0 - 2.0 * prog);
    level += prog;
    thick = max(thick, 0.062 * env * (1.0 - 0.05 * fi) * uWaveThick);
  }
  if(level <= 0.001) return vec3(0.0);

  float grow = clamp(level / 4.0, 0.0, 1.0);
  float harmonic = 1.0 + 0.12 * sin(t * 1.5);
  float amp = Y_SCALE * env * uWaveAmp * harmonic * (0.45 + 0.55 * grow);
  float s = sin(wp.x * X_SCALE + t);
  float halfSpan = amp * (0.42 + 0.58 * abs(s));
  /* 整条波纹略微右倾，和真机上的倾角一致 */
  float centerY = -0.075 * (nx - 0.5) * 2.0;
  /* 注意：wp.y 向下增长，upY 才是屏幕上的上缘 */
  float upY = centerY - halfSpan;
  float dnY = centerY + halfSpan;

  /* 白色透镜：上下两条曲线之间 */
  float lensSoft = 0.032 * env * uWaveThick + 0.004;
  float lens = 1.0 - smoothstep(halfSpan - lensSoft, halfSpan + lensSoft, abs(wp.y - centerY));

  /* 上下彩边：细线，正好压在透镜的两条边界上 */
  float edgeThick = 0.028 * env * uWaveThick;
  float du = abs(wp.y - upY);
  float dd = abs(wp.y - dnY);
  float upperW = pow(clamp(edgeThick / (du + edgeThick * 0.30), 0.0, 1.0), 1.35);
  float lowerW = pow(clamp(edgeThick / (dd + edgeThick * 0.30), 0.0, 1.0), 1.35);

  float sweep = smoothstep(0.12, 0.88, nx);
  vec3 upC = mix(vec3(0.18, 0.92, 0.45), vec3(0.20, 0.45, 1.00), sweep);
  vec3 dnC = mix(vec3(1.00, 0.16, 0.26), vec3(0.78, 0.22, 1.00), sweep);

  vec3 col = vec3(1.00, 0.985, 0.97) * lens * 1.20 * fade;
  col += upC * upperW * 0.85 * fade;
  col += dnC * lowerW * 0.85 * fade;
  return col * gate * (0.30 + 0.70 * grow);
}

void main(){
  vec2 c = vec2(gl_FragCoord.x, iRes.y - gl_FragCoord.y);   // 画布局部，y 向下
  vec2 page = vec2(c.x + uOrigin.x, uOrigin.y + c.y);
  vec2 uv = page / uPage;

  vec3 bg = texture(uBg, uv).rgb;

  float d = shapeSDF(c);

  /* 气泡落在壁纸上的软阴影 */
  vec2 sq = (c - (uBubble.xy + vec2(10.0, 16.0))) / uBubble.zw;
  float sh = 1.0 - smoothstep(-0.12, 1.25, length(sq));

  vec4 outCol = vec4(0.0);

  if(d < 2.0){
    float mask = 1.0 - smoothstep(-0.7, 0.7, d);

    float e = 1.25;
    float hC = heightAt(c, uBezel);
    float hX = heightAt(c + vec2(e, 0.0), uBezel);
    float hY = heightAt(c + vec2(0.0, e), uBezel);
    vec2 gradH = vec2(hX - hC, hY - hC) / e;

    vec3 I = vec3(0.0, 0.0, -1.0);
    vec3 N = normalize(vec3(-gradH * uThickness, 1.0));

    /* 逐波长折射 → 边缘的彩虹带 */
    vec3 acc = vec3(0.0);
    vec3 bandSum = vec3(0.0);
    vec2 midOff = vec2(0.0);
    for(int i = 0; i < 9; i++){
      if(i >= uSpecN) break;
      float t = float(i) / float(uSpecN - 1);
      float ior = uIor + uDisp * (t - 0.5);
      vec3 R = refract(I, N, 1.0 / ior);
      float dist = (hC * uThickness + 10.0) * uLensing / max(-R.z, 1e-3);
      vec2 sp = c + R.xy * dist;
      if(i == (uSpecN / 2)) midOff = R.xy * dist;
      vec2 g = vec2(sp.x + uOrigin.x, uOrigin.y + sp.y);
      vec3 sampleCol = texture(uBg, g / uPage).rgb;
      vec3 band = max(xyzToRGB(cieWeight(400.0 + t * 300.0)), vec3(0.0));
      acc += sampleCol * band;
      bandSum += band;
    }
    vec3 trans = acc / max(bandSum, vec3(0.02));
    /* HIG Materials：clear 材质叠在很亮的背景上时，建议压暗 35% 才读得出边缘 */
    trans *= (1.0 - clamp(uDim, 0.0, 0.8));

    /* 菲涅尔 + 环境反射 */
    float cosT = clamp(dot(N, vec3(0.0, 0.0, 1.0)), 0.0, 1.0);
    float F = 0.04 + 0.96 * pow(1.0 - cosT, 5.0);
    vec3 env = envColor(reflect(I, N));
    vec3 glass = mix(trans, env, clamp(F * 0.75, 0.0, 0.42));
    /* iOS 27 的官方滑块：从极致通透到完全着色 */
    glass = mix(glass * 0.88 + vec3(0.030, 0.034, 0.046), glass, clamp(uExposure, 0.0, 1.0));

    /* 主光在环境中移动，光沿着材质轮廓跑一圈 */
    vec3 L = normalize(vec3(sin(uLight) * 0.62, -0.60, cos(uLight) * 0.62));
    vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
    glass += vec3(1.0, 0.99, 0.96) * pow(max(dot(N, H), 0.0), 46.0) * 0.40;

    /* 触摸反馈：光从指尖处向内部蔓延 */
    if(uTouch.w > 0.001){
      float td = length(c - uTouch.xy);
      float g = exp(-pow(td / max(uTouch.z, 1.0), 2.0)) * uTouch.w;
      glass += vec3(0.52, 0.70, 1.0) * g * 0.42;
    }

    /* 黑顶投在玻璃上的软阴影 */
    float under = smoothstep(0.0, uSoft * 3.2, c.y - uSplitY);
    glass *= mix(0.46, 1.0, under);

    /* 边缘：内侧细亮线，底缘更亮；尺寸越大散射越柔，亮线随之变宽 */
    float rimW = clamp(1.5 + uBezel * 0.0022, 1.5, 2.4);
    float rim = exp(-abs(d) / rimW);
    float innerLine = exp(-abs(d + 3.0) / (rimW * 0.92));
    float ny = (c.y - uBubble.y) / max(uBubble.w, 1.0);
    float bottom = smoothstep(-0.5, 0.95, ny);
    glass += rim * (vec3(0.72, 0.76, 0.86) * 0.10 + vec3(1.0, 0.98, 0.94) * bottom * 0.34);
    glass += innerLine * vec3(0.90, 0.92, 0.98) * (0.10 + 0.30 * bottom);

    /* 语音波纹：三条相位错开的曲线，红、绿、蓝自然分开成彩边 */
    vec3 wave = vec3(0.0);
    if(uIntro > 0.001){
      vec2 wp = (c + midOff - uBubble.xy) / uBubble.z;   // 以半宽归一
      wp.y -= 0.05;                                   // 落在玻璃区中部
      wave = siriSpindle(wp, uTime, uIntro, uGate);
    }

    /* 黑顶：气泡上半部分保持纯黑，下边界是一条微微下凹的软曲线 */
    float nx = (c.x - uBubble.x) / max(uBubble.z, 1.0);
    float curve = -uCurve * (1.0 - nx * nx);
    float black = 1.0 - smoothstep(-uSoft * 1.05, uSoft * 1.7, c.y - (uSplitY + curve));
    vec3 col = mix(glass, vec3(0.0), black);
    col += wave * (1.0 - black * 0.86) * uGate * 0.62;

    outCol = vec4(col, mask);
  }

  /* 阴影单独以 alpha 叠在壁纸上 */
  if(sh > 0.001){
    if(outCol.a < 0.001) outCol = vec4(0.0, 0.0, 0.0, sh * 0.30 * uShadow);
    else{
      outCol.rgb *= mix(1.0, 0.62, sh * 0.55 * uShadow);
      outCol.a = clamp(outCol.a + sh * 0.30 * uShadow, 0.0, 1.0);
    }
  }

  fragColor = vec4(outCol.rgb * outCol.a, outCol.a);
}`;

  /* ───────────────────────── 壁纸 ───────────────────────── */

  function buildWallpaper(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(2, Math.round(w));
    c.height = Math.max(2, Math.round(h));
    const x = c.getContext('2d');

    /* 冷灰底，近似真机截图里的壁纸 */
    const g = x.createLinearGradient(0, 0, w * 0.2, h);
    g.addColorStop(0, '#e9e9ec');
    g.addColorStop(0.45, '#dcdce0');
    g.addColorStop(1, '#c9cad0');
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);

    /* 横向柔光带：给折射一个可读的参照 */
    const band = x.createLinearGradient(0, h * 0.30, 0, h * 0.62);
    band.addColorStop(0, 'rgba(255,255,255,0)');
    band.addColorStop(0.5, 'rgba(255,255,255,.55)');
    band.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = band;
    x.fillRect(0, h * 0.30, w, h * 0.32);

    /* 斜向冷色渐层 */
    const diag = x.createLinearGradient(w, 0, 0, h);
    diag.addColorStop(0, 'rgba(150,170,210,.16)');
    diag.addColorStop(0.6, 'rgba(255,255,255,0)');
    diag.addColorStop(1, 'rgba(120,140,180,.12)');
    x.fillStyle = diag;
    x.fillRect(0, 0, w, h);

    /* 颗粒 */
    const img = x.getImageData(0, 0, c.width, c.height);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (Math.random() - 0.5) * 6;
      d[i] = Math.max(0, Math.min(255, d[i] + n));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
    }
    x.putImageData(img, 0, 0);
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

    gl.uniform4f(u('uBubble'), s.bubble[0], s.bubble[1], s.bubble[2], s.bubble[3]);
    gl.uniform1f(u('uSplitY'), s.splitY);
    gl.uniform1f(u('uSoft'), s.soft);
    gl.uniform1f(u('uVoice'), s.voice);
    gl.uniform1f(u('uSpeak'), s.speak);
    gl.uniform1f(u('uThickness'), s.thickness);
    gl.uniform1f(u('uBezel'), s.bezel);
    gl.uniform1f(u('uIor'), s.ior);
    gl.uniform1f(u('uDisp'), s.disp);
    gl.uniform1i(u('uSpecN'), s.specN || 9);
    gl.uniform1f(u('uGate'), s.gate);
    gl.uniform1f(u('uCurve'), s.curve);
    gl.uniform1f(u('uIntro'), s.intro);
    gl.uniform4f(u('uPill'), s.pill[0], s.pill[1], s.pill[2], s.pill[3]);
    gl.uniform4f(u('uSq'), s.sq[0], s.sq[1], s.sq[2], s.sq[3]);
    gl.uniform1f(u('uProg'), s.prog);
    gl.uniform1f(u('uLensing'), s.lensing);
    gl.uniform1f(u('uExposure'), s.exposure);
    gl.uniform4f(u('uTouch'), s.touch[0], s.touch[1], s.touch[2], s.touch[3]);
    gl.uniform1f(u('uLight'), s.light);
    gl.uniform1f(u('uSquircle'), s.squircle);
    gl.uniform1f(u('uWaveThick'), s.waveThick);
    gl.uniform1f(u('uWaveAmp'), s.waveAmp);
    gl.uniform1f(u('uShadow'), s.shadow);
    gl.uniform1f(u('uDim'), s.dim);

    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
  };

  global.SiriGlassRenderer = { GlassRenderer: GlassRenderer, buildWallpaper: buildWallpaper };
})(window);
