/* ===========================================================================
   Cloud Ridge Descent — engine: renderer, terrain, sky, props, fx, post
   =========================================================================== */
(function () {
  'use strict';
  var CR = (window.CR = window.CR || {});
  var THREE = window.THREE;
  var G = CR.GLSL, SH = CR.SH, POST = CR.POST;

  /* ------------------------------------------------------------- helpers -- */
  function v3(x, y, z) { return new THREE.Vector3(x, y, z); }

  /* ======================================================== Engine ======= */
  function Engine(canvas, opt) {
    opt = opt || {};
    this.opt = opt;
    var self = this;

    this.renderer = new THREE.WebGLRenderer({
      canvas: canvas, antialias: false, alpha: false, stencil: false,
      depth: true, powerPreference: 'high-performance', preserveDrawingBuffer: false
    });
    this.renderer.outputEncoding = THREE.LinearEncoding;
    this.renderer.autoClear = true;
    this.renderer.setClearColor(0x000000, 1);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, 1, 1.2, 26000);

    /* ---- shared uniforms (same object refs across every material) ---- */
    this.shared = {
      uSunDir: { value: v3(0, 1, 0) },
      uSunColor: { value: new THREE.Color(1, 1, 1) },
      uSkyColor: { value: new THREE.Color(0.35, 0.45, 0.62) },
      uGroundColor: { value: new THREE.Color(0.10, 0.12, 0.16) },
      uCamPos: { value: v3(0, 0, 0) },
      uTime: { value: 0 },
      uShadowMap: { value: null },
      uShadowMat: { value: new THREE.Matrix4() },
      uShadowTexel: { value: new THREE.Vector2(1 / 2048, 1 / 2048) },
      uFogColor: { value: new THREE.Color(0.62, 0.70, 0.84) },
      uFogDensity: { value: 0.00016 },
      uFogY0: { value: -200 }
    };

    this.quality = opt.quality || 'high';
    this.mobile = (navigator.maxTouchPoints || 0) > 0 || 'ontouchstart' in window;
    this.buildShadow();
    this.buildSky();
    this.buildTerrain();
    this.buildProps();
    this.buildSkier();
    this.buildParticles();
    this.buildTracks();
    this.buildPost();
  }

  Engine.prototype.u = function (extra) {
    var u = {}, k;
    for (k in this.shared) u[k] = this.shared[k];
    if (extra) for (k in extra) u[k] = extra[k];
    return u;
  };

  /* ---------------------------------------------------------------- sky -- */
  Engine.prototype.buildSky = function () {
    var self = this;
    /* scattering LUT (equirect) — rendered once, the sun never moves */
    this.lutRT = new THREE.WebGLRenderTarget(512, 256, {
      type: THREE.HalfFloatType, minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, depthBuffer: false
    });
    this.lutMat = new THREE.ShaderMaterial({
      uniforms: {
        uSunDir: this.shared.uSunDir,
        uIntensity: { value: 2.6 }
      },
      vertexShader: POST.fsVert,
      fragmentShader: G.ATMO + '\n' + G.NOISE + '\n' + SH.skyLutFrag,
      depthTest: false, depthWrite: false
    });

    this.skyRT = new THREE.WebGLRenderTarget(512, 256, {
      type: THREE.HalfFloatType, minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter, depthBuffer: false
    });
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: this.u({
        uLut: { value: this.lutRT.texture },
        uInvVP: { value: new THREE.Matrix4() },
        uSkyTint: { value: new THREE.Color(1, 1, 1) },
        uCloudLit: { value: new THREE.Color(1.0, 0.92, 0.84) },
        uCloudDark: { value: new THREE.Color(0.34, 0.38, 0.50) },
        uCloudY: { value: CR.P.CLOUD_Y },
        uCloudCover: { value: 1.0 }
      }),
      vertexShader: SH.skyVert,
      fragmentShader: G.NOISE + '\n' + SH.skyFrag,
      depthTest: false, depthWrite: false
    });
    this.skyQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.lutMat);
    this.skyQuad.frustumCulled = false;
    this.skyScene = new THREE.Scene();
    this.skyScene.add(this.skyQuad);
    /* the visible sky lives in the main scene */
    this.skyMainQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.skyMat);
    this.skyMainQuad.frustumCulled = false;
    this.skyMainQuad.renderOrder = -1000;
    this.scene.add(this.skyMainQuad);
    this.skyCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  };

  Engine.prototype.renderSkyLut = function () {
    var r = this.renderer;
    var prev = r.getRenderTarget();
    /* the sky quad is shared between the LUT pass and the sky pass -
       it must carry the LUT material here, otherwise the LUT ends up
       rendered from itself (feedback) and the sky stops responding to
       any atmosphere change. */
    this.skyQuad.material = this.lutMat;
    r.setRenderTarget(this.lutRT);
    r.clear();
    r.render(this.skyScene, this.skyCam);
    r.setRenderTarget(prev);
  };

  /* ------------------------------------------------------------ terrain -- */
  Engine.prototype.buildTerrain = function () {
    var self = this;
    this.levels = [];
    var defs = this.quality === 'low' ? [
      { sp: 5.0, half: 78, bias: 0.00 },
      { sp: 16.0, half: 416, bias: 0.50 },
      { sp: 150.0, half: 7000, bias: 1.40 }
    ] : [
      { sp: 2.5, half: 76, bias: 0.00 },
      { sp: 10.0, half: 420, bias: 0.50 },
      { sp: 96.0, half: 7000, bias: 1.40 }
    ];
    defs.forEach(function (d) {
      var n = Math.round(d.half * 2 / d.sp) + 1;
      var pos = new Float32Array(n * n * 3);
      for (var j = 0; j < n; j++) {
        for (var i = 0; i < n; i++) {
          var k = (j * n + i) * 3;
          pos[k] = -d.half + i * d.sp;
          pos[k + 1] = 0;
          pos[k + 2] = -d.half + j * d.sp;
        }
      }
      var idx = [];
      for (var jj = 0; jj < n - 1; jj++) {
        for (var ii = 0; ii < n - 1; ii++) {
          var a = jj * n + ii, b = (jj + 1) * n + ii, c = (jj + 1) * n + ii + 1, dd = jj * n + ii + 1;
          /* CCW when seen from +Y so the surface faces the sky: with
             (a,dd,b) the winding normal was (0,-1,0) and every triangle
             was back-face culled - the slope was never drawn at all. */
          idx.push(a, b, dd, b, c, dd);
        }
      }
      var geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setIndex(idx);
      geo.boundingSphere = new THREE.Sphere(v3(0, 0, 0), d.half * 3);

      var mat = new THREE.ShaderMaterial({
        uniforms: self.u({ uOrigin: { value: new THREE.Vector2(0, 0) }, uYBias: { value: d.bias }, uDebug: { value: 0 } }),
        vertexShader: G.NOISE + '\n' + G.FIELD + '\n' + SH.terrainVert,
        fragmentShader: G.NOISE + '\n' + G.LIGHT + '\n' + SH.terrainFrag,
        side: THREE.FrontSide
      });
      var mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      mesh.renderOrder = -10 + self.levels.length;
      self.scene.add(mesh);

      var dmat = new THREE.ShaderMaterial({
        uniforms: {
          uOrigin: mat.uniforms.uOrigin, uYBias: mat.uniforms.uYBias,
          uLightVP: { value: new THREE.Matrix4() }
        },
        vertexShader: G.NOISE + '\n' + G.FIELD + '\n' + SH.depthVert,
        fragmentShader: SH.depthFrag,
        side: THREE.FrontSide
      });
      var dmesh = new THREE.Mesh(geo, dmat);
      dmesh.frustumCulled = false;
      dmesh.layers.set(3);
      self.shadowScene.add(dmesh);

      self.levels.push({ def: d, mesh: mesh, dmesh: dmesh, mat: mat, dmat: dmat, n: n });
    });
  };

  Engine.prototype.updateTerrainOrigin = function (p) {
    for (var i = 0; i < this.levels.length; i++) {
      var L = this.levels[i];
      var sp = L.def.sp;
      L.mat.uniforms.uOrigin.value.set(Math.round(p.x / sp) * sp, Math.round(p.z / sp) * sp);
    }
  };

  /* ------------------------------------------------------------- shadow -- */
  Engine.prototype.buildShadow = function () {
    var size = this.quality === 'low' ? 1024 : 2048;
    this.shadowRT = new THREE.WebGLRenderTarget(size, size, {
      minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter,
      format: THREE.RGBAFormat, depthBuffer: true, stencilBuffer: false
    });
    this.shared.uShadowMap.value = this.shadowRT.texture;
    this.shared.uShadowTexel.value.set(1 / size, 1 / size);
    this.shadowCam = new THREE.OrthographicCamera(-140, 140, 140, -140, 1, 1800);
    this.shadowScene = new THREE.Scene();
  };

  Engine.prototype.updateShadow = function (focus) {
    var d = this.shared.uSunDir.value;
    var cam = this.shadowCam;
    var R = 150;
    cam.left = -R; cam.right = R; cam.top = R; cam.bottom = -R;
    cam.near = 1; cam.far = 1500;
    var dist = 560;
    cam.position.set(focus.x + d.x * dist, focus.y + d.y * dist, focus.z + d.z * dist);
    cam.lookAt(focus.x, focus.y, focus.z);
    cam.updateMatrixWorld(true);
    cam.updateProjectionMatrix();
    this.shared.uShadowMat.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    var r = this.renderer;
    var i;
    for (i = 0; i < this.levels.length; i++) {
      this.levels[i].dmesh.material.uniforms.uLightVP.value.copy(this.shared.uShadowMat.value);
    }
    for (i = 0; i < this.props.length; i++) {
      this.props[i].dmesh.material.uniforms.uLightVP.value.copy(this.shared.uShadowMat.value);
    }
    /* three's clear() does not restore the depth write mask — the previous
       pass (post composite) leaves it off, so the depth buffer would never be
       cleared and every shadow test would fail. Force it back on. */
    if (r.state && r.state.buffers && r.state.buffers.depth) r.state.buffers.depth.setMask(true);
    else r.getContext().depthMask(true);
    r.setRenderTarget(this.shadowRT);
    r.setClearColor(0xffffff, 1);
    r.clear(true, true, false);
    cam.layers.set(3);
    r.render(this.shadowScene, cam);
    /* the skier casts its own shadow through a layer-limited override pass */
    if (this.skierDepthMat) {
      this.skierDepthMat.uniforms.uLightVP.value.copy(this.shared.uShadowMat.value);
      var prevAuto = r.autoClear; r.autoClear = false;
      this.scene.overrideMaterial = this.skierDepthMat;
      cam.layers.set(2);
      r.render(this.scene, cam);
      this.scene.overrideMaterial = null;
      r.autoClear = prevAuto;
    }
    r.setClearColor(0x000000, 1);
    r.setRenderTarget(null);
  };

  /* -------------------------------------------------------------- props -- */
  function colorAttr(geo, r, g, b) {
    var n = geo.attributes.position.count;
    var arr = new Float32Array(n * 3);
    for (var i = 0; i < n; i++) { arr[i * 3] = r; arr[i * 3 + 1] = g; arr[i * 3 + 2] = b; }
    geo.setAttribute('aColor', new THREE.BufferAttribute(arr, 3));
    return geo;
  }

  function firTree(seed) {
    var rnd = (function (a) { return function () { a = (a * 16807) % 2147483647; return a / 2147483647; }; })(seed);
    var pos = [], nor = [], col = [], idx = [];
    function push(p, n, c) { pos.push(p[0], p[1], p[2]); nor.push(n[0], n[1], n[2]); col.push(c[0], c[1], c[2]); return pos.length / 3 - 1; }
    var VC = 0;
    /* trunk */
    var seg = 6, tr = 0.13, th = 1.5;
    for (var i = 0; i < seg; i++) {
      var a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
      var p0 = [Math.cos(a0) * tr, 0, Math.sin(a0) * tr];
      var p1 = [Math.cos(a1) * tr, 0, Math.sin(a1) * tr];
      var q0 = [p0[0], th, p0[2]], q1 = [p1[0], th, p1[2]];
      var nx = Math.cos((a0 + a1) / 2), nz = Math.sin((a0 + a1) / 2);
      var c = [0.13, 0.10, 0.08];
      var i0 = push(p0, [nx, 0.2, nz], c), i1 = push(p1, [nx, 0.2, nz], c);
      var i2 = push(q1, [nx, 0.2, nz], c), i3 = push(q0, [nx, 0.2, nz], c);
      idx.push(i0, i2, i1, i0, i3, i2);
    }
    /* foliage: stacked cones with a jagged rim */
    var layers = 6, base = 0.9, top = 7.4;
    for (var L = 0; L < layers; L++) {
      var t = L / (layers - 1);
      var y0 = base + (top - base) * t;
      var y1 = y0 + (top - base) / layers * 1.55;
      var r0 = 1.85 * (1 - t * 0.78) * (0.85 + rnd() * 0.3);
      var r1 = r0 * 0.12;
      var s = 8;
      var ring = [];
      for (var s2 = 0; s2 < s; s2++) {
        var ang = s2 / s * Math.PI * 2;
        var jag = 0.62 + rnd() * 0.55;
        var rr = r0 * jag;
        var nx2 = Math.cos(ang), nz2 = Math.sin(ang);
        var cc = [0.055 + 0.03 * rnd(), 0.115 + 0.05 * rnd(), 0.075];
        var vi = push([nx2 * rr, y0, nz2 * rr], [nx2 * 0.6, 0.5, nz2 * 0.6], cc);
        ring.push(vi);
      }
      var apex = push([0, y1, 0], [0, 1, 0], [0.07, 0.14, 0.09]);
      for (var s3 = 0; s3 < s; s3++) {
        var a = ring[s3], b = ring[(s3 + 1) % s];
        idx.push(a, b, apex);
      }
      /* underside skirt so the cone is not hollow from below */
      var u0 = push([0, y0 - 0.25, 0], [0, -1, 0], [0.03, 0.07, 0.05]);
      for (var s4 = 0; s4 < s; s4++) idx.push(u0, ring[(s4 + 1) % s], ring[s4]);
      VC++;
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(new Float32Array(col), 3));
    geo.setIndex(idx);
    geo.computeBoundingSphere();
    return geo;
  }

  function rockGeo(seed) {
    var g = new THREE.IcosahedronGeometry(1, 1);
    var p = g.attributes.position;
    var rnd = (function (a) { return function () { a = (a * 16807) % 2147483647; return a / 2147483647; }; })(seed);
    for (var i = 0; i < p.count; i++) {
      var s = 0.62 + rnd() * 0.6;
      p.setXYZ(i, p.getX(i) * s * 1.4, p.getY(i) * s * 0.7, p.getZ(i) * s * 1.2);
    }
    g.computeVertexNormals();
    colorAttr(g, 0.085, 0.082, 0.080);
    return g;
  }

  Engine.prototype.buildProps = function () {
    var self = this;
    this.props = [];
    var variants = [firTree(12345), firTree(777), firTree(4242)];
    variants.forEach(function (g, vi) {
      var mat = new THREE.ShaderMaterial({
        uniforms: self.u({ uSnowOn: { value: 1 }, uRough: { value: 0.62 }, uWind: { value: 0.035 } }),
        vertexShader: G.NOISE + '\n' + G.LIGHT + '\n' + SH.propVert,
        fragmentShader: G.NOISE + '\n' + G.LIGHT + '\n' + SH.propFrag
      });
      var MAX = self.quality === 'low' ? 700 : 1500;
      var mesh = new THREE.InstancedMesh(g, mat, MAX);
      mesh.frustumCulled = false;
      mesh.count = 0;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      self.scene.add(mesh);
      var dmat = new THREE.ShaderMaterial({
        uniforms: { uLightVP: { value: new THREE.Matrix4() } },
        vertexShader: SH.propDepthVert,
        fragmentShader: SH.depthFrag,
        side: THREE.DoubleSide
      });
      var dmesh = new THREE.InstancedMesh(g, dmat, MAX);
      dmesh.frustumCulled = false;
      dmesh.count = 0;
      dmesh.instanceMatrix = mesh.instanceMatrix;
      dmesh.layers.set(3);
      self.shadowScene.add(dmesh);
      self.props.push({ mesh: mesh, dmesh: dmesh, kind: 'tree', variant: vi, MAX: MAX });
    });
    /* rocks */
    var rmat = new THREE.ShaderMaterial({
      uniforms: this.u({ uSnowOn: { value: 0.55 }, uRough: { value: 0.85 } }),
      vertexShader: G.NOISE + '\n' + G.LIGHT + '\n' + SH.propVert,
      fragmentShader: G.NOISE + '\n' + G.LIGHT + '\n' + SH.propFrag
    });
    var rmesh = new THREE.InstancedMesh(rockGeo(999), rmat, 320);
    rmesh.frustumCulled = false;
    rmesh.count = 0;
    rmesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.scene.add(rmesh);
    var rdmat = new THREE.ShaderMaterial({
      uniforms: { uLightVP: { value: new THREE.Matrix4() } },
      vertexShader: SH.propDepthVert, fragmentShader: SH.depthFrag, side: THREE.DoubleSide
    });
    var rdmesh = new THREE.InstancedMesh(rmesh.geometry, rdmat, 320);
    rdmesh.frustumCulled = false; rdmesh.count = 0;
    rdmesh.instanceMatrix = rmesh.instanceMatrix;
    rdmesh.layers.set(3);
    this.shadowScene.add(rdmesh);
    this.props.push({ mesh: rmesh, dmesh: rdmesh, kind: 'rock', variant: 0, MAX: 320 });
    this.treeList = [];
    this._propAnchor = new THREE.Vector3(1e9, 0, 1e9);
  };

  Engine.prototype.updateProps = function (p) {
    if (p.distanceTo(this._propAnchor) < 18) return;
    this._propAnchor.copy(p);
    var self = this;
    var cell = 26, R = 330;
    var cx0 = Math.floor((p.x - R) / cell), cx1 = Math.floor((p.x + R) / cell);
    var cz0 = Math.floor((p.z - R) / cell), cz1 = Math.floor((p.z + R) / cell);
    var counts = [0, 0, 0], rcount = 0;
    var m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), t = new THREE.Vector3();
    var trees = this.treeList; trees.length = 0;
    for (var cz = cz0; cz <= cz1; cz++) {
      for (var cx = cx0; cx <= cx1; cx++) {
        var h0 = CR.hash2i(cx, cz);
        var h1 = CR.hash2i(cx, cz + 7777);
        var h2 = CR.hash2i(cx + 3333, cz);
        if (h0 > 0.44) {
          var px = cx * cell + h1 * cell;
          var pz = cz * cell + h2 * cell;
          var dx = px - CR.valleyCentre(pz);
          var W = CR.valleyWidth(pz);
          var tt = Math.abs(dx) / W;
          if (tt < 0.10 || tt > 1.80) continue;
          var nrm = CR.normal(px, pz, {});
          if (nrm.y < 0.62) continue;
          var hh = CR.height(px, pz);
          var rel = hh - CR.courseHeight(pz);
          if (rel > 165) continue;                    // tree line
          if (rel < -130) continue;
          var vi = (h0 * 7) % 3 | 0;
          if (counts[vi] >= self.props[vi].MAX) continue;
          var sc = 0.80 + h2 * 1.05;
          s.set(sc, sc * (0.85 + h1 * 0.5), sc);
          t.set(px, hh - 0.2, pz);
          q.setFromAxisAngle(v3(0, 1, 0), h1 * 6.28);
          m.compose(t, q, s);
          self.props[vi].mesh.setMatrixAt(counts[vi]++, m);
          trees.push(px, pz);
        } else if (h0 < 0.09) {
          var qx = cx * cell + h2 * cell;
          var qz = cz * cell + h1 * cell;
          var qn = CR.normal(qx, qz, {});
          if (qn.y > 0.66) continue;
          if (Math.abs(qx - CR.valleyCentre(qz)) < 40) continue;
          var qh = CR.height(qx, qz);
          var sc2 = 0.9 + h1 * 3.4;
          s.set(sc2, sc2 * 0.8, sc2 * 0.9);
          t.set(qx, qh - sc2 * 0.35, qz);
          q.setFromAxisAngle(v3(0, 1, 0), h2 * 6.28);
          m.compose(t, q, s);
          var rp = self.props[3];
          if (rcount < rp.MAX) rp.mesh.setMatrixAt(rcount++, m);
        }
      }
    }
    for (var i = 0; i < 3; i++) {
      this.props[i].mesh.count = counts[i];
      this.props[i].mesh.instanceMatrix.needsUpdate = true;
      this.props[i].dmesh.count = counts[i];
    }
    this.props[3].mesh.count = rcount;
    this.props[3].mesh.instanceMatrix.needsUpdate = true;
    this.props[3].dmesh.count = rcount;
  };

  CR.Engine = Engine;
  CR.v3 = v3;
})();
