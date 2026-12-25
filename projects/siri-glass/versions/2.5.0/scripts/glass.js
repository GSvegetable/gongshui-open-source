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
uniform float uActivity;
uniform float uWaveAmp;
uniform float uWaveScale;
uniform float uZoom;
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

const float PI = 3.14159265359;

/* 胶囊（灵动岛） */
float sdPill(vec2 p, vec2 b, float r){
  vec2 q = abs(p) - b + vec2(r);
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}

/* 连续曲率的超椭圆（squircle），n=2.4 逼近 iOS 的圆角 */
float sdSquircle(vec2 p, vec2 b){
  vec2 n = abs(p / max(b, vec2(0.001)));
  float f = pow(pow(n.x, 2.4) + pow(n.y, 2.4), 1.0 / 2.4) - 1.0;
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


vec3 spectral4(int s){ float x=float(s);
  return clamp(vec3(abs(x-3.0)-1.0, 2.0-abs(x-2.0), 2.0-abs(x-4.0)), 0.0, 1.0); }
vec3 waveCol(vec2 p, float t, float spread){
  float low =clamp(0.45+0.45*sin(t*0.8)*sin(t*0.37+1.0),0.0,1.0);
  float mid =clamp(0.40+0.40*sin(t*1.7+2.0)*sin(t*0.53),0.0,1.0);
  float high=clamp(0.30+0.30*sin(t*2.9+4.0)*sin(t*0.71+2.0),0.0,1.0);
  float drift=mod(t,20.0*PI)*2.4;
  float env=cos(PI*0.5*min(abs(0.9*p.x),1.0)); env*=env;
  float A1=0.30+0.01*low*6.0;
  float A2=A1+mid*0.05+high*0.06;
  float AB=2.6+mid*0.8+high*0.5;
  float th=0.03*spread, inten=0.01*(2.0+low*1.5), soft=0.01*max(0.0,2.5+mid*0.4)*spread;
  float yMain=A1*env*sin(p.x*1.1+drift);
  float bandAmt=1e-4*26000.0*inten;
  vec3 num=vec3(0.0),den=vec3(0.0);
  for(int s=0;s<4;s++){ vec3 hue=spectral4(s); den+=hue;
    float ab=mix(-AB,AB,float(s)/3.0);
    float yL=A2*env*sin(p.x+drift+ab);
    float d=abs(p.y-yL);
    float line=inten/(sqrt(d*d+soft*soft)+th);
    float lo=min(yMain,yL),hi=max(yMain,yL);
    float dB=max(0.0,max(p.y-hi,lo-p.y));
    float band=bandAmt/(dB+0.08);
    num+=hue*(line+band); }
  vec3 col=num/den;
  float dM=abs(p.y-yMain);
  col+=0.5*inten/(sqrt(dM*dM+soft*soft)+th);
  col=pow(max(col,0.0),vec3(1.5));
  return col*exp(-pow(p.x*1.2,2.0));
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
      float dist = (hC * uThickness + 10.0) / max(-R.z, 1e-3);
      vec2 sp = c + R.xy * dist;
      if(i == (uSpecN / 2)) midOff = R.xy * dist;
      vec2 g = vec2(sp.x + uOrigin.x, uOrigin.y + sp.y);
      vec3 sampleCol = texture(uBg, g / uPage).rgb;
      vec3 band = max(xyzToRGB(cieWeight(400.0 + t * 300.0)), vec3(0.0));
      acc += sampleCol * band;
      bandSum += band;
    }
    vec3 trans = acc / max(bandSum, vec3(0.02));

    /* 菲涅尔 + 环境反射 */
    float cosT = clamp(dot(N, vec3(0.0, 0.0, 1.0)), 0.0, 1.0);
    float F = 0.04 + 0.96 * pow(1.0 - cosT, 5.0);
    vec3 env = envColor(reflect(I, N));
    vec3 glass = mix(trans, env, clamp(F * 0.75, 0.0, 0.42));

    vec3 L = normalize(vec3(-0.42, -0.66, 0.62));
    vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
    glass += vec3(1.0, 0.99, 0.96) * pow(max(dot(N, H), 0.0), 46.0) * 0.40;

    /* 黑顶投在玻璃上的软阴影 */
    float under = smoothstep(0.0, uSoft * 3.2, c.y - uSplitY);
    glass *= mix(0.46, 1.0, under);

    /* 边缘：内侧细亮线，底缘更亮 */
    float rim = exp(-abs(d) / 1.7);
    float innerLine = exp(-abs(d + 3.0) / 1.6);
    float ny = (c.y - uBubble.y) / max(uBubble.w, 1.0);
    float bottom = smoothstep(-0.5, 0.95, ny);
    glass += rim * (vec3(0.72, 0.76, 0.86) * 0.10 + vec3(1.0, 0.98, 0.94) * bottom * 0.34);
    glass += innerLine * vec3(0.90, 0.92, 0.98) * (0.10 + 0.30 * bottom);
    /* 浅色背景上把最外一圈压暗，玻璃才有体积 */
    glass *= mix(1.0, 0.88, smoothstep(-7.0, 0.0, d));

    /* glsl-playground/liquid-glass.html · Siri Wave */
    vec3 wave = vec3(0.0);
    vec3 wglow = vec3(0.0);
    /* 音量越大光越涨；思考时整束收拢 */
    float vAmp = uWaveAmp * (0.40 + 0.45 * uVoice);
    if(vAmp > 0.001){
      vec2 cw = (c - uBubble.xy + vec2(midOff.x, -midOff.y) * 0.5) / max(uZoom, 0.1);
      /* 波纹居中在玻璃区域（黑顶下缘与水滴底缘之间），而不是贴着黑顶 */
      float glassMid = (uSplitY + (uBubble.y + uBubble.w)) * 0.5;
      float black1 = -(glassMid - uBubble.y) / max(uBubble.w, 1.0);
      float tight = mix(1.0, 0.74, uActivity);
      vec2 wp = vec2(cw.x / max(uBubble.z, 1.0), -cw.y / max(uBubble.w, 1.0) - black1) / max(uWaveScale * tight, 0.1);
      wglow = waveCol(wp, uTime, 7.0) * vec3(0.80, 0.95, 1.25);
      float below = smoothstep(0.7, -0.5, wp.y);
      wave = (waveCol(wp, uTime, 1.5) + wglow * (0.14 + 0.32 * below)) * vAmp;
    }

    /* 黑顶：气泡上半部分保持纯黑，下边界是一条微微下凹的软曲线 */
    float nx = (c.x - uBubble.x) / max(uBubble.z, 1.0);
    float curve = -uCurve * (1.0 - nx * nx);
    float black = 1.0 - smoothstep(-uSoft, uSoft, c.y - (uSplitY + curve));
    vec3 col = mix(glass, vec3(0.0), black);
    col += wave * (1.0 - black * 0.7905);
    col += wglow * vAmp * (rim * 0.22 + innerLine * 0.35) * (1.0 - black * 0.7905);

    outCol = vec4(col, mask);
  }

  /* 阴影单独以 alpha 叠在壁纸上 */
  if(sh > 0.001){
    if(outCol.a < 0.001) outCol = vec4(0.0, 0.0, 0.0, sh * 0.30);
    else{
      outCol.rgb *= mix(1.0, 0.62, sh * 0.55);
      outCol.a = clamp(outCol.a + sh * 0.30, 0.0, 1.0);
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

    /* 浅色底：玻璃要折射得出东西，壁纸就不能是一张白纸 */
    const g = x.createLinearGradient(0, 0, w * 0.2, h);
    g.addColorStop(0, '#f2eff1');
    g.addColorStop(0.5, '#e6e7ee');
    g.addColorStop(1, '#d6dae6');
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);

    /* 几团柔和的色斑，位置固定，气泡正好压在中间那几团上 */
    const blobs = [
      { x: 0.50, y: 0.13, r: 0.46, color: 'rgba(255, 168, 190, .50)' },
      { x: 0.16, y: 0.24, r: 0.52, color: 'rgba(255, 198, 168, .52)' },
      { x: 0.86, y: 0.20, r: 0.50, color: 'rgba(168, 204, 255, .52)' },
      { x: 0.74, y: 0.80, r: 0.60, color: 'rgba(198, 172, 255, .44)' },
      { x: 0.20, y: 0.84, r: 0.56, color: 'rgba(158, 232, 208, .42)' },
      { x: 0.50, y: 0.52, r: 0.40, color: 'rgba(255, 238, 198, .40)' }
    ];
    blobs.forEach(function (b) {
      const cx = b.x * w, cy = b.y * h, r = b.r * Math.max(w, h);
      const rg = x.createRadialGradient(cx, cy, 0, cx, cy, r);
      rg.addColorStop(0, b.color);
      rg.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = rg;
      x.fillRect(0, 0, w, h);
    });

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
    const style = this.canvas.style;
    const width = cssW + 'px', height = cssH + 'px';
    const left = cssLeft + 'px', top = cssTop + 'px';
    if (style.width !== width) style.width = width;
    if (style.height !== height) style.height = height;
    if (style.left !== left) style.left = left;
    if (style.top !== top) style.top = top;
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
    gl.uniform1f(u('uActivity'), s.activity || 0);
    gl.uniform1f(u('uWaveAmp'), s.waveAmp || 0);
    gl.uniform1f(u('uWaveScale'), s.waveScale || 0.85);
    gl.uniform1f(u('uZoom'), s.zoom || 1.0);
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

    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
  };

  global.SiriGlassRenderer = { GlassRenderer: GlassRenderer, buildWallpaper: buildWallpaper };
})(window);
