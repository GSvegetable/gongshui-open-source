/* ===========================================================================
   糸守湖 v3 — 真实地理数据驱动
   地形: Mapzen terrarium DEM (真实諏訪盆地)
   地表: Bing 航拍真彩色 (真实)
   建筑: 真实影像中提取的屋顶轮廓 + 真实屋顶色
   渲染: three.js WebGL2 + 自研天空/水面 shader + UnrealBloom
   ========================================================================= */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const Q = new URLSearchParams(location.search);
const PLATE = Q.get('plate') || 'dusk';
const W = parseInt(Q.get('w') || '1600', 10);
const H = parseInt(Q.get('h') || '900', 10);
const MAXB = parseInt(Q.get('maxb') || '0', 10);
const SEGD = parseInt(Q.get('segd') || '1', 10);
const BLOOM = Q.get('bloom') !== '0';

async function loadF32(url, w, h) {
  const buf = await (await fetch(url)).arrayBuffer();
  return { data: new Float32Array(buf), shape: [h, w] };
}


const SKY_GLSL = [
  'uniform vec3 uZenith,uHorizon,uMid,uSunColor,uGround,uSunDir,uHorizonCool;',
  'uniform float uSunInt,uHaze,uCloud;',
  'float h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
  'float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);',
  ' return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}',
  'float fbm5(vec2 p){float a=0.5,s=0.0;',
  ' for(int i=0;i<5;i++){ s+=a*vnoise(p); p=p*2.07+vec2(1.3,-0.7); a*=0.5; }',
  ' return s;}',
  'float cloudLayer(vec3 d,float H,float scale,float stretch,float sharp){',
  ' if(d.y<0.02) return 0.0;',
  ' vec2 p=d.xz*(H/d.y)*scale; p.x*=stretch;',
  ' float n=fbm5(p);',
  ' return smoothstep(sharp,sharp+0.20,n);}',
  'vec3 skyColor(vec3 d){',
 ' d=normalize(d);',
 ' float h=d.y;',
 ' vec2 dh=normalize(d.xz+vec2(1e-5));',
 ' vec2 sh=normalize(uSunDir.xz+vec2(1e-5));',
 ' float warm=pow(max(dot(dh,sh),0.0),14.0);',
 ' float t=clamp(h*1.10+0.03,-1.0,1.0);',
 ' float k=pow(max(t,0.0),0.50);',
 ' vec3 col=mix(uHorizonCool,uMid,smoothstep(0.0,0.16,k));',
 ' col=mix(col,uZenith,smoothstep(0.14,0.90,k));',
 ' float band=exp(-max(h,0.0)*6.5);',
 ' float g=clamp(warm*band*1.55,0.0,1.0);',
 ' col=mix(col,uHorizon,g*0.86);',
 ' float c1=cloudLayer(d,0.34,1.55,3.2,0.47);',
 ' float c2=cloudLayer(d,1.05,0.80,5.5,0.54);',
 ' float ca=clamp(c1*0.62+c2*0.72,0.0,1.0)*uCloud;',
 ' vec3 cloudDark=mix(uHorizonCool*0.40,uZenith*0.85,0.55);',
 ' vec3 cloudLit=mix(uHorizonCool*1.25,uSunColor*0.70,pow(warm,0.45));',
 ' vec3 cc=mix(cloudDark,cloudLit,0.18+0.82*warm);',
 ' col=mix(col,cc,ca*0.46);',
 ' float cosA=dot(d,normalize(uSunDir));',
 ' col+=uSunColor*(pow(max(cosA,0.0),40.0)*0.60+pow(max(cosA,0.0),6.0)*0.14)*uHaze;',
 ' col+=uSunColor*smoothstep(0.99962,0.99988,cosA)*uSunInt;',
 ' if(t<0.0) col=mix(col,uGround,smoothstep(0.0,0.22,-t));',
 ' return col; }',
].join('\n');

// ------------------------------------------------------------------- sky
function makeSky(sunDir, o) {
  o = Object.assign({
    zenith: new THREE.Color(0x08122c), horizon: new THREE.Color(0xd98a55),
    mid: new THREE.Color(0x27467a), sunColor: new THREE.Color(0xffb474),
    sunInt: 12.0, haze: 0.6, ground: new THREE.Color(0x090c14),
    horizonCool: new THREE.Color(0x7d8fb0), cloud: 1.0,
  }, o);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uZenith: { value: new THREE.Color(o.zenith) },
      uHorizon: { value: new THREE.Color(o.horizon) },
      uMid: { value: new THREE.Color(o.mid) },
      uSunColor: { value: new THREE.Color(o.sunColor) },
      uSunDir: { value: sunDir.clone().normalize() }, uSunInt: { value: o.sunInt },
      uHaze: { value: o.haze }, uGround: { value: new THREE.Color(o.ground) },
      uHorizonCool: { value: new THREE.Color(o.horizonCool) },
      uCloud: { value: Q.get('noc') ? 0 : o.cloud },
    },
    vertexShader: [
      'varying vec3 vDir;',
      'void main(){ vDir = normalize(position);',
      ' gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);',
      ' gl_Position.z = gl_Position.w; }'].join('\n'),
    fragmentShader: [
      'precision highp float;',
      'varying vec3 vDir;',
      SKY_GLSL,
      'void main(){',
      ' vec3 col = skyColor(vDir);',
      ' gl_FragColor = vec4(col,1.0); }'].join('\n'),
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), mat);
  m.frustumCulled = false; m.renderOrder = -1000;
  return m;
}

// ----------------------------------------------------------------- water
function makeWater(poly, o) {
  o = Object.assign({
    deep: new THREE.Color(0x08101c), shallow: new THREE.Color(0x14324c),
    sun: new THREE.Color(0xffc27c), ripple: 0.05, spec: 3.0, opacity: 0.99,
    horizonCool: new THREE.Color(0x7d8fb0), cloud: 1.0, sunInt: 9.0, haze: 0.6,
  }, o);
  const pts = poly.map(p => new THREE.Vector2(p[0], -p[1]));
  const contour = pts.map(p => p.clone());
  let faces = [];
  try { faces = THREE.ShapeUtils.triangulateShape(contour, []); } catch (e) { faces = []; }
  const pos = new Float32Array(contour.length * 3);
  for (let i = 0; i < contour.length; i++) {
    pos[i * 3] = contour[i].x; pos[i * 3 + 1] = 0; pos[i * 3 + 2] = contour[i].y;
  }
  const idx = [];
  for (const f of faces) idx.push(f[0], f[1], f[2]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();

  const mat = new THREE.ShaderMaterial({
    transparent: true, fog: false, side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uDeep: { value: new THREE.Color(o.deep) },
      uShallow: { value: new THREE.Color(o.shallow) },
      uSun: { value: new THREE.Color(o.sun) },
      uSunDir: { value: o.sunDir.clone().normalize() },
      uRipple: { value: o.ripple }, uSpec: { value: o.spec },
      uOpacity: { value: o.opacity }, uFogColor: { value: new THREE.Color(0) },
      uFogDensity: { value: 0 },
      uZenith: { value: new THREE.Color(o.zenith) },
      uHorizon: { value: new THREE.Color(o.horizon) },
      uMid: { value: new THREE.Color(o.mid) },
      uSunColor: { value: new THREE.Color(o.sunColor) },
      uGround: { value: new THREE.Color(o.ground) },
      uSunInt: { value: o.sunInt }, uHaze: { value: o.haze },
      uHorizonCool: { value: new THREE.Color(o.horizonCool) },
      uCloud: { value: o.cloud },
    },
    vertexShader: [
      'varying vec2 vUv; varying vec3 vWorld;',
      'void main(){ vUv=uv; vec4 wp = modelMatrix*vec4(position,1.0); vWorld=wp.xyz;',
      ' gl_Position = projectionMatrix*viewMatrix*wp; }'].join('\n'),
    fragmentShader: [
      'precision highp float;',
      'varying vec2 vUv; varying vec3 vWorld;',
      'uniform float uTime,uRipple,uSpec,uOpacity,uFogDensity;',
      'uniform vec3 uDeep,uShallow,uSun,uFogColor;',   // uSunDir comes from SKY_GLSL
      SKY_GLSL,
      'float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
      'float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);',
      ' return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}',
      'void main(){',
      ' vec3 V = normalize(cameraPosition-vWorld);',
      ' vec2 p = vWorld.xz*0.030;',
      ' float n1 = noise(p+vec2(uTime*0.04,uTime*0.025));',
      ' float n2 = noise(p*2.7-vec2(uTime*0.03,uTime*0.06));',
      ' vec3 N = normalize(vec3((n1-0.5)*uRipple*2.0, 1.0, (n2-0.5)*uRipple*2.0));',
      ' vec3 R = reflect(-V,N);',
      ' R.y = abs(R.y);',
      ' vec3 refl = skyColor(R);',
      ' float fres = pow(1.0-max(dot(N,V),0.0),5.0);',
      ' fres = mix(0.020,1.0,fres);',
      ' vec3 L = normalize(uSunDir);',
      ' float spec = pow(max(dot(R,L),0.0),1400.0)*uSpec*2.4;',
      ' float streak = pow(max(dot(R,L),0.0),90.0)*0.22;',
      ' float wide = pow(max(dot(R,L),0.0),12.0)*0.06;',
      ' vec3 body = mix(uDeep,uShallow,0.30+0.20*sin(vWorld.x*0.0022));',
      ' vec3 col = mix(body,refl,fres*0.82);',
      ' col += uSun*(spec+streak+wide);',
      ' float dist = length(cameraPosition-vWorld);',
      ' float fogF = 1.0-exp(-pow(dist*uFogDensity,2.0));',
      ' col = mix(col,uFogColor,fogF);',
      ' gl_FragColor = vec4(col,uOpacity); }'].join('\n'),
  });
  const m = new THREE.Mesh(geo, mat);
  m.renderOrder = 5;
  return m;
}


// ------------------------------------------------- distant mountain range
function makeRidges(layers, o) {
  const group = new THREE.Group();
  const BOTTOM = 260;
  layers.forEach((L, li) => {
    const prof = L.prof;
    const n = prof.length;
    const pos = new Float32Array(n * 2 * 3);
    const lay = new Float32Array(n * 2);
    const hgt = new Float32Array(n * 2);
    const azm = new Float32Array(n * 2);
    const r0 = L.r0, r1 = L.r1;
    for (let i = 0; i < n; i++) {
      const [azDeg, r, e] = prof[i];
      const th = azDeg * Math.PI / 180;
      const dx = Math.sin(th), dz = -Math.cos(th);
      const t = layers.length > 1 ? li / (layers.length - 1) : 0;
      pos[i * 6 + 0] = dx * r; pos[i * 6 + 1] = e; pos[i * 6 + 2] = dz * r;
      pos[i * 6 + 3] = dx * r; pos[i * 6 + 4] = BOTTOM; pos[i * 6 + 5] = dz * r;
      lay[i * 2] = t; lay[i * 2 + 1] = t;
      hgt[i * 2] = 1; hgt[i * 2 + 1] = 0;
      azm[i * 2] = th; azm[i * 2 + 1] = th;
    }
    const idx = [];
    for (let i = 0; i < n - 1; i++) {
      const a = i * 2, b = i * 2 + 1, c = (i + 1) * 2, d = (i + 1) * 2 + 1;
      idx.push(a, b, c, b, d, c);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aLayer', new THREE.BufferAttribute(lay, 1));
    geo.setAttribute('aHeight', new THREE.BufferAttribute(hgt, 1));
    geo.setAttribute('aAz', new THREE.BufferAttribute(azm, 1));
    geo.setIndex(idx);
    const mat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide, transparent: true, depthWrite: true, fog: false,
      uniforms: {
        uNear: { value: new THREE.Color(o.ridgeNear) },
        uFar: { value: new THREE.Color(o.ridgeFar) },
        uSky: { value: new THREE.Color(o.horizonCool) },
        uSunDir: { value: o.sunDir.clone().normalize() },
        uSunColor: { value: new THREE.Color(o.sunColor) },
        uWarm: { value: o.ridgeWarm },
        uAerial: { value: o.aerial },
        uOpacity: { value: o.ridgeOpacity },
      },
      vertexShader: [
        'attribute float aLayer; attribute float aHeight; attribute float aAz;',
        'varying float vLayer; varying float vH; varying float vAz;',
        'void main(){ vLayer=aLayer; vH=aHeight; vAz=aAz;',
        ' gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }'].join('\n'),
      fragmentShader: [
        'precision highp float;',
        'varying float vLayer; varying float vH; varying float vAz;',
        'uniform vec3 uNear,uFar,uSky,uSunDir,uSunColor;',
        'uniform float uWarm,uAerial,uOpacity;',
        'void main(){',
        ' vec3 base=mix(uNear,uFar,vLayer);',
        ' vec3 col=mix(base*0.62,base*1.22,vH);',
        ' vec2 dxz=vec2(sin(vAz),-cos(vAz));',
        ' vec2 sxz=normalize(uSunDir.xz+vec2(1e-5));',
        ' float s=max(dot(dxz,sxz),0.0);',
        ' col+=uSunColor*pow(s,5.0)*uWarm*(0.35+0.65*vH);',
        ' col=mix(col,uSky,uAerial*(1.0-vLayer*0.45)*(1.25-0.55*vH));',
        ' gl_FragColor=vec4(col,uOpacity); }'].join('\n'),
    });
    group.add(new THREE.Mesh(geo, mat));
  });
  group.renderOrder = -900;
  return group;
}


// ------------------------------------------------------- grade / vignette
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uVignette: { value: 0.42 },
    uCool: { value: new THREE.Color(0x0e1730) },
    uCoolAmt: { value: 0.16 },
    uLift: { value: 0.010 },
  },
  vertexShader: [
    'varying vec2 vUv;',
    'void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }'].join('\n'),
  fragmentShader: [
    'precision highp float;',
    'varying vec2 vUv;',
    'uniform sampler2D tDiffuse; uniform vec3 uCool;',
    'uniform float uVignette,uCoolAmt,uLift;',
    'void main(){',
    ' vec4 c=texture2D(tDiffuse,vUv);',
    ' vec2 d=vUv-0.5;',
    ' float v=1.0-uVignette*dot(d,d)*2.6;',
    ' v=clamp(v,0.0,1.0);',
    ' c.rgb*=v;',
    ' float lum=dot(c.rgb,vec3(0.299,0.587,0.114));',
    ' c.rgb=mix(c.rgb,uCool*(0.25+lum*0.75),uCoolAmt*(1.0-smoothstep(0.0,0.55,lum)));',
    ' c.rgb+=uLift*(1.0-lum);',
    ' gl_FragColor=c; }'].join('\n'),
};

// -------------------------------------------------------------- buildings
function makeBuildings(list, sampleHeight, o) {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const n = list.length;
  const mesh = new THREE.InstancedMesh(geo, null, n);
  const dummy = new THREE.Object3D();
  const roofAttr = new Float32Array(n * 3);
  const seedAttr = new Float32Array(n);
  const scaleAttr = new Float32Array(n * 3);
  let used = 0;
  for (let i = 0; i < n; i++) {
    const b = list[i];
    const gy = sampleHeight(b[0], b[1]);
    if (gy === null) continue;
    dummy.position.set(b[0], gy + b[4] * 0.5 - 0.35, -b[1]);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(b[2], b[4], b[3]);
    dummy.updateMatrix();
    mesh.setMatrixAt(used, dummy.matrix);
    roofAttr[used * 3] = b[5][0] / 255;
    roofAttr[used * 3 + 1] = b[5][1] / 255;
    roofAttr[used * 3 + 2] = b[5][2] / 255;
    seedAttr[used] = (i % 9973) / 9973;
    scaleAttr[used * 3] = b[2];
    scaleAttr[used * 3 + 1] = b[4];
    scaleAttr[used * 3 + 2] = b[3];
    used++;
  }
  mesh.count = used;
  mesh.instanceMatrix.needsUpdate = true;
  geo.setAttribute('aRoof', new THREE.InstancedBufferAttribute(roofAttr.subarray(0, used * 3), 3));
  geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seedAttr.subarray(0, used), 1));
  geo.setAttribute('aSize', new THREE.InstancedBufferAttribute(scaleAttr.subarray(0, used * 3), 3));

  // NOTE: build uniforms manually — UniformsUtils.merge() deep-clones and
  // breaks THREE.Color instances.
  const uniforms = Object.assign({}, THREE.UniformsLib.fog, {
    uSunDir: { value: o.sunDir.clone().normalize() },
    uSunColor: { value: new THREE.Color(o.sunColor) },
    uSunInt: { value: o.sunInt },
    uAmbSky: { value: new THREE.Color(o.ambSky) },
    uAmbGround: { value: new THREE.Color(o.ambGround) },
    uLitFrac: { value: o.litFrac },
    uWindowColor: { value: new THREE.Color(o.windowColor) },
    uWindowInt: { value: o.windowInt },
    uWallTint: { value: new THREE.Color(o.wallTint) },
    uAmbInt: { value: o.ambInt },
    uLightScale: { value: 0.318 },
  });
  const mat = new THREE.ShaderMaterial({
    fog: true,
    uniforms,
    vertexShader: [
      'attribute vec3 aRoof; attribute float aSeed; attribute vec3 aSize;',
      'varying vec3 vNormalW; varying vec3 vLocal;',
      'varying vec3 vSize; varying float vSeed; varying vec3 vRoof;',
      '#include <fog_pars_vertex>',
      'void main(){',
      ' vLocal = position; vSize = aSize; vSeed = aSeed; vRoof = aRoof;',
      ' vNormalW = normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);',
      ' vec4 wp = modelMatrix*instanceMatrix*vec4(position,1.0);',
      ' vec4 mvPosition = viewMatrix*wp;',
      ' gl_Position = projectionMatrix*mvPosition;',
      ' #include <fog_vertex>',
      '}',
    ].join('\n'),
    fragmentShader: [
      'precision highp float;',
      'varying vec3 vNormalW; varying vec3 vLocal;',
      'varying vec3 vSize; varying float vSeed; varying vec3 vRoof;',
      'uniform vec3 uSunDir,uSunColor,uAmbSky,uAmbGround,uWindowColor,uWallTint;',
      'uniform float uSunInt,uLitFrac,uWindowInt,uAmbInt,uLightScale;',
      '#include <fog_pars_fragment>',
      'float hash2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
      'void main(){',
      ' vec3 N = normalize(vNormalW);',
      ' float up = clamp(N.y,0.0,1.0);',
      ' vec3 base = mix(uWallTint*vRoof*1.55, vRoof*1.12, up);',
      ' float ndl = max(dot(N,normalize(uSunDir)),0.0);',
      ' vec3 amb = mix(uAmbGround,uAmbSky,N.y*0.5+0.5)*uAmbInt;',
      ' vec3 col = base*(amb + uSunColor*ndl*uSunInt)*uLightScale;',
      ' if(up < 0.55){',
      '   float hc;',
      '   if(abs(N.x)>0.55) hc = vLocal.z*vSize.z; else hc = vLocal.x*vSize.x;',
      '   float vc = (vLocal.y+0.5)*vSize.y;',
      '   vec2 cell = vec2(floor(hc/3.0), floor(vc/3.05));',
      '   vec2 f = vec2(fract(hc/3.0), fract(vc/3.05));',
      '   float inWin = step(0.16,f.x)*step(f.x,0.84)*step(0.22,f.y)*step(f.y,0.80);',
      '   float r = hash2(cell+vec2(vSeed*37.0,vSeed*91.0));',
      '   float lit = step(r,uLitFrac);',
      ' float flick = 0.75+0.25*hash2(cell+3.7);',
      '   col += uWindowColor*inWin*lit*uWindowInt*flick*(0.55+0.45*up);',
      ' }',
      ' gl_FragColor = vec4(col,1.0);',
      ' #include <fog_fragment>',
      '}',
    ].join('\n'),
  });
  mesh.material = mat;
  mesh.frustumCulled = false;
  return mesh;
}

// ------------------------------------------------------------------ main
async function main() {
  const meta = await (await fetch('data/scene/meta.json')).json();
  const { data: heights, shape } = await loadF32('data/scene/grid.f32', meta.gw, meta.gh);
  const buildings = await (await fetch('data/scene/buildings.json')).json();
  const widthM = meta.width_m, depthM = meta.depth_m;

  const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
  renderer.setSize(W, H);
  renderer.setPixelRatio(1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  document.body.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, W / H, 5, 60000);

  const loader = new THREE.TextureLoader();
  const groundTex = await loader.loadAsync('data/scene/ground.jpg');
  groundTex.colorSpace = THREE.SRGBColorSpace;
  groundTex.anisotropy = 8;
  const lakeData = await (await fetch('data/scene/lake_poly.json')).json();
  const ridgeData = await (await fetch('data/scene/far_ridge.json')).json();

  const PLATES = {
    dusk: {
      sunAz: 272, sunAlt: 1.6, sunInt: 0.55, sunColor: 0xffc9a8, ambInt: 0.52,
      ambSky: 0x3a5f96, ambGround: 0x121a30, litFrac: 0.30, windowInt: 2.4,
      windowColor: 0xffb267, wallTint: 0xb9b4ad, exposure: 0.74,
      grade: { vignette: 0.46, coolAmt: 0.20, cool: 0x0d162c },
      bloom: { strength: 0.40, radius: 0.42, threshold: 0.78 },
      fogColor: 0x2c4674, fogDensity: 0.000105,
      sky: { zenith: 0x2a5fb8, horizon: 0xe0913a, horizonCool: 0x557fc0, mid: 0x3a72c8,
              sunColor: 0xffc79a, sunInt: 4.6, haze: 0.70, ground: 0x080a12, cloud: 0.92 },
      ridge: { ridgeNear: 0x14203a, ridgeFar: 0x33538a, ridgeWarm: 0.22, aerial: 0.74, ridgeOpacity: 1.0 },
      water: { deep: 0x04080f, shallow: 0x0b1c30, sky: 0x2c4f80, sun: 0xffc27c, ripple: 0.022, spec: 3.0 },
      cam: { lon: 138.1240, lat: 36.0560, up: 16, lookLon: 138.0645, lookLat: 36.0490, fov: 44 },
    },
    day: {
      sunAz: 214, sunAlt: 49, sunInt: 3.1, sunColor: 0xfff2e0, ambInt: 1.25,
      ambSky: 0x9fc4ee, ambGround: 0x4a4436, litFrac: 0.0, windowInt: 0.0,
      windowColor: 0x000000, wallTint: 0xd8d2c8, exposure: 0.92,
      grade: { vignette: 0.34, coolAmt: 0.05, cool: 0x16233d },
      bloom: { strength: 0.16, radius: 0.5, threshold: 0.92 },
      fogColor: 0xbfd4e8, fogDensity: 0.000062,
      sky: { zenith: 0x1a54b8, horizon: 0xd2e2f0, horizonCool: 0xa8c4e4, mid: 0x5e97d6,
              sunColor: 0xfff4e0, sunInt: 4.0, haze: 0.50, ground: 0x6b6a5e, cloud: 0.80 },
      ridge: { ridgeNear: 0x3d4d58, ridgeFar: 0x93b0c8, ridgeWarm: 0.10, aerial: 0.55, ridgeOpacity: 1.0 },
      water: { deep: 0x1d3b4a, shallow: 0x2f6b6a, sky: 0x76a6dc, sun: 0xfff6e6, ripple: 0.035, spec: 2.0 },
      cam: { lon: 138.1240, lat: 36.0560, up: 16, lookLon: 138.0645, lookLat: 36.0490, fov: 44 },
    },
    map: {
      sunAz: 202, sunAlt: 56, sunInt: 3.0, sunColor: 0xfff6e8, ambInt: 1.15,
      ambSky: 0xa8ccee, ambGround: 0x4e4838, litFrac: 0.0, windowInt: 0.0,
      windowColor: 0x000000, wallTint: 0xd8d2c8, exposure: 0.95,
      grade: { vignette: 0.30, coolAmt: 0.04, cool: 0x16233d },
      bloom: { strength: 0.14, radius: 0.5, threshold: 0.94 },
      fogColor: 0xc2d6ea, fogDensity: 0.000048,
      sky: { zenith: 0x1a54b8, horizon: 0xd2e2f0, horizonCool: 0xa8c4e4, mid: 0x5e97d6,
              sunColor: 0xfff4e0, sunInt: 4.0, haze: 0.50, ground: 0x6b6a5e, cloud: 0.80 },
      ridge: { ridgeNear: 0x3d4d58, ridgeFar: 0x93b0c8, ridgeWarm: 0.10, aerial: 0.55, ridgeOpacity: 1.0 },
      water: { deep: 0x1d3b4a, shallow: 0x2f6b6a, sky: 0x76a6dc, sun: 0xfff6e6, ripple: 0.018, spec: 2.0 },
      cam: { lon: 138.0850, lat: 36.0489, up: 5200, lookLon: 138.0850, lookLat: 36.0489, fov: 44, upVec: [1, 0, 0] },
    },
  };
  const P = PLATES[PLATE] || PLATES.dusk;

  const az = P.sunAz * Math.PI / 180, alt = P.sunAlt * Math.PI / 180;
  const sunDir = new THREE.Vector3(
    Math.sin(az) * Math.cos(alt), Math.sin(alt), -Math.cos(az) * Math.cos(alt),
  ).normalize();

  // ---------------------------------------------------------- terrain
  const GH0 = shape[0], GW0 = shape[1];
  const GH = Math.max(8, Math.round(GH0 / SEGD));
  const GW = Math.max(8, Math.round(GW0 / SEGD));
  const geo = new THREE.PlaneGeometry(widthM, depthM, GW - 1, GH - 1);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const uvA = geo.attributes.uv;
  for (let iy = 0; iy < GH; iy++) {
    for (let ix = 0; ix < GW; ix++) {
      const sy = Math.min(GH0 - 1, Math.round(iy * (GH0 - 1) / (GH - 1)));
      const sx = Math.min(GW0 - 1, Math.round(ix * (GW0 - 1) / (GW - 1)));
      let h = heights[sy * GW0 + sx];
      if (!(h > 400)) h = meta.water_el;
      pos.setY(iy * GW + ix, h);
      uvA.setXY(iy * GW + ix, ix / (GW - 1), 1 - iy / (GH - 1));
    }
  }
  pos.needsUpdate = true; uvA.needsUpdate = true;
  geo.computeVertexNormals();

  const terrMat = new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.96, metalness: 0.0 });
  const terrMesh = new THREE.Mesh(geo, terrMat);
  // real lights: MeshStandardMaterial computes its own shading
  const sunLight = new THREE.DirectionalLight(new THREE.Color(P.sunColor), P.sunInt);
  sunLight.position.copy(sunDir).multiplyScalar(1000);
  scene.add(sunLight);
  scene.add(new THREE.HemisphereLight(new THREE.Color(P.ambSky), new THREE.Color(P.ambGround), P.ambInt));
  // PlaneGeometry is centred on its own origin; shift so column 0 / row 0
  // land on the ROI's west (lon_w) and north (lat_n) corner.
  terrMesh.position.set(widthM / 2, 0, -depthM / 2);
  if (!Q.get('noterr')) scene.add(terrMesh);

  const water = makeWater(lakeData.poly, { ...P.water, ...P.sky, sunDir });
  water.position.y = meta.water_el;
  if (Q.get('wmag')) {
    water.material = new THREE.MeshBasicMaterial({ color: 0xff00ff, side: THREE.DoubleSide });
  }
  scene.add(water);
  if (Q.get('nob')) { /* buildings hidden below */ }
  const skyMesh = makeSky(sunDir, P.sky);
  if (!Q.get('nosky')) scene.add(skyMesh);
  const ridges = makeRidges(ridgeData.layers, { ...P.ridge, ...P.sky, sunDir });
  if (!Q.get('noridge')) scene.add(ridges);

  function sampleHeight(x, y) {
    const u = x / widthM, v = y / depthM;
    if (u < 0 || u > 1 || v < 0 || v > 1) return null;
    const ix = Math.min(GW0 - 1, Math.max(0, Math.round(u * (GW0 - 1))));
    // grid row 0 is NORTH; v is north-positive metres -> invert
    const iy = Math.min(GH0 - 1, Math.max(0, Math.round((1 - v) * (GH0 - 1))));
    const h = heights[iy * GW0 + ix];
    if (!(h > 400)) return null;
    if (h < meta.water_el + 0.5) return null;
    return h;
  }

  let blist = buildings;
  if (MAXB > 0 && blist.length > MAXB) blist = blist.slice(0, MAXB);
  const bmesh = makeBuildings(blist, sampleHeight, {
    sunDir, sunColor: P.sunColor, sunInt: P.sunInt,
    ambSky: P.ambSky, ambGround: P.ambGround, ambInt: P.ambInt,
    litFrac: P.litFrac, windowColor: P.windowColor, windowInt: P.windowInt,
    wallTint: P.wallTint,
  });
  if (!Q.get('nob')) scene.add(bmesh);

  scene.fog = new THREE.FogExp2(new THREE.Color(P.fogColor), P.fogDensity);

  const lonW = meta.lon_w, latS = meta.lat_s;
  const mLon = 111320 * Math.cos(36.15 * Math.PI / 180);
  const xOf = (lon) => (lon - lonW) * mLon;
  const zOf = (lat) => -(lat - latS) * 111320;
  const C = Object.assign({}, P.cam, {
    lon: Q.get('clon') ? parseFloat(Q.get('clon')) : P.cam.lon,
    lat: Q.get('clat') ? parseFloat(Q.get('clat')) : P.cam.lat,
    up: Q.get('cup') ? parseFloat(Q.get('cup')) : P.cam.up,
    lookLon: Q.get('llon') ? parseFloat(Q.get('llon')) : P.cam.lookLon,
    lookLat: Q.get('llat') ? parseFloat(Q.get('llat')) : P.cam.lookLat,
    fov: Q.get('fov') ? parseFloat(Q.get('fov')) : P.cam.fov,
  });
  const camX = xOf(C.lon), camZ = zOf(C.lat);
  const gy = sampleHeight(camX, -camZ);
  camera.position.set(camX, (gy || 780) + C.up, camZ);
  if (C.upVec) camera.up.set(C.upVec[0], C.upVec[1], C.upVec[2]);
  camera.lookAt(xOf(C.lookLon), meta.water_el + 6, zOf(C.lookLat));
  camera.fov = C.fov;
  camera.updateProjectionMatrix();

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  if (BLOOM) {
    composer.addPass(new UnrealBloomPass(
      new THREE.Vector2(Math.max(64, W >> 1), Math.max(64, H >> 1)), P.bloom.strength, P.bloom.radius, P.bloom.threshold));
  }
  composer.addPass(new OutputPass());
  if (P.grade) {
    const gp = new ShaderPass(GradeShader);
    Object.assign(gp.uniforms.uVignette, { value: P.grade.vignette });
    Object.assign(gp.uniforms.uCoolAmt, { value: P.grade.coolAmt });
    gp.uniforms.uCool.value = new THREE.Color(P.grade.cool);
    composer.addPass(gp);
  }
  renderer.toneMappingExposure = P.exposure;

  let frames = 0;
  const t0 = performance.now();
  function loop() {
    skyMesh.position.copy(camera.position);
    ridges.position.set(camera.position.x, 0, camera.position.z);
    if (water.material.uniforms) {
      water.material.uniforms.uTime.value = performance.now() * 0.001;
      water.material.uniforms.uFogColor.value.set(P.fogColor);
      water.material.uniforms.uFogDensity.value = P.fogDensity;
    }
    composer.render();
    frames++;
    if (frames < 2) requestAnimationFrame(loop);
    else {
      const dbg = { plate: PLATE, w: W, h: H, buildings: bmesh.count,
        gh: GH, gw: GW, ms: Math.round(performance.now() - t0) };
      dbg.cam = { x: +camera.position.x.toFixed(1), y: +camera.position.y.toFixed(1), z: +camera.position.z.toFixed(1) };
      dbg.groundAtCam = gy;
      let tmin=1e9,tmax=-1e9; for (let i=0;i<heights.length;i++){ const v=heights[i]; if(v<tmin)tmin=v; if(v>tmax)tmax=v; }
      dbg.terrMinMax = [+tmin.toFixed(1), +tmax.toFixed(1)];
      // where does the lake centre land on screen?
      const proj = (lon, lat, elv) => {
        const v = new THREE.Vector3(xOf(lon), elv, zOf(lat)).project(camera);
        return { x: +((v.x * 0.5 + 0.5) * 100).toFixed(1), y: +((-v.y * 0.5 + 0.5) * 100).toFixed(1), z: +v.z.toFixed(3) };
      };
      dbg.lakeC = proj(138.085, 36.0489, meta.water_el);
      dbg.lakeN = proj(138.1124, 36.0662, meta.water_el);
      dbg.lakeS = proj(138.0542, 36.0282, meta.water_el);
      dbg.lakeW = proj(138.0543, 36.0400, meta.water_el);
      dbg.farW = proj(138.020, 36.0489, 900);
      dbg.lookAt = proj(C.lookLon, C.lookLat, meta.water_el + 6);
      dbg.water = { tris: (water.geometry.index ? water.geometry.index.count : 0)/3, y: water.position.y,
                    vis: water.visible, mat: water.material.type };
      const wp = new THREE.Vector3(); let wminx=1e9,wmaxx=-1e9,wminy=1e9,wmaxy=-1e9;
      for (let i=0;i<water.geometry.attributes.position.count;i++){
        wp.fromBufferAttribute(water.geometry.attributes.position, i);
        const s2 = proj(lonW + wp.x/mLon, latS - wp.z/111320, meta.water_el);
        wminx=Math.min(wminx,s2.x); wmaxx=Math.max(wmaxx,s2.x); wminy=Math.min(wminy,s2.y); wmaxy=Math.max(wmaxy,s2.y);
      }
      dbg.waterScreen = { x:[+wminx.toFixed(1),+wmaxx.toFixed(1)], y:[+wminy.toFixed(1),+wmaxy.toFixed(1)] };
      let bn=1e9; for (let i=0;i<blist.length;i++){ const b=blist[i]; const d=Math.hypot(b[0]-camera.position.x, b[1]+camera.position.z); if(d<bn)bn=d; }
      dbg.bldNear = +bn.toFixed(1);
      window.__SCENE_INFO__ = dbg;
      window.__RENDER_DONE__ = true;
    }
  }
  loop();
}

main().catch((e) => {
  console.error(e);
  window.__ERROR__ = String((e && e.stack) || e);
});
