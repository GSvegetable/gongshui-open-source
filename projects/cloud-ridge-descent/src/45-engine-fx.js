/* ===========================================================================
   Cloud Ridge Descent — engine part 2: skier, particles, tracks, post, render
   =========================================================================== */
(function () {
  'use strict';
  var CR = (window.CR = window.CR || {});
  var THREE = window.THREE;
  var G = CR.GLSL, SH = CR.SH, POST = CR.POST;
  var v3 = CR.v3;

  function lin(hex) {
    var r = ((hex >> 16) & 255) / 255, g = ((hex >> 8) & 255) / 255, b = (hex & 255) / 255;
    return [Math.pow(r, 2.2), Math.pow(g, 2.2), Math.pow(b, 2.2)];
  }
  CR.lin = lin;

  function tint(geo, c) {
    var n = geo.attributes.position.count;
    var arr = new Float32Array(n * 3);
    for (var i = 0; i < n; i++) { arr[i * 3] = c[0]; arr[i * 3 + 1] = c[1]; arr[i * 3 + 2] = c[2]; }
    geo.setAttribute('aColor', new THREE.BufferAttribute(arr, 3));
    return geo;
  }
  CR.tint = tint;

  var C = {
    jacket: lin(0xE4572E), jacketDark: lin(0xB33F1E),
    helmet: lin(0x2C5FA8), goggles: lin(0x101318),
    pants: lin(0x24272F), boot: lin(0x15171C), glove: lin(0x1B1E24),
    skin: lin(0xC08A62), ski: lin(0x1C1F26), skiTop: lin(0xD0342B),
    pole: lin(0x8E97A3), pack: lin(0x2A2E36)
  };

  /* -------------------------------------------------------------- skier -- */
  CR.Engine.prototype.buildSkier = function () {
    var self = this;
    var mat = new THREE.ShaderMaterial({
      uniforms: this.u({ uSnowOn: { value: 0 }, uRough: { value: 0.48 }, uWind: { value: 0 } }),
      vertexShader: G.NOISE + '\n' + G.LIGHT + '\n' + SH.propVert,
      fragmentShader: G.NOISE + '\n' + G.LIGHT + '\n' + SH.propFrag
    });
    this.skierDepthMat = new THREE.ShaderMaterial({
      uniforms: { uLightVP: { value: new THREE.Matrix4() } },
      vertexShader: SH.propDepthVert, fragmentShader: SH.depthFrag, side: THREE.DoubleSide
    });

    var root = new THREE.Group();
    var tilt = new THREE.Group(); root.add(tilt);
    var body = new THREE.Group(); tilt.add(body);
    this.scene.add(root);

    function mesh(parent, geo, col, x, y, z) {
      tint(geo, col);
      var m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.layers.enable(2);
      parent.add(m);
      return m;
    }
    function box(w, h, d) { return new THREE.BoxGeometry(w, h, d); }
    function cyl(r1, r2, h, s) { return new THREE.CylinderGeometry(r1, r2, h, s || 8); }
    function sph(r, w, h) { return new THREE.SphereGeometry(r, w || 12, h || 10); }

    var torso = new THREE.Group(); body.add(torso);
    mesh(torso, box(0.46, 0.60, 0.30), C.jacket, 0, 0.30, 0);
    mesh(torso, box(0.30, 0.36, 0.16), C.pack, 0, 0.32, -0.21);
    /* chest strap */
    mesh(torso, box(0.47, 0.06, 0.31), C.jacketDark, 0, 0.16, 0);

    var head = new THREE.Group(); head.position.set(0, 0.70, 0); torso.add(head);
    mesh(head, sph(0.125, 12, 10), C.skin, 0, 0.02, 0.01);
    var helm = mesh(head, sph(0.152, 14, 10), C.helmet, 0, 0.045, -0.005);
    helm.scale.set(1, 0.95, 1.06);
    mesh(head, box(0.255, 0.085, 0.13), C.goggles, 0, 0.035, 0.105);
    mesh(head, box(0.26, 0.035, 0.05), C.goggles, 0, 0.085, 0.09);

    function arm(side) {
      var sh = new THREE.Group();
      sh.position.set(side * 0.215, 0.52, 0);
      torso.add(sh);
      mesh(sh, box(0.115, 0.30, 0.115), C.jacket, 0, -0.15, 0);
      var el = new THREE.Group(); el.position.set(0, -0.30, 0); sh.add(el);
      mesh(el, box(0.10, 0.28, 0.10), C.jacket, 0, -0.14, 0);
      mesh(el, box(0.11, 0.13, 0.13), C.glove, 0, -0.31, 0.01);
      return { sh: sh, el: el };
    }
    var armL = arm(-1), armR = arm(1);

    function leg(side) {
      var hip = new THREE.Group();
      hip.position.set(side * 0.115, 0.9, 0);
      body.add(hip);
      mesh(hip, box(0.165, 0.42, 0.175), C.pants, 0, -0.21, 0);
      var knee = new THREE.Group(); knee.position.set(0, -0.42, 0); hip.add(knee);
      mesh(knee, box(0.145, 0.40, 0.155), C.pants, 0, -0.20, 0);
      mesh(knee, box(0.155, 0.13, 0.28), C.boot, 0, -0.42, 0.04);
      var ski = new THREE.Group(); ski.position.set(0, -0.47, 0); knee.add(ski);
      mesh(ski, box(0.115, 0.028, 1.62), C.ski, 0, 0, 0.10);
      mesh(ski, box(0.10, 0.014, 0.55), C.skiTop, 0, 0.018, 0.10);
      var tip = mesh(ski, box(0.105, 0.026, 0.26), C.skiTop, 0, 0.035, 0.98);
      tip.rotation.x = -0.42;
      /* pole */
      var pole = new THREE.Group(); pole.position.set(side * 0.10, -0.34, 0.02); knee.add(pole);
      var pm = mesh(pole, cyl(0.009, 0.007, 1.15, 5), C.pole, 0, -0.52, -0.12);
      pm.rotation.x = 0.42;
      return { hip: hip, knee: knee, ski: ski, pole: pole };
    }
    var legL = leg(-1), legR = leg(1);

    this.skier = {
      root: root, tilt: tilt, body: body, torso: torso, head: head,
      armL: armL, armR: armR, legL: legL, legR: legR, mat: mat
    };
  };

  CR.Engine.prototype.poseSkier = function (st) {
    var S = this.skier;
    var crouch = st.crouch;
    var a = 0.14 + 0.82 * crouch;
    var b = -0.12 - 1.62 * crouch;
    var hipY = 0.085 + 0.42 * Math.cos(a) + 0.42 * Math.cos(a + b);
    S.torso.position.y = hipY;
    S.legL.hip.position.y = hipY;
    S.legR.hip.position.y = hipY;
    S.torso.rotation.x = 0.16 + 0.58 * crouch;
    S.legL.hip.rotation.x = a; S.legR.hip.rotation.x = a;
    S.legL.knee.rotation.x = b; S.legR.knee.rotation.x = b;
    var lift = st.armLift || 0;
    S.armL.sh.rotation.x = 0.30 + 0.85 * crouch;
    S.armR.sh.rotation.x = 0.30 + 0.85 * crouch;
    S.armL.sh.rotation.z = -0.18 - 0.55 * lift;
    S.armR.sh.rotation.z = 0.18 + 0.55 * lift;
    S.armL.el.rotation.x = -0.35 - 0.55 * crouch;
    S.armR.el.rotation.x = -0.35 - 0.55 * crouch;
    S.head.rotation.x = -0.10 - 0.35 * crouch;
  };

  /* ---------------------------------------------------------- particles -- */
  CR.Engine.prototype.buildParticles = function () {
    var self = this;
    /* snow spray */
    this.sprayMax = 900;
    var g = new THREE.BufferGeometry();
    this.sprayPos = new Float32Array(this.sprayMax * 3);
    this.sprayBirth = new Float32Array(this.sprayMax);
    this.sprayLife = new Float32Array(this.sprayMax);
    this.spraySize = new Float32Array(this.sprayMax);
    this.spraySeed = new Float32Array(this.sprayMax);
    g.setAttribute('position', new THREE.BufferAttribute(this.sprayPos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aBirth', new THREE.BufferAttribute(this.sprayBirth, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aLife', new THREE.BufferAttribute(this.sprayLife, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aSize', new THREE.BufferAttribute(this.spraySize, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aSeed', new THREE.BufferAttribute(this.spraySeed, 1).setUsage(THREE.DynamicDrawUsage));
    g.setDrawRange(0, 0);
    var mat = new THREE.ShaderMaterial({
      uniforms: this.u({}),
      vertexShader: G.LIGHT + '\n' + SH.partVert,
      fragmentShader: SH.partFrag,
      transparent: true, depthWrite: false, depthTest: true
    });
    this.spray = new THREE.Points(g, mat);
    this.spray.frustumCulled = false;
    this.spray.renderOrder = 5;
    this.scene.add(this.spray);
    this.sprayState = [];

    /* ambient drifting snow */
    var N = 700;
    var base = new Float32Array(N * 3), seed = new Float32Array(N);
    for (var i = 0; i < N; i++) {
      base[i * 3] = (Math.random() - 0.5) * 70;
      base[i * 3 + 1] = (Math.random() - 0.5) * 40;
      base[i * 3 + 2] = (Math.random() - 0.5) * 70;
      seed[i] = Math.random();
    }
    var fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.BufferAttribute(base, 3));
    fg.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    var fmat = new THREE.ShaderMaterial({
      uniforms: this.u({ uWindV: { value: v3(-1.6, -0.55, 0.9) } }),
      vertexShader: G.LIGHT + '\n' + [
        'attribute float aSeed;',
        'uniform vec3 uWindV;',
        'varying float vSeed;',
        'void main(){',
        '  vec3 box = vec3(70.0, 40.0, 70.0);',
        '  vec3 p = position + uWindV*uTime*3.0;',
        '  p.x += sin(uTime*0.9 + aSeed*31.0)*2.2;',
        '  p.y += cos(uTime*0.7 + aSeed*17.0)*1.4;',
        '  p.z += sin(uTime*0.6 + aSeed*23.0)*2.0;',
        '  p = mod(p - uCamPos + box*0.5, box) - box*0.5 + uCamPos;',
        '  vSeed = aSeed;',
        '  vec4 mv = modelViewMatrix * vec4(p,1.0);',
        '  gl_PointSize = clamp((0.45 + aSeed*1.0) * (120.0/max(-mv.z,1.0)), 1.0, 9.0);',
        '  gl_Position = projectionMatrix * mv;',
        '}'
      ].join('\n'),
      fragmentShader: [
        'varying float vSeed;',
        'void main(){',
        '  vec2 c = gl_PointCoord - 0.5;',
        '  float d = length(c);',
        '  float a = smoothstep(0.5, 0.05, d) * 0.42;',
        '  if(a < 0.01) discard;',
        '  gl_FragColor = vec4(vec3(0.96,0.97,1.0), a);',
        '}'
      ].join('\n'),
      transparent: true, depthWrite: false
    });
    this.flakes = new THREE.Points(fg, fmat);
    this.flakes.frustumCulled = false;
    this.flakes.renderOrder = 6;
    this.scene.add(this.flakes);
  };

  CR.Engine.prototype.spawnSpray = function (x, y, z, vx, vy, vz, n, size, spread) {
    for (var i = 0; i < n; i++) {
      if (this.sprayState.length >= this.sprayMax) break;
      var a = Math.random() * 6.283, r = Math.random();
      this.sprayState.push({
        x: x + (Math.random() - 0.5) * 0.4,
        y: y + Math.random() * 0.15,
        z: z + (Math.random() - 0.5) * 0.4,
        vx: vx + Math.cos(a) * r * spread,
        vy: vy + Math.random() * spread * 1.4,
        vz: vz + Math.sin(a) * r * spread,
        birth: this.shared.uTime.value,
        life: 0.7 + Math.random() * 1.1,
        size: size * (0.6 + Math.random() * 0.8),
        seed: Math.random()
      });
    }
  };

  CR.Engine.prototype.updateParticles = function (dt) {
    var st = this.sprayState, t = this.shared.uTime.value, out = 0;
    for (var i = 0; i < st.length; i++) {
      var p = st[i];
      var age = t - p.birth;
      if (age > p.life) continue;
      p.vy -= 11.0 * dt;
      p.vx *= 0.985; p.vz *= 0.985;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      st[out] = p;
      this.sprayPos[out * 3] = p.x;
      this.sprayPos[out * 3 + 1] = p.y;
      this.sprayPos[out * 3 + 2] = p.z;
      this.sprayBirth[out] = p.birth;
      this.sprayLife[out] = p.life;
      this.spraySize[out] = p.size;
      this.spraySeed[out] = p.seed;
      out++;
    }
    st.length = out;
    var g = this.spray.geometry;
    g.attributes.position.needsUpdate = true;
    g.attributes.aBirth.needsUpdate = true;
    g.attributes.aLife.needsUpdate = true;
    g.attributes.aSize.needsUpdate = true;
    g.attributes.aSeed.needsUpdate = true;
    g.setDrawRange(0, out);
  };

  /* -------------------------------------------------------------- tracks -- */
  CR.Engine.prototype.buildTracks = function () {
    this.trackMax = 230;
    var verts = this.trackMax * 4;
    var pos = new Float32Array(verts * 3);
    var birth = new Float32Array(verts);
    var side = new Float32Array(verts);
    var idx = new Uint16Array((this.trackMax - 1) * 12);
    for (var i = 0; i < this.trackMax - 1; i++) {
      var a = i * 4, b = a + 4;
      idx.set([a, a + 1, b, a + 1, b + 1, b, a + 2, a + 3, b + 2, a + 3, b + 3, b + 2], i * 12);
    }
    for (var s = 0; s < this.trackMax; s++) {
      side[s * 4 + 0] = -1; side[s * 4 + 1] = 1;
      side[s * 4 + 2] = -1; side[s * 4 + 3] = 1;
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aBirth', new THREE.BufferAttribute(birth, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aSide', new THREE.BufferAttribute(side, 1));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.setDrawRange(0, 0);
    var mat = new THREE.ShaderMaterial({
      uniforms: this.u({ uFadeTime: { value: 14.0 } }),
      vertexShader: G.LIGHT + '\n' + SH.trackVert,
      fragmentShader: SH.trackFrag,
      transparent: true, depthWrite: false, side: THREE.DoubleSide
    });
    this.trackMesh = new THREE.Mesh(g, mat);
    this.trackMesh.frustumCulled = false;
    this.trackMesh.renderOrder = 2;
    this.scene.add(this.trackMesh);
    this.trackPts = [];
    this.trackGeo = g;
    this.trackPos = pos; this.trackBirth = birth;
  };

  CR.Engine.prototype.addTrack = function (x, z, dx, dz) {
    this.trackPts.push({ x: x, z: z, dx: dx, dz: dz, t: this.shared.uTime.value });
    if (this.trackPts.length > this.trackMax) this.trackPts.shift();
  };

  CR.Engine.prototype.updateTracks = function () {
    var pts = this.trackPts, n = pts.length;
    if (n < 2) { this.trackGeo.setDrawRange(0, 0); return; }
    var pos = this.trackPos, birth = this.trackBirth;
    var start = this.trackMax - n;
    for (var i = 0; i < n; i++) {
      var p = pts[i];
      var nx = -p.dz, nz = p.dx;
      var w = 0.16;
      for (var s = 0; s < 2; s++) {
        var off = (s === 0 ? -0.19 : 0.19);
        var vi = (start + i) * 4 + s * 2;
        var px = p.x + nx * (off - w), pz = p.z + nz * (off - w);
        pos[vi * 3] = px; pos[vi * 3 + 1] = CR.height(px, pz) + 0.06; pos[vi * 3 + 2] = pz;
        px = p.x + nx * (off + w); pz = p.z + nz * (off + w);
        pos[(vi + 1) * 3] = px; pos[(vi + 1) * 3 + 1] = CR.height(px, pz) + 0.06; pos[(vi + 1) * 3 + 2] = pz;
        birth[vi] = p.t; birth[vi + 1] = p.t;
      }
    }
    var g = this.trackGeo;
    g.attributes.position.needsUpdate = true;
    g.attributes.aBirth.needsUpdate = true;
    g.setDrawRange(0, (n - 1) * 12);
  };

  /* ---------------------------------------------------------------- post -- */
  CR.Engine.prototype.buildPost = function () {
    var self = this;
    this.postScene = new THREE.Scene();
    this.postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.postQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null);
    this.postQuad.frustumCulled = false;
    this.postScene.add(this.postQuad);

    this.brightMat = new THREE.ShaderMaterial({
      uniforms: { uTex: { value: null }, uThreshold: { value: 5.00 }, uKnee: { value: 0.60 } },
      vertexShader: POST.fsVert, fragmentShader: POST.brightFrag, depthTest: false, depthWrite: false
    });
    this.downMat = new THREE.ShaderMaterial({
      uniforms: { uTex: { value: null }, uTexel: { value: new THREE.Vector2() } },
      vertexShader: POST.fsVert, fragmentShader: POST.downFrag, depthTest: false, depthWrite: false
    });
    this.upMat = new THREE.ShaderMaterial({
      uniforms: { uTex: { value: null }, uTexel: { value: new THREE.Vector2() } },
      vertexShader: POST.fsVert, fragmentShader: POST.upFrag, depthTest: false, depthWrite: false,
      blending: THREE.AdditiveBlending, transparent: true
    });
    this.rayMat = new THREE.ShaderMaterial({
      uniforms: {
        uTex: { value: null }, uSunUv: { value: new THREE.Vector2(0.5, 0.5) },
        uDensity: { value: 0.62 }, uDecay: { value: 0.94 }, uWeight: { value: 1.0 }
      },
      vertexShader: POST.fsVert, fragmentShader: POST.rayFrag, depthTest: false, depthWrite: false
    });
    this.compMat = new THREE.ShaderMaterial({
      uniforms: {
        uScene: { value: null }, uBloom: { value: null }, uRays: { value: null },
        uResolution: { value: new THREE.Vector2(1, 1) },
        uExposure: { value: 0.40 }, uBloomAmt: { value: 0.18 }, uRayAmt: { value: 0.13 },
        uSpeed: { value: 0 }, uTime: { value: 0 }, uVignette: { value: 0.34 },
        uGrain: { value: 0.016 }, uFlash: { value: 0 }
      },
      vertexShader: POST.fsVert, fragmentShader: POST.compositeFrag, depthTest: false, depthWrite: false
    });
    this.skyBlitMat = new THREE.ShaderMaterial({
      uniforms: { uSky: { value: this.skyRT.texture } },
      vertexShader: POST.fsVert,
      fragmentShader: 'varying vec2 vUv; uniform sampler2D uSky; void main(){ gl_FragColor = vec4(texture2D(uSky,vUv).rgb,1.0); }',
      depthTest: false, depthWrite: false
    });
    this.skyMainQuad.material = this.skyBlitMat;
  };

  CR.Engine.prototype.blit = function (mat, target) {
    this.postQuad.material = mat;
    this.renderer.setRenderTarget(target || null);
    this.renderer.render(this.postScene, this.postCam);
  };

  CR.Engine.prototype.resize = function (w, h, scale) {
    var dpr = Math.min(window.devicePixelRatio || 1, this.quality === 'low' ? 1.35 : 2);
    this.renderScale = scale || (this.quality === 'low' ? 0.55 : (this.mobile ? 0.62 : 0.9));
    if (scale) this.renderScale = scale;
    this.renderer.setPixelRatio(dpr * this.renderScale);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    var rw = Math.max(2, Math.floor(w * dpr * this.renderScale));
    var rh = Math.max(2, Math.floor(h * dpr * this.renderScale));
    if (!this.sceneRT) {
      var opts = {
        minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
        type: THREE.HalfFloatType, depthBuffer: true, stencilBuffer: false
      };
      if (this.quality === 'high') opts.samples = 4;
      this.sceneRT = new THREE.WebGLRenderTarget(rw, rh, opts);
      this.bloomRT = [];
      for (var i = 0; i < 5; i++) {
        this.bloomRT.push(new THREE.WebGLRenderTarget(
          Math.max(2, rw >> (i + 1)), Math.max(2, rh >> (i + 1)),
          { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, type: THREE.HalfFloatType, depthBuffer: false }
        ));
      }
      this.rayRT = new THREE.WebGLRenderTarget(Math.max(2, rw >> 1), Math.max(2, rh >> 1), {
        minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, type: THREE.HalfFloatType, depthBuffer: false
      });
      this.skyRT.setSize(Math.max(2, rw >> 1), Math.max(2, rh >> 1));
    } else {
      this.sceneRT.setSize(rw, rh);
      for (var j = 0; j < this.bloomRT.length; j++) {
        this.bloomRT[j].setSize(Math.max(2, rw >> (j + 1)), Math.max(2, rh >> (j + 1)));
      }
      this.rayRT.setSize(Math.max(2, rw >> 1), Math.max(2, rh >> 1));
      this.skyRT.setSize(Math.max(2, rw >> 1), Math.max(2, rh >> 1));
    }
    this.compMat.uniforms.uResolution.value.set(rw, rh);
  };

  /* -------------------------------------------------------------- render -- */
  var _sunWorld = new THREE.Vector3();
  CR.Engine.prototype.render = function (dt, st) {
    var r = this.renderer, cam = this.camera;
    this.shared.uTime.value += dt;
    this.shared.uCamPos.value.copy(cam.position);

    /* sky at half resolution */
    cam.updateMatrixWorld(true);
    this.skyMat.uniforms.uInvVP.value.copy(cam.projectionMatrix).multiply(cam.matrixWorldInverse).invert();
    var prevTarget = r.getRenderTarget();
    r.setRenderTarget(this.skyRT);
    r.clear(true, false, false);
    this.skyQuad.material = this.skyMat;
    r.render(this.skyScene, this.skyCam);
    r.setRenderTarget(prevTarget);

    /* shadow map */
    this.updateShadow(st.shadowFocus);

    /* main scene */
    if (r.state && r.state.buffers && r.state.buffers.depth) r.state.buffers.depth.setMask(true);
    else r.getContext().depthMask(true);
    r.setRenderTarget(this.sceneRT);
    r.clear(true, true, false);
    r.render(this.scene, cam);

    /* bloom */
    this.brightMat.uniforms.uTex.value = this.sceneRT.texture;
    this.blit(this.brightMat, this.bloomRT[0]);
    for (var i = 1; i < this.bloomRT.length; i++) {
      var src = this.bloomRT[i - 1], dst = this.bloomRT[i];
      this.downMat.uniforms.uTex.value = src.texture;
      this.downMat.uniforms.uTexel.value.set(1 / src.width, 1 / src.height);
      this.blit(this.downMat, dst);
    }
    for (var j = this.bloomRT.length - 1; j > 0; j--) {
      var s2 = this.bloomRT[j], d2 = this.bloomRT[j - 1];
      this.upMat.uniforms.uTex.value = s2.texture;
      this.upMat.uniforms.uTexel.value.set(1 / s2.width, 1 / s2.height);
      this.postQuad.material = this.upMat;
      r.setRenderTarget(d2);
      r.render(this.postScene, this.postCam);
    }

    /* god rays from the sun */
    _sunWorld.copy(this.shared.uSunDir.value).multiplyScalar(6000).add(cam.position);
    _sunWorld.project(cam);
    var fwd = v3(0, 0, -1).applyQuaternion(cam.quaternion);
    var facing = Math.max(0, fwd.dot(this.shared.uSunDir.value));
    this.rayMat.uniforms.uTex.value = this.bloomRT[0].texture;
    this.rayMat.uniforms.uSunUv.value.set(_sunWorld.x * 0.5 + 0.5, _sunWorld.y * 0.5 + 0.5);
    this.rayMat.uniforms.uWeight.value = facing * facing;
    this.blit(this.rayMat, this.rayRT);

    /* composite to screen */
    this.compMat.uniforms.uScene.value = this.sceneRT.texture;
    this.compMat.uniforms.uBloom.value = this.bloomRT[0].texture;
    this.compMat.uniforms.uRays.value = this.rayRT.texture;
    this.compMat.uniforms.uTime.value = this.shared.uTime.value;
    this.compMat.uniforms.uSpeed.value = st.speed01 || 0;
    this.compMat.uniforms.uFlash.value = st.flash || 0;
    this.blit(this.compMat, null);
  };
})();
