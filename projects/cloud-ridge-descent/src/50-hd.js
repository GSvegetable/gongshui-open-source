/* Cloud Ridge Descent — 画质层。在 45-engine-fx.js 之后加载，?hd=0 关闭 */
(function () {
  'use strict';
  if (/[?&]hd=0/.test(location.search)) return;
  var CR = window.CR, T = window.THREE, P = CR.Engine.prototype, SH = CR.SH;
  function patch(o, k, from, to) {
    if (o[k].indexOf(from) < 0) console.warn('[hd] 未匹配', k, from);
    o[k] = o[k].replace(from, to);
  }
  function wrap(o, k, fn) { var f = o[k]; o[k] = function () { return fn.call(this, f, arguments); }; }

  /* 光影：原阴影偏移约 2.4 米，人物影子几乎全丢 */
  patch(CR.GLSL, 'LIGHT', 'float bias = 0.0016;', 'float bias = 0.00035;');
  patch(CR.GLSL, 'LIGHT', '0.00026', '0.00015');
  /* 非实例模型的法线原来在视图空间，光照会随镜头乱变 */
  patch(SH, 'propVert', 'nrm = normalize(normalMatrix * normal);', 'nrm = normalize(mat3(modelMatrix) * normal);');

  /* 雪面：解析法线的风成雪纹，取代会出方块噪点的屏幕导数凹凸 */
  patch(SH, 'terrainFrag', 'void main(){', [
    'float snowH(vec2 p){ vec2 q = vec2(p.x+p.y*0.3, p.y-p.x*0.3);',
    '  return pnoise(q*0.11)*0.75 + pnoise(q*vec2(0.55,0.14))*0.17 + pnoise(q*vec2(1.9,0.6))*0.025; }',
    'void main(){'
  ].join('\n'));
  patch(SH, 'terrainFrag', 'N = bumpNormal(N, vWorld, micro + sastrugi + relief, 0.30*(1.0-rock)*(1.0-rock));', [
    'float e = max(0.12, pxF*1.5); float h0 = snowH(vWorld.xz);',
    'vec2 gr = vec2(snowH(vWorld.xz+vec2(e,0.0))-h0, snowH(vWorld.xz+vec2(0.0,e))-h0)/e;',
    'N = normalize(N - vec3(gr.x,0.0,gr.y)*(1.0-rock)*(1.0-smoothstep(0.2,0.55,pxF)));'
  ].join('\n'));
  var fog = 'col = applyFog(col, vWorld, uCamPos);';
  patch(SH, 'terrainFrag', fog, [
    'col *= mix(vec3(1.0), vec3(0.74,0.88,1.25), (1.0-shadow)*(1.0-rock));',
    'ivec2 c = ivec2(floor(vWorld.xz*14.0));',
    'vec3 gn = normalize(N + (vec3(hash2i(c.x,c.y),0.5,hash2i(c.y+31,c.x))-0.5)*0.9);',
    'col += uSunColor*pow(max(dot(gn,normalize(uSunDir+V)),0.0),500.0)*shadow*(1.0-rock)*(1.0-smoothstep(0.03,0.12,pxF))*1.6;',
    fog
  ].join('\n'));

  /* 云海：有起伏的体积云顶，按高度场步进并受光 */
  patch(SH, 'skyFrag', 'void main(){', [
    'float cH(vec2 p){ vec2 q = p*0.0009 + vec2(uTime*0.006,0.0);',
    '  float cover = smoothstep(0.2,0.8,pnoise(q*0.31)*0.5+0.5);',
    '  return (abs(pnoise(q))*0.62 + abs(pnoise(q*2.7))*0.27 + abs(pnoise(q*6.3))*0.11)*cover*520.0; }',
    'void main(){'
  ].join('\n'));
  patch(SH, 'skyFrag', 'if(rd.y < -0.0025){', [
    'if(rd.y < -0.0025){',
    ' float t = (uCloudY+300.0-uCamPos.y)/rd.y;',
    ' float stp = -300.0/rd.y/14.0;',
    ' if(t > 0.0){',
    '  for(int i=0;i<14;i++){ t += stp; vec3 s = uCamPos+rd*t; if(s.y-uCloudY < cH(s.xz)) break; }',
    '  vec2 q = uCamPos.xz+rd.xz*t; float h = cH(q);',
    '  vec3 n = normalize(vec3(h-cH(q+vec2(60.0,0.0)), 48.0, h-cH(q+vec2(0.0,60.0))));',
    '  float d = clamp(dot(n,uSunDir)*0.5+0.5, 0.0, 1.0);',
    '  vec3 cc = mix(uCloudDark, uCloudLit, d*d*(0.35+0.65*clamp(h/220.0,0.0,1.0)));',
    '  cc += uSunColor*0.14*pow(max(dot(rd,uSunDir),0.0),6.0);',
    '  col = mix(col, cc, exp(-t*0.000028));',
    ' }',
    '}',
    'if(false){'
  ].join('\n'));

  /* 雪雾：细小、不规则、受光的雪团，取代灰色大圆斑 */
  SH.partVert = [
    'attribute float aBirth; attribute float aLife; attribute float aSize; attribute float aSeed;',
    'varying float vAlpha; varying float vSeed;',
    'void main(){',
    '  float t = (uTime-aBirth)/aLife;',
    '  vAlpha = (t<0.0||t>1.0) ? 0.0 : (1.0-t)*smoothstep(0.0,0.08,t);',
    '  vSeed = aSeed;',
    '  vec4 mv = modelViewMatrix*vec4(position,1.0);',
    '  gl_PointSize = clamp(aSize*0.008*(0.6+1.4*t)*projectionMatrix[1][1]*550.0/max(-mv.z,1.0), 1.0, 56.0);',
    '  gl_Position = projectionMatrix*mv;',
    '}'
  ].join('\n');
  SH.partFrag = [
    'varying float vAlpha; varying float vSeed;',
    'void main(){',
    '  vec2 c = gl_PointCoord-0.5; float g = atan(c.y,c.x+1e-5); float s = vSeed*40.0;',
    '  float r = length(c)*(1.0 + 0.3*sin(g*3.0+s) + 0.2*sin(g*7.0+s*2.0));',
    '  float a = smoothstep(0.5,0.08,r)*vAlpha*0.7;',
    '  if(a<0.01) discard;',
    '  gl_FragColor = vec4(mix(vec3(0.7,0.95,1.5), vec3(2.8,2.5,2.1), clamp(0.6-c.y-c.x*0.3,0.0,1.0)), a);',
    '}'
  ].join('\n');
  wrap(P, 'spawnSpray', function (f, a) { a[6] *= 5; a[7] *= 0.6; f.apply(this, a); });

  /* 后期 */
  patch(CR.POST, 'compositeFrag', '(0.0012 + uSpeed*0.0055)', '(0.0002 + uSpeed*0.0012)');
  patch(CR.POST, 'compositeFrag', 'uSpeed * 0.16', 'uSpeed * 0.06');
  var bloom = 'col += texture2D(uBloom, uv).rgb * uBloomAmt;';
  patch(CR.POST, 'compositeFrag', bloom, [
    'vec2 o = 1.0/uResolution;',
    'vec3 nb = (texture2D(uScene,uv+vec2(o.x,0.0)).rgb + texture2D(uScene,uv-vec2(o.x,0.0)).rgb',
    ' + texture2D(uScene,uv+vec2(0.0,o.y)).rgb + texture2D(uScene,uv-vec2(0.0,o.y)).rgb)*0.25;',
    'col += clamp((texture2D(uScene,uv).rgb-nb)*0.25, -0.1, 0.1);',
    bloom
  ].join('\n'));

  wrap(P, 'resize', function (f, a) {
    f.call(this, a[0], a[1], a[2] || (this.quality === 'low' ? 0.6 : this.mobile ? 0.82 : 1));
    var r = this.compMat.uniforms.uResolution.value;
    this.skyRT.setSize(Math.floor(r.x*0.6), Math.floor(r.y*0.6));
    this.compMat.uniforms.uGrain.value = 0.006;
  });
  wrap(P, 'buildShadow', function (f) {
    f.call(this);
    if (this.quality !== 'low') { this.shadowRT.setSize(4096, 4096); this.shared.uShadowTexel.value.set(1/4096, 1/4096); }
    wrap(this.shadowCam, 'updateProjectionMatrix', function (g) {
      this.left = this.bottom = -130; this.right = this.top = 130; g.call(this);
    });
  });
  wrap(P, 'render', function (f, a) {
    this.shared.uSunColor.value.setRGB(4.6, 3.5, 2.45);
    this.shared.uSkyColor.value.setRGB(0.17, 0.27, 0.56);
    f.apply(this, a);
  });

  /* 冷杉：逐根建模的下垂枝条，枝上有独立的积雪层 */
  function fir(seed) {
    var pos = [], nor = [], col = [], idx = [], a = seed, i, j, k, m;
    function rnd() { a = (a*16807) % 2147483647; return a / 2147483647; }
    function v(x, y, z, nx, ny, nz, c) { pos.push(x,y,z); nor.push(nx,ny,nz); col.push(c[0],c[1],c[2]); return pos.length/3-1; }
    function quad(p, q) { idx.push(p, q, p+1, p+1, q, q+1); }
    var bark = [0.055,0.033,0.022];
    for (i = 0; i <= 8; i++) {
      var g = i/8*6.2832, cx = Math.cos(g), cz = Math.sin(g);
      v(cx*0.2, 0, cz*0.2, cx, 0.1, cz, bark); v(cx*0.02, 7.8, cz*0.02, cx, 0.1, cz, bark);
      if (i) idx.push(i*2-2, i*2-1, i*2, i*2, i*2-1, i*2+1);
    }
    var N = 48;
    for (k = 0; k < N; k++) {
      var t = k/N, y = 1.0 + 6.7*t, an = k*2.39996 + rnd()*0.6;
      var len = (2.3*(1-t)+0.3)*(0.75+rnd()*0.45), dx = Math.cos(an), dz = Math.sin(an), sx = -dz, sz = dx;
      var thick = len*(0.05+rnd()*0.06), green = [], snow = [];
      for (j = 0; j <= 5; j++) {
        var u = j/5, r = len*u, yy = y - len*(0.62*u - 0.34*u*u);
        var w = j === 5 ? 0 : len*0.3*Math.sin(3.1416*(u*0.82+0.12))*(j % 2 ? 1.15 : 0.6);
        var hump = Math.sin(3.1416*u)*thick;
        var gc = [0.012+0.03*u, 0.035+0.075*u, 0.026+0.04*u], sc = [0.74,0.8,0.92];
        green.push(pos.length/3); snow.push(pos.length/3 + 3);
        for (m = -1; m <= 1; m++) v(dx*r+sx*w*m, yy - Math.abs(m)*w*0.35, dz*r+sz*w*m, dx*0.3+sx*0.45*m, 0.8, dz*0.3+sz*0.45*m, gc);
        for (m = -1; m <= 1; m++) v(dx*r+sx*w*0.55*m, yy + 0.02 + (m ? -w*0.12 : hump), dz*r+sz*w*0.55*m, dx*0.2+sx*0.75*m, 0.65, dz*0.2+sz*0.75*m, sc);
        if (j) [green, snow].forEach(function (rows) { quad(rows[j-1], rows[j]); quad(rows[j-1]+1, rows[j]+1); });
      }
    }
    var geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    geo.setAttribute('aColor', new T.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    return geo;
  }
  function rock() {
    var g = new T.IcosahedronGeometry(1, 3), p = g.attributes.position, v = new T.Vector3();
    for (var i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      v.multiplyScalar(1 + 0.22*Math.sin(v.x*3.1+v.y*1.7)*Math.sin(v.z*2.7-v.y*2.2) + 0.09*Math.sin(v.x*7.3+v.z*5.9+v.y*6.1));
      p.setXYZ(i, v.x*1.4, v.y*0.7, v.z*1.2);
    }
    g.computeVertexNormals();
    return CR.tint(g, [0.085,0.082,0.08]);
  }
  wrap(P, 'buildProps', function (f) {
    f.call(this);
    var geos = [fir(12345), fir(777), fir(4242), rock()];
    this.props.forEach(function (o, i) {
      o.mesh.geometry = o.dmesh.geometry = geos[i];
      if (i < 3) { o.mesh.material.side = T.DoubleSide; o.mesh.material.uniforms.uSnowOn.value = 0; }
    });
  });

  /* 滑雪者：胶囊四肢、羽绒服躯干、圆润装备 */
  wrap(P, 'buildSkier', function (f) {
    f.call(this);
    this.skier.root.traverse(function (o) {
      if (!o.isMesh || o.geometry.type !== 'BoxGeometry') return;
      var d = o.geometry.parameters, c = o.geometry.attributes.aColor.array, g;
      if (Math.min(d.width, d.height, d.depth) < 0.05) return;
      if (d.width > 0.4 && d.height > 0.4) { g = new T.CapsuleGeometry(0.2, 0.24, 8, 20); g.scale(1.18, 0.98, 0.8); }
      else if (d.height >= 0.28 && d.width < 0.2) g = new T.CapsuleGeometry(d.width*0.62, d.height-d.width*0.5, 6, 16);
      else {
        g = new T.SphereGeometry(0.5, 20, 14);
        var p = g.attributes.position, s = [d.width, d.height, d.depth];
        for (var i = 0; i < p.array.length; i++) p.array[i] = Math.sign(p.array[i])*Math.sqrt(Math.abs(p.array[i])*2)*0.5*s[i % 3];
        g.computeVertexNormals();
      }
      o.geometry = CR.tint(g, [c[0], c[1], c[2]]);
    });
  });

  /* 镜头拉近，让人物看得清 */
  document.addEventListener('DOMContentLoaded', function () {
    wrap(CR.Game.prototype, 'updateCamera', function (f, a) {
      f.apply(this, a);
      var p = this.S.pos;
      this.engine.camera.position.lerp(new T.Vector3(p.x, p.y+1.7, p.z), 0.28);
    });
  });
})();
