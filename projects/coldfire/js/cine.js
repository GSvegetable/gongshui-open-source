/* 冷焰 · cine.js — 写实层：象牙白花瓣、金色花药、焦黄边、上窜的冷焰与辉光、虚化背景。须在 engine.js 之后、main.js 之前引入。 */
(function (CF) {
  'use strict';
  var S = CF.Shaders;
  function patch(src, list) {
    list.forEach(function (r) {
      if (src.indexOf(r[0]) < 0) console.warn('cine: 未匹配', r[0]);
      src = src.replace(r[0], r[1]);
    });
    return src;
  }
  var petalFS = S.petalFS;
  S.petalFS = function (d) {
    return patch(petalFS(d), [
      ['vec3(0.86,0.915,0.975)', 'vec3(0.95,0.93,0.89)'],
      ['vec3(0.66,0.78,0.93)', 'vec3(0.87,0.86,0.85)'],
      ['vec3(0.30,0.42,0.60)', 'vec3(0.55,0.62,0.36)'],
      ['base *= uTint;', 'base *= uTint.r < 0.5 ? vec3(0.22,0.34,0.15) : uTint;'],
      ['vec3(1.0,1.0,1.02) * pow(d1,1.6) * 1.00', 'vec3(1.02,0.98,0.92) * pow(d1,2.4) * 0.92'],
      ['vec3(0.42,0.60,0.98) * (t2', 'vec3(0.70,0.72,0.74) * (t2'],
      ['vec3(0.46,0.67,1.0) * fres * 0.22', 'vec3(0.52,0.64,0.88) * fres * 0.15'],
      ['col*vec3(0.48,0.64,1.02) + vec3(0.006,0.011,0.026), pre*0.60', 'col*vec3(0.60,0.42,0.25), pre*0.90']
    ]);
  };
  S.solidVS = patch(S.solidVS, [['vCol = aCol;',
    'vec3 c = aCol; if (c.r < 0.06 && c.b > 2.2*c.r) c = vec3(0.96,0.66,0.12); else if (c.r > 0.5 && c.b > 0.75) c *= vec3(1.16,1.08,0.86); else c *= vec3(1.45,1.35,0.55); vCol = c;']]);

  S.bgFS = [
    'precision highp float;',
    'varying vec2 vV; uniform float uAspect;',
    'void main(){',
    '  vec2 p = (vV - 0.5) * vec2(uAspect, 1.0);',
    '  vec3 col = mix(vec3(0.030,0.044,0.050), vec3(0.003,0.004,0.008), smoothstep(0.0, 0.75, length(p - vec2(-0.15,0.15))));',
    '  for (int i = 0; i < 14; i++) {',
    '    float f = float(i);',
    '    vec2 c = (vec2(fract(sin(f*12.9898)*43758.5), fract(sin(f*78.233)*24634.6)) - 0.5) * vec2(uAspect*1.1, 1.1);',
    '    float r = 0.035 + 0.075*fract(f*0.618);',
    '    col += mix(vec3(0.010,0.022,0.016), vec3(0.012,0.020,0.040), fract(f*0.37)) * (1.0 - smoothstep(r*0.6, r, length(p - c))) * 0.75;',
    '  }',
    '  col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233)))*43758.5453) - 0.5) / 200.0;',
    '  gl_FragColor = vec4(col, 1.0);',
    '}'
  ].join('\n');

  /* ---------- 后期：反馈式火舌 + 辉光 ---------- */
  var HEAD = 'precision highp float; varying vec2 v; uniform sampler2D uS, uB; uniform float uT, uAsp, uRise, uDecay, uSub;' +
    'float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }';
  var FIRE = HEAD +
    'float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1.0,0.0)), f.x), mix(h(i+vec2(0.0,1.0)), h(i+vec2(1.0)), f.x), f.y); }' +
    'void main(){ vec2 q = v*vec2(uAsp,1.0);' +
    ' float a = n(q*22.0 + vec2(0.0,-uT*3.0)), b = n(q*47.0 + vec2(7.0,-uT*5.0));' +
    ' vec2 off = vec2(((a-0.5)*1.2 + (b-0.5)*0.7)/uAsp, -(0.5+a))*uRise;' +
    ' vec3 s = texture2D(uS, v).rgb;' +
    ' float src = smoothstep(0.28,0.50,s.b-s.r) * smoothstep(0.22,0.55,s.b) * (0.45+1.0*b);' +
    ' float f = max(texture2D(uB, v+off).r*uDecay - uSub*(0.3+b*b), src);' +
    ' gl_FragColor = vec4(vec3(f), 1.0); }';
  var COMP = HEAD +
    'void main(){ vec3 c = texture2D(uS, v).rgb; float f = texture2D(uB, v).r; float halo = 0.0;' +
    ' for (int i = 0; i < 12; i++) { float a = float(i)*2.39996, r = 0.012 + 0.0055*float(i); halo += texture2D(uB, v + vec2(cos(a)/uAsp, sin(a))*r).r; }' +
    ' c += (vec3(0.02,0.10,0.55)*f + vec3(0.10,0.42,0.75)*f*f + vec3(0.55,0.75,0.80)*pow(f,5.0))*0.85 + vec3(0.08,0.24,0.62)*halo*0.075;' +
    ' c = min(c, vec3(0.7)) + 0.3*(1.0 - exp(-max(c-0.7, 0.0)/0.3));' +
    ' c *= 1.0 - 0.40*smoothstep(0.35, 0.95, length((v-0.5)*vec2(min(uAsp,1.4),1.0)));' +
    ' c += (h(v*vec2(1731.0,977.0) + fract(uT)) - 0.5)*0.018;' +
    ' gl_FragColor = vec4(c, 1.0); }';

  var gl, fire, comp, buf, src, ping = [], W = 0, H = 0, fw, fh, last = 0, ok = true;
  function shader(type, code) {
    var s = gl.createShader(type); gl.shaderSource(s, code); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  function program(fs) {
    var p = gl.createProgram();
    gl.attachShader(p, shader(gl.VERTEX_SHADER, 'attribute vec2 p; varying vec2 v; void main(){ v = p*0.5+0.5; gl_Position = vec4(p,0.0,1.0); }'));
    gl.attachShader(p, shader(gl.FRAGMENT_SHADER, fs));
    gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    var u = {};
    ['uS', 'uB', 'uT', 'uAsp', 'uRise', 'uDecay', 'uSub'].forEach(function (k) { u[k] = gl.getUniformLocation(p, k); });
    return { p: p, u: u };
  }
  function texture(w, h, fmt) {
    var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, fmt, w, h, 0, fmt, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  function init() {
    gl = document.getElementById('gl').getContext('webgl');
    fire = program(FIRE); comp = program(COMP);
    buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  }
  function resize() {
    if (W === gl.drawingBufferWidth && H === gl.drawingBufferHeight) return;
    W = gl.drawingBufferWidth; H = gl.drawingBufferHeight;
    fw = Math.max(2, Math.round(W / 3)); fh = Math.max(2, Math.round(H / 3));
    if (src) gl.deleteTexture(src);
    ping.forEach(function (o) { gl.deleteTexture(o.t); gl.deleteFramebuffer(o.f); });
    src = texture(W, H, gl.RGB);
    ping = [0, 1].map(function () {
      var t = texture(fw, fh, gl.RGBA), f = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      return { t: t, f: f };
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  function pass(pr, target, w, h, tex, t, dt) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, target); gl.viewport(0, 0, w, h); gl.useProgram(pr.p);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(pr.u.uS, 0); gl.uniform1i(pr.u.uB, 1);
    gl.uniform1f(pr.u.uT, t % 100); gl.uniform1f(pr.u.uAsp, W / H);
    gl.uniform1f(pr.u.uRise, dt * 0.38); gl.uniform1f(pr.u.uDecay, Math.exp(-dt * 5.0)); gl.uniform1f(pr.u.uSub, dt * 0.6);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function post() {
    var now = performance.now() / 1000, dt = last ? Math.min(now - last, 0.05) : 0.016;
    last = now;
    gl.activeTexture(gl.TEXTURE0);
    resize();
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    gl.bindTexture(gl.TEXTURE_2D, src);
    gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, W, H);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    pass(fire, ping[1].f, fw, fh, ping[0].t, now, dt);
    pass(comp, null, W, H, ping[1].t, now, dt);
    ping.reverse();
    gl.activeTexture(gl.TEXTURE0);
  }
  var draw = CF.Engine.draw;
  CF.Engine.draw = function () {
    draw();
    if (!ok) return;
    try { if (!gl) init(); post(); } catch (e) { ok = false; console.warn('cine:', e); }
  };
})(window.CF);
