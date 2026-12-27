/* 雪球版：高山雪沟地形、滚动物理、雪球模型、镜头、软阴影与云海修正。须在 50-hd.js 之后加载 */
(function () {
  'use strict';
  var CR = window.CR, T = window.THREE, P = CR.Engine.prototype, SL = 0.36;
  function patch(o, k, a, b) { if (o[k].indexOf(a) < 0) console.warn('[ball] 未匹配', k, a); o[k] = o[k].replace(a, b); }
  function wrap(o, k, fn) { var f = o[k]; o[k] = function () { return fn.call(this, f, arguments); }; }
  var ss = CR.smoothstep;

  /* 按住不动也持续转向 */
  var hold = null;
  addEventListener('pointerdown', function (e) { hold = { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY }; }, true);
  addEventListener('pointermove', function (e) { if (hold) { hold.x = e.clientX; hold.y = e.clientY; } }, true);
  ['pointerup', 'pointercancel', 'blur'].forEach(function (n) { addEventListener(n, function () { hold = null; }, true); });

  /* ---- 地形：恒定坡度，无台阶；窄雪沟，两侧岩壁与群峰（JS 与 GLSL 一一对应） ---- */
  function centre(z) { return 34*Math.sin(z/150) + 14*Math.sin(z/57+1.7); }
  function width(z) { return 22 + 6*Math.sin(z/93); }
  function height(x, z) {
    var dx = x-centre(z), W = width(z), d = Math.max(Math.abs(dx)-W, 0);
    var h = -SL*z + 5*Math.min(dx*dx/(W*W), 1) + CR.pnoise(x*0.045, z*0.045)*0.7;
    h += (dx > 0 ? 1 : 0.55)*(d*0.25 + 45*ss(0,55,d));
    h += ss(0,45,d)*(CR.ridged(x*0.012, z*0.012, 4)*42 - 18);
    h += ss(60,420,d)*CR.ridged(x*0.0022, z*0.0022, 5)*260 - ss(700,2600,d)*1500;
    return h;
  }
  CR.P.BASE = SL;
  CR.height = height; CR.valleyCentre = centre; CR.valleyWidth = width;
  CR.cliffDrop = function () { return 0; };
  CR.courseHeight = function (z) { return -SL*z; };
  CR.normal = function (x, z, o) {
    var a = height(x-0.6,z)-height(x+0.6,z), b = height(x,z-0.6)-height(x,z+0.6), l = Math.hypot(a, 1.2, b);
    o = o || {}; o.x = a/l; o.y = 1.2/l; o.z = b/l; return o;
  };
  CR.GLSL.FIELD = [
    'float terrainH(vec2 p){',
    ' float z = p.y; float dx = p.x - (34.0*sin(z/150.0) + 14.0*sin(z/57.0+1.7));',
    ' float W = 22.0 + 6.0*sin(z/93.0); float d = max(abs(dx)-W, 0.0);',
    ' float h = -0.36*z + 5.0*min(dx*dx/(W*W), 1.0) + pnoise(p*0.045)*0.7;',
    ' h += (dx > 0.0 ? 1.0 : 0.55)*(d*0.25 + 45.0*smoothstep(0.0,55.0,d));',
    ' h += smoothstep(0.0,45.0,d)*(ridged(p*0.012,4)*42.0 - 18.0);',
    ' h += smoothstep(60.0,420.0,d)*ridged(p*0.0022,5)*260.0 - smoothstep(700.0,2600.0,d)*1500.0;',
    ' return h; }'
  ].join('\n');
  /* 粗网格不得盖住细网格；云层以下的山体不画；雪球底部接触阴影 */
  patch(CR.SH, 'terrainFrag', 'void main(){', [
    'uniform vec2 uOrigin; uniform float uYBias; uniform vec4 uBall;',
    'void main(){',
    ' if(vWorld.y < -0.36*uCamPos.z - 480.0) discard;',
    ' if(uYBias>0.1 && max(abs(vWorld.x-uOrigin.x), abs(vWorld.z-uOrigin.y)) < (uYBias>1.0 ? 360.0 : 66.0)) discard;'
  ].join('\n'));
  var fog = 'col = applyFog(col, vWorld, uCamPos);';
  patch(CR.SH, 'terrainFrag', fog, 'col *= mix(vec3(0.55,0.66,0.85), vec3(1.0), smoothstep(0.2, 1.5, length(vWorld-uBall.xyz)/uBall.w));\n' + fog);
  wrap(P, 'buildTerrain', function (f) {
    this.shared.uBall = { value: new T.Vector4(0, -1e5, 0, 1) };
    f.call(this); this.levels[1].dmesh.visible = this.levels[2].dmesh.visible = false;
  });

  /* ---- 软阴影：4x4 双线性 PCF，不再有像素块 ---- */
  patch(CR.GLSL, 'LIGHT', 'float shadowAt(vec3 wp, vec3 n){', 'float shadowOld(vec3 wp, vec3 n){');
  patch(CR.GLSL, 'LIGHT', 'float dGGX(', [
    'float shadowAt(vec3 wp, vec3 n){',
    ' vec3 p = (uShadowMat*vec4(wp+n*0.35,1.0)).xyz*0.5+0.5;',
    ' float edge = max(abs(p.x-0.5), abs(p.y-0.5));',
    ' if(edge > 0.5 || p.z > 1.0) return 1.0;',
    ' vec2 g = p.xy/uShadowTexel - 0.5; vec2 f = fract(g); vec2 b = (floor(g)+0.5)*uShadowTexel; float s = 0.0;',
    ' for(int j=-1;j<=2;j++) for(int i=-1;i<=2;i++){',
    '  float lit = step(p.z-0.00035, unpackDepth(texture2D(uShadowMap, b+vec2(float(i),float(j))*uShadowTexel)));',
    '  s += lit*(i==-1 ? 1.0-f.x : (i==2 ? f.x : 1.0))*(j==-1 ? 1.0-f.y : (j==2 ? f.y : 1.0));',
    ' }',
    ' return mix(s/9.0, 1.0, smoothstep(0.42,0.5,edge)); }',
    'float dGGX('
  ].join('\n'));

  /* ---- 云海：远处降噪、更细步进、交点插值、柔和地平线 ---- */
  var S_ = CR.SH;
  patch(S_, 'skyFrag', 'float cH(vec2 p){', 'float gD = 0.0;\nfloat cH(vec2 p){');
  patch(S_, 'skyFrag', 'abs(pnoise(q*2.7))*0.27', 'mix(abs(pnoise(q*2.7)),0.32,smoothstep(6000.0,16000.0,gD))*0.27');
  patch(S_, 'skyFrag', 'abs(pnoise(q*6.3))*0.11', 'mix(abs(pnoise(q*6.3)),0.32,smoothstep(2000.0,7000.0,gD))*0.11');
  patch(S_, 'skyFrag', '-300.0/rd.y/14.0', '-300.0/rd.y/24.0');
  patch(S_, 'skyFrag', 'for(int i=0;i<14;i++){ t += stp; vec3 s = uCamPos+rd*t; if(s.y-uCloudY < cH(s.xz)) break; }',
    'float pg = 300.0; for(int i=0;i<24;i++){ t += stp; gD = t; vec3 s = uCamPos+rd*t; float g = s.y-uCloudY-cH(s.xz); if(g<0.0){ t -= stp*g/(g-pg); break; } pg = g; }');
  patch(S_, 'skyFrag', 'vec2 q = uCamPos.xz+rd.xz*t; float h = cH(q);', 'gD = t; vec2 q = uCamPos.xz+rd.xz*t; float h = cH(q);');
  patch(S_, 'skyFrag', 'exp(-t*0.000028)', 'exp(-t*0.00007)');
  wrap(P, 'resize', function (f, a) {
    f.apply(this, a); var r = this.compMat.uniforms.uResolution.value;
    this.skyRT.setSize(Math.floor(r.x*0.8), Math.floor(r.y*0.8));
  });

  /* ---- 雪球 ---- */
  function lump(x, y, z) {
    return 0.045*Math.sin(3.1*x+1.7*y)*Math.sin(2.9*z-2.1*y) + 0.028*Math.sin(7.3*x+5.1*z)*Math.sin(6.2*y-4.3*x)
      + 0.013*Math.sin(17*x+13*y)*Math.sin(15*z-11*y);
  }
  P.buildSkier = function () {
    var g = new T.SphereGeometry(1, 128, 96), p = g.attributes.position, n = g.attributes.normal;
    var col = new Float32Array(p.count*3), v = new T.Vector3(), q = new T.Vector3(), e = 0.01;
    for (var i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).normalize();
      var h = lump(v.x, v.y, v.z);
      q.set(lump(v.x+e,v.y,v.z)-h, lump(v.x,v.y+e,v.z)-h, lump(v.x,v.y,v.z+e)-h).divideScalar(e);
      q.addScaledVector(v, -q.dot(v)).negate().add(v).normalize();
      n.setXYZ(i, q.x, q.y, q.z);
      p.setXYZ(i, v.x*(1+h), v.y*(1+h), v.z*(1+h));
      var t = CR.clamp(h*11 + 0.6, 0, 1);
      col.set([0.48+0.37*t, 0.6+0.27*t, 0.82+0.1*t], i*3);
    }
    g.setAttribute('aColor', new T.BufferAttribute(col, 3));
    var G = CR.GLSL;
    var mat = new T.ShaderMaterial({
      uniforms: this.u({ uWind: { value: 0 } }),
      vertexShader: G.NOISE + '\n' + G.LIGHT + '\n' + CR.SH.propVert,
      fragmentShader: G.NOISE + '\n' + G.LIGHT + '\n' + [
        'varying vec3 vWorld; varying vec3 vNormal; varying vec3 vColor;',
        'void main(){',
        ' vec3 N = normalize(vNormal); vec3 V = normalize(uCamPos-vWorld);',
        ' vec3 col = shadeSurface(vColor, N, V, vWorld, 0.5, 0.03, shadowAt(vWorld,N), 0.45, 0.65+0.35*(N.y*0.5+0.5), 1.0);',
        ' col += uSunColor*0.12*pow(1.0-max(dot(N,V),0.0), 3.0);',
        ' gl_FragColor = vec4(applyFog(col, vWorld, uCamPos), 1.0); }'
      ].join('\n')
    });
    this.skierDepthMat = new T.ShaderMaterial({
      uniforms: { uLightVP: { value: new T.Matrix4() } },
      vertexShader: CR.SH.propDepthVert, fragmentShader: CR.SH.depthFrag, side: T.DoubleSide
    });
    var ball = new T.Mesh(g, mat);
    ball.layers.enable(2); ball.frustumCulled = false;
    this.scene.add(ball);
    this.skier = { root: ball };
  };

  /* ---- 雪槽 ---- */
  wrap(P, 'addTrack', function (f, a) {
    f.apply(this, a); var g = window.__game;
    this.trackPts[this.trackPts.length-1].w = g ? g.S.r*0.42 : 0.2;
  });
  P.updateTracks = function () {
    var pts = this.trackPts, pos = this.trackPos;
    for (var i = 0; i < pts.length; i++) {
      var p = pts[i];
      for (var k = 0; k < 4; k++) {
        var off = k === 0 ? -p.w : k === 1 ? p.w : 0;
        var x = p.x - p.dz*off, z = p.z + p.dx*off;
        pos.set([x, height(x,z)+0.07, z], (i*4+k)*3);
        this.trackBirth[i*4+k] = p.t;
      }
    }
    this.trackGeo.attributes.position.needsUpdate = this.trackGeo.attributes.aBirth.needsUpdate = true;
    this.trackGeo.setDrawRange(0, Math.max(0, pts.length-1)*12);
  };

  /* ---- 滚动物理：手指往哪滑就往哪滚 ---- */
  CR.Physics = { step: function (S, dt) {
    var g = window.__game, p = S.pos, v = S.vel;
    if (!S.r) { S.r = 0.45; S.inv = 0; S.pts = 0; S.acc = 0; v.set(0, 0, 10); }
    S.inv = Math.max(0, S.inv-dt); S.dt = dt;
    if (hold) {
      S.steer = CR.clamp((hold.x-hold.x0)/90, -1, 1);
      S.stick = CR.clamp((hold.y0-hold.y)/78, -1, 1);
    }
    /* 镜头朝 +z，屏幕右方是世界 -x */
    v.x += -S.steer*55*dt; v.x *= Math.exp(-1.7*dt);
    v.x -= (height(p.x+1,p.z)-height(p.x-1,p.z))*0.5*14*dt;
    v.z = CR.clamp(v.z + (9.8*SL + S.stick*9 - v.z*0.13)*dt, 7, 34);
    p.x += v.x*dt; p.z += v.z*dt;
    var c = centre(p.z), lim = width(p.z)+9;
    if (Math.abs(p.x-c) > lim) {
      var sd = Math.sign(p.x-c); p.x = c + sd*lim;
      if (v.x*sd > 0) v.x *= -0.3;
    }
    p.y = height(p.x,p.z) + S.r*0.92;
    S.speed = Math.hypot(v.x, v.z); S.heading = Math.atan2(v.x, v.z);
    S.dist += S.speed*dt; S.airborne = false; S.airHeight = 0;
    S.r = Math.min(3.6, S.r + S.speed*dt*0.0022);
    S.pts += S.speed*dt*S.r;
    if (!g) return;
    /* 撞树：掉雪、弹开、短暂无敌，不再原地循环 */
    var tl = g.engine.treeList, rr = 0.6 + S.r*0.8;
    for (var i = 0; S.inv <= 0 && i < tl.length; i += 2) {
      var ax = p.x-tl[i], az = p.z-tl[i+1];
      if (ax*ax + az*az > rr*rr) continue;
      var side = ax >= 0 ? 1 : -1;
      v.x = side*13; v.z *= 0.55; p.x = tl[i] + side*(rr+0.4);
      S.r = Math.max(0.45, S.r*0.72); S.inv = 1.2; g.shake = 0.8;
      g.engine.spawnSpray(p.x, p.y, p.z, 0, 5, v.z*0.5, 24, 40, 7);
    }
    /* 按时间发射，高刷新率屏幕不会爆粒子 */
    S.acc += dt*70; var n = S.acc | 0; S.acc -= n;
    if (n) g.engine.spawnSpray(p.x, p.y-S.r*0.7, p.z-S.r*0.7, -v.x*0.2, 1.4, v.z*0.55, n, 14+S.r*8, 1+S.r);
  } };

  document.addEventListener('DOMContentLoaded', function () {
    var G = CR.Game.prototype, axis = new T.Vector3();
    var rows = document.querySelectorAll('#hud .row');
    rows[0].firstElementChild.textContent = '雪球直径'; rows[2].style.display = 'none';
    document.getElementById('hint').innerHTML = '<b>左右滑动</b> 控制滚向 · <b>上下滑动</b> 加速 / 减速';
    G.crash = function () {};
    G.poseSkier = function () {
      var S = this.S, b = this.engine.skier.root, r = S.r || 0.45;
      b.position.copy(S.pos); b.scale.setScalar(r);
      this.engine.shared.uBall.value.set(S.pos.x, S.pos.y - r*0.92, S.pos.z, r);
      if (S.speed > 0.1) b.rotateOnWorldAxis(axis.set(S.vel.z, 0, -S.vel.x).normalize(), S.speed*S.dt/r);
    };
    G.updateHud = function () {
      var S = this.S, h = this.hud, r = S.r || 0.45;
      h.speed.textContent = Math.round(S.speed*3.6);
      h.height.textContent = (2*r).toFixed(1) + ' m';
      h.score.textContent = Math.floor(S.pts || 0).toLocaleString('en-US');
    };
    G.updateCamera = function (dt) {
      var c = this.engine.camera, S = this.S, p = S.pos, r = S.r || 0.45, back = 6 + r*3.2;
      var x = CR.damp(this.camPos.x, p.x - S.vel.x*0.12, 6, dt);
      var y = Math.max(p.y + SL*back + 1.7 + r*1.3, height(x, p.z-back)+1.5);
      this.camPos.set(x, y, p.z-back); c.position.copy(this.camPos);
      /* 俯角约 15 度，留出远山和云海 */
      this.look.set(CR.damp(this.look.x, p.x, 9, dt), y - (back+10)*0.27, p.z+10);
      c.lookAt(this.look);
      this.shake *= Math.pow(0.02, dt);
      if (this.shake > 0.01) { c.position.x += (Math.random()-0.5)*this.shake*0.5; c.position.y += (Math.random()-0.5)*this.shake*0.4; }
      c.fov = CR.damp(c.fov, 60 + this.speed01*14, 3, dt); c.updateProjectionMatrix();
    };
  });
})();
