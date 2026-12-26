/* Cloud Ridge Descent — 画质修复层。须在 45-engine-fx.js 之后加载。?hd=0 可关闭做对比 */
(function () {
  'use strict';
  if (/[?&]hd=0/.test(location.search)) return;
  var CR = window.CR, T = window.THREE, P = CR.Engine.prototype;
  function patch(o, k, from, to) {
    if (o[k].indexOf(from) < 0) console.warn('[hd] 未匹配', k, from);
    o[k] = o[k].replace(from, to);
  }

  /* 远景少一点灰雾，云更细 */
  patch(CR.GLSL, 'LIGHT', '0.00026', '0.00015');
  patch(CR.SH, 'skyFrag', 'fbm(q, 4)', 'fbm(q, 6)');

  /* 雪面：冷色阴影 + 近处细碎闪光 */
  var fog = 'col = applyFog(col, vWorld, uCamPos);';
  patch(CR.SH, 'terrainFrag', fog, [
    'col *= mix(vec3(1.0), vec3(0.80,0.91,1.20), (1.0-shadow)*(1.0-rock));',
    'ivec2 c = ivec2(floor(vWorld.xz*14.0));',
    'vec3 gn = normalize(N + (vec3(hash2i(c.x,c.y), 0.5, hash2i(c.y+31,c.x)) - 0.5)*0.9);',
    'float sp = pow(max(dot(gn, normalize(uSunDir+V)),0.0), 500.0);',
    'col += uSunColor*sp*shadow*(1.0-rock)*(1.0-smoothstep(0.03,0.12,pxF))*1.6;',
    fog
  ].join('\n'));

  /* 后期：减弱色散和径向模糊，加轻度锐化 */
  patch(CR.POST, 'compositeFrag', '(0.0012 + uSpeed*0.0055)', '(0.0003 + uSpeed*0.002)');
  patch(CR.POST, 'compositeFrag', 'uSpeed * 0.16', 'uSpeed * 0.07');
  var bloom = 'col += texture2D(uBloom, uv).rgb * uBloomAmt;';
  patch(CR.POST, 'compositeFrag', bloom, [
    'vec2 o = 1.0/uResolution;',
    'vec3 nb = (texture2D(uScene,uv+vec2(o.x,0.0)).rgb + texture2D(uScene,uv-vec2(o.x,0.0)).rgb',
    '  + texture2D(uScene,uv+vec2(0.0,o.y)).rgb + texture2D(uScene,uv-vec2(0.0,o.y)).rgb)*0.25;',
    'col += clamp((texture2D(uScene,uv).rgb - nb)*0.4, -0.12, 0.12)*(1.0-uSpeed);',
    bloom
  ].join('\n'));

  /* 分辨率 */
  var resize = P.resize;
  P.resize = function (w, h, scale) {
    resize.call(this, w, h, scale || (this.quality === 'low' ? 0.6 : this.mobile ? 0.85 : 1));
    var r = this.compMat.uniforms.uResolution.value;
    this.skyRT.setSize(Math.floor(r.x * 0.75), Math.floor(r.y * 0.75));
    this.compMat.uniforms.uGrain.value = 0.007;
  };

  /* 冷杉：多层下垂枝条，面朝外 */
  function fir(seed) {
    var pos = [], nor = [], col = [], idx = [], a = seed;
    function rnd() { a = (a * 16807) % 2147483647; return a / 2147483647; }
    function v(x, y, z, nx, ny, nz, c) {
      pos.push(x, y, z); nor.push(nx, ny, nz); col.push(c[0], c[1], c[2]);
      return pos.length / 3 - 1;
    }
    var S = 22, L = 13, i, l;
    function cone(y, top, r, jag, lo, hi) {
      var ring = [], tip = v(0, top, 0, 0, 0.8, 0, hi), under = v(0, y + 0.1, 0, 0, -1, 0, [0.015, 0.03, 0.025]);
      var turn = rnd() * 6.28;
      for (i = 0; i < S; i++) {
        var g = turn + i / S * 6.2832, k = 1 - jag * ((i % 2) * 0.8 + rnd() * 0.5);
        var cx = Math.cos(g), cz = Math.sin(g);
        ring.push(v(cx * r * k, y - 0.56 * k * jag + rnd() * 0.12, cz * r * k, cx * 0.9, 0.42, cz * 0.9, lo));
      }
      for (i = 0; i < S; i++) {
        var p = ring[i], q = ring[(i + 1) % S];
        idx.push(p, tip, q, under, p, q);
      }
    }
    cone(0, 6, 0.17, 0, [0.07, 0.045, 0.03], [0.07, 0.045, 0.03]);
    for (l = 0; l < L; l++) {
      var t = l / (L - 1), y = 1.0 + 5.9 * t;
      var s = 0.85 + rnd() * 0.3;
      cone(y, y + 1.05 - t * 0.2, (1.9 - 1.6 * t) * s, 0.36,
        [0.04 * s, 0.095 * s, 0.07 * s], [0.018, 0.042, 0.035]);
    }
    var geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    geo.setAttribute('aColor', new T.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    return geo;
  }

  /* 石头：按位置扰动，顶点不再裂开 */
  function rock() {
    var g = new T.IcosahedronGeometry(1, 3), p = g.attributes.position, v = new T.Vector3();
    for (var i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      v.multiplyScalar(1 + 0.22 * Math.sin(v.x * 3.1 + v.y * 1.7) * Math.sin(v.z * 2.7 - v.y * 2.2)
        + 0.09 * Math.sin(v.x * 7.3 + v.z * 5.9 + v.y * 6.1));
      p.setXYZ(i, v.x * 1.4, v.y * 0.7, v.z * 1.2);
    }
    g.computeVertexNormals();
    return CR.tint(g, [0.085, 0.082, 0.08]);
  }

  var props = P.buildProps;
  P.buildProps = function () {
    props.call(this);
    var geos = [fir(12345), fir(777), fir(4242), rock()];
    this.props.forEach(function (o, i) { o.mesh.geometry = o.dmesh.geometry = geos[i]; });
  };

  /* 滑雪者：方盒改圆角 */
  var skier = P.buildSkier;
  P.buildSkier = function () {
    skier.call(this);
    this.skier.root.traverse(function (m) {
      if (!m.isMesh || m.geometry.type !== 'BoxGeometry') return;
      var d = m.geometry.parameters, min = Math.min(d.width, d.height, d.depth);
      if (min < 0.05) return;
      var c = m.geometry.attributes.aColor.array, r = min * 0.46;
      var h = new T.Vector3(d.width / 2 - r, d.height / 2 - r, d.depth / 2 - r);
      var g = new T.BoxGeometry(d.width, d.height, d.depth, 8, 8, 8);
      var p = g.attributes.position, n = g.attributes.normal;
      var v = new T.Vector3(), q = new T.Vector3();
      for (var i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i);
        q.copy(v).clamp(h.clone().negate(), h);
        v.sub(q).normalize();
        n.setXYZ(i, v.x, v.y, v.z);
        v.multiplyScalar(r).add(q);
        p.setXYZ(i, v.x, v.y, v.z);
      }
      m.geometry = CR.tint(g, [c[0], c[1], c[2]]);
    });
  };
})();
