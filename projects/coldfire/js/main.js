/* 冷焰 · main.js — WebGL 初始化、相机、主循环、调试接口 */
(function (CF) {
  'use strict';
  var U = CF.U, M4 = CF.M4;
  var glc = document.getElementById('gl');
  var fxc = document.getElementById('fx');
  var gl = glc.getContext('webgl', { antialias: true, alpha: false, depth: true, stencil: false, premultipliedAlpha: false });
  var fx2d = fxc.getContext('2d');
  if (!gl) { window.__err = 'webgl unavailable'; return; }

  function sh(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      throw new Error('shader: ' + gl.getShaderInfoLog(s) + '\n' + src.split('\n').slice(0, 40).join('\n'));
    }
    return s;
  }
  function mkProg(vs, fs, attrs, unames) {
    var p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link: ' + gl.getProgramInfoLog(p));
    var o = { p: p, u: {} };
    for (var a in attrs) o[a] = gl.getAttribLocation(p, attrs[a]);
    for (var i = 0; i < unames.length; i++) o.u[unames[i]] = gl.getUniformLocation(p, unames[i]);
    return o;
  }

  var hasDeriv = !!gl.getExtension('OES_standard_derivatives');
  var S = CF.Shaders;
  var programs = {
    bg: mkProg(S.bgVS, S.bgFS, { aPos: 'aPos' }, ['uAspect']),
    petal: mkProg(S.petalVS, S.petalFS(hasDeriv), { aPos: 'aPos', aNor: 'aNor', aUv: 'aUv', aAO: 'aAO' },
      ['uModel', 'uViewProj', 'uEye', 'uSeed', 'uTh', 'uSpotOnly', 'uTime', 'uTint', 'uSpot']),
    solid: mkProg(S.solidVS, S.solidFS, { aPos: 'aPos', aNor: 'aNor', aCol: 'aCol' },
      ['uModel', 'uViewProj', 'uEye', 'uChar', 'uTime']),
    point: mkProg(S.pointVS, S.pointFS, { aPos: 'aPos', aCol: 'aCol', aSize: 'aSize' },
      ['uViewProj', 'uViewM', 'uScale'])
  };
  var bgBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, bgBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  programs.bg.buf = bgBuf;

  /* ---------------- 相机 ---------------- */
  var EYE_DIR = U.vnorm([0, 0.52, 0.86]);
  var cam = { fov: 34 * Math.PI / 180, W: 0, H: 0, dpr: 1, S: 1, eye: [0, 0, 4], target: [0, 0.5, 0],
    viewM: null, proj: null, viewProj: null, tanHalf: 0.3, pointScale: 1 };
  function resize() {
    var W = window.innerWidth || 1280, H = window.innerHeight || 720;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    glc.width = Math.round(W * dpr); glc.height = Math.round(H * dpr);
    fxc.width = Math.round(W * dpr); fxc.height = Math.round(H * dpr);
    var aspect = W / H, th = Math.tan(cam.fov / 2);
    var fitH = aspect < 0.9 ? 1.62 : 1.95, fitV = 1.56;
    var dist = Math.max(fitH / (th * aspect), fitV / th);
    var target = [0, 0.50, 0];
    var eye = [target[0] + EYE_DIR[0] * dist, target[1] + EYE_DIR[1] * dist, target[2] + EYE_DIR[2] * dist];
    cam.W = W; cam.H = H; cam.dpr = dpr; cam.S = U.clamp(Math.min(W, H) / 760, 0.62, 1.2);
    cam.eye = eye; cam.target = target;
    cam.viewM = M4.lookAt(eye, target, [0, 1, 0]);
    cam.proj = M4.perspective(cam.fov, aspect, 0.1, 80);
    cam.viewProj = M4.mul(cam.proj, cam.viewM);
    cam.tanHalf = th;
    cam.pointScale = cam.proj[5] * (glc.height * 0.5);
  }
  resize();
  window.addEventListener('resize', resize);

  /* ---------------- 引擎 ---------------- */
  var fx = new CF.FX(gl);
  CF.Engine.init({ gl: gl, programs: programs, cam: cam, fx: fx });
  CF.Engine.attach();

  function renderFrame() {
    CF.Engine.draw();
    fx.drawCanvas2D(fx2d, cam.W, cam.H, cam.dpr);
  }

  /* ---------------- 主循环 ---------------- */
  var MANUAL = /[?&]manual=1/.test(location.search);
  var lastNow = 0;
  if (!MANUAL) {
    var frame = function (now) {
      if (!lastNow) lastNow = now;
      var dt = Math.min((now - lastNow) / 1000, 0.05);
      lastNow = now;
      if (dt > 0) CF.Engine.sim(dt);
      renderFrame();
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(function (now) { lastNow = now; requestAnimationFrame(frame); });
  }

  window.__sim = {
    advance: function (sec) {
      var n = Math.max(1, Math.round(sec * 60));
      for (var i = 0; i < n; i++) CF.Engine.sim(1 / 60);
    },
    render: function () { renderFrame(); },
    time: function () { return CF.Engine.state().time; },
    info: function () {
      var st = CF.Engine.state();
      var out = { t: +st.time.toFixed(2), ct: +st.ct.toFixed(2), sparks: st.fx.n, smokes: st.fx.sn, flecks: st.fx.fn, petals: [] };
      for (var i = 0; i < st.petals.length; i++) {
        var p = st.petals[i];
        out.petals.push({ id: p.id, type: p.type, s: p.state, b: +p.burn.toFixed(2), age: +p.age.toFixed(2),
          x: p.pos ? +p.pos[0].toFixed(2) : 0, y: p.pos ? +p.pos[1].toFixed(2) : 0, z: p.pos ? +p.pos[2].toFixed(2) : 0 });
      }
      var stn = 0;
      for (var j = 0; j < st.stamens.length; j++) if (st.stamens[j].state !== 2) stn++;
      out.stamens = stn;
      return out;
    },
    cues: { cycle: CF.Engine.CYCLE, heroDetach: 4.30, heroBurn: 4.30 + 0.78, heroEnd: 4.30 + 2.15 }
  };

  /* 第一帧：清掉 fx 的多余状态，跑一次 0 步初始化姿态 */
  CF.Engine.sim(0);
  renderFrame();
  window.__ready = true;
})(window.CF);
