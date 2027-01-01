/* 糸守湖 v4 — 实时可交互场景
 *
 * 数据全部来自实测：AWS Terrarium 高程场、Bing 航拍地表（近景用 z17 原生分辨率）、
 * 从影像里检测出的 43,188 栋真实屋顶轮廓。
 * 渲染：three.js r160 + WebGL2，自研天空 / 水面 shader、真实平行光 + 半球光、
 * UnrealBloom + 调色。昼夜切换只改 uniform，不重建场景。
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { COLOR_KEYS, NUMBER_KEYS } from './presets.js';

const DEG = Math.PI / 180;

/* ------------------------------------------------------------------ sky */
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

/* ------------------------------------------------------------ 地表取样
 * 三层真实影像叠在一起：
 *   near  z18 原生分辨率，视点周围 1.2 km
 *   mid   z17，整个湖盆地（12.4 × 8.7 km）
 *   far   全幅 22.5 × 20 km 的远景
 * 建筑也用同一套取样投影屋顶，所以盒子会和地表严丝合缝。 */
const GROUND_GLSL = [
  'uniform sampler2D uGroundFar;',
  'uniform sampler2D uGroundMid;',
  'uniform sampler2D uGroundNear;',
  'uniform sampler2D uGroundUltra;',
  'uniform vec2 uFarSize;',
  'uniform vec4 uMidRect;',
  'uniform vec4 uNearRect;',
  'uniform vec4 uUltraRect;',
  'uniform vec2 uMidCenter;',
  'uniform vec2 uNearCenter;',
  'uniform vec2 uUltraCenter;',
  'uniform float uMidFade;',
  'uniform float uNearInner;',
  'uniform float uNearOuter;',
  'uniform float uUltraInner;',
  'uniform float uUltraOuter;',
  'uniform sampler2D uAO;',
  'uniform vec4 uAORect;',
  'vec3 groundColor(vec3 wp){',
  ' vec2 fuv = vec2(wp.x / uFarSize.x, 1.0 + wp.z / uFarSize.y);',
  ' vec3 cFar = texture2D(uGroundFar, fuv).rgb;',
  ' vec2 muv = vec2((wp.x - uMidRect.x) / uMidRect.z, (uMidRect.y - wp.z) / uMidRect.w);',
  ' float inMid = step(0.0, muv.x) * step(muv.x, 1.0) * step(0.0, muv.y) * step(muv.y, 1.0);',
  ' vec2 md = abs(wp.xz - uMidCenter) - uMidRect.zw * 0.5;',
  ' float wMid = inMid * (1.0 - smoothstep(-uMidFade, 0.0, max(md.x, md.y)));',
  ' vec3 cMid = texture2D(uGroundMid, clamp(muv, 0.0, 1.0)).rgb;',
  ' vec2 nuv = vec2((wp.x - uNearRect.x) / uNearRect.z, (uNearRect.y - wp.z) / uNearRect.w);',
  ' float inNear = step(0.0, nuv.x) * step(nuv.x, 1.0) * step(0.0, nuv.y) * step(nuv.y, 1.0);',
  ' float wNear = inNear * (1.0 - smoothstep(uNearInner, uNearOuter, distance(wp.xz, uNearCenter)));',
  ' vec3 cNear = texture2D(uGroundNear, clamp(nuv, 0.0, 1.0)).rgb;',
  ' vec3 col = mix(cFar, cMid, wMid);',
  ' col = mix(col, cNear, wNear);',
  ' vec2 uuv = vec2((wp.x - uUltraRect.x) / uUltraRect.z, (uUltraRect.y - wp.z) / uUltraRect.w);',
  ' float inUltra = step(0.0, uuv.x) * step(uuv.x, 1.0) * step(0.0, uuv.y) * step(uuv.y, 1.0);',
  ' float wUltra = inUltra * (1.0 - smoothstep(uUltraInner, uUltraOuter, distance(wp.xz, uUltraCenter)));',
  ' vec3 cUltra = texture2D(uGroundUltra, clamp(uuv, 0.0, 1.0)).rgb;',
  ' return mix(col, cUltra, wUltra);',
  '}',
  // 接地阴影：房子 footprint 周围压暗，让盒子站到地上
  'vec3 groundAO(vec3 wp){',
  ' vec2 auv = vec2((wp.x - uAORect.x) / uAORect.z, (uAORect.y - wp.z) / uAORect.w);',
  ' float inside = step(0.0, auv.x) * step(auv.x, 1.0) * step(0.0, auv.y) * step(auv.y, 1.0);',
  ' float edge = 1.0 - smoothstep(0.78, 1.0, max(abs(auv.x - 0.5), abs(auv.y - 0.5)) * 2.0);',
  ' return mix(vec3(1.0), texture2D(uAO, clamp(auv, 0.0, 1.0)).rgb, inside * edge);',
  '}',
].join('\n');

function makeSky(sunDir) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uZenith: { value: new THREE.Color() },
      uHorizon: { value: new THREE.Color() },
      uMid: { value: new THREE.Color() },
      uSunColor: { value: new THREE.Color() },
      uSunDir: { value: sunDir.clone().normalize() },
      uSunInt: { value: 4 },
      uHaze: { value: 0.6 },
      uGround: { value: new THREE.Color() },
      uHorizonCool: { value: new THREE.Color() },
      uCloud: { value: 1 },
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
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1000;
  return mesh;
}

/* ---------------------------------------------------------------- water */
function makeWater(poly, sunDir) {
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
      uDeep: { value: new THREE.Color() },
      uShallow: { value: new THREE.Color() },
      uSun: { value: new THREE.Color() },
      uSunDir: { value: sunDir.clone().normalize() },
      uRipple: { value: 0.05 },
      uSpec: { value: 3.0 },
      uOpacity: { value: 0.99 },
      uFogColor: { value: new THREE.Color() },
      uFogDensity: { value: 0 },
      uZenith: { value: new THREE.Color() },
      uHorizon: { value: new THREE.Color() },
      uMid: { value: new THREE.Color() },
      uSunColor: { value: new THREE.Color() },
      uGround: { value: new THREE.Color() },
      uSunInt: { value: 4 },
      uHaze: { value: 0.6 },
      uHorizonCool: { value: new THREE.Color() },
      uCloud: { value: 1 },
      uLakeDist: { value: null },
      uLakeRect: { value: new THREE.Vector4(0, 0, 1, 1) },
      uLakeDistMax: { value: 96 },
    },
    vertexShader: [
      'varying vec2 vUv; varying vec3 vWorld;',
      'void main(){ vUv=uv; vec4 wp = modelMatrix*vec4(position,1.0); vWorld=wp.xyz;',
      ' gl_Position = projectionMatrix*viewMatrix*wp; }'].join('\n'),
    fragmentShader: [
      'precision highp float;',
      'varying vec2 vUv; varying vec3 vWorld;',
      'uniform float uTime,uRipple,uSpec,uOpacity,uFogDensity;',
      'uniform float uLakeDistMax;',
      'uniform vec4 uLakeRect;',
      'uniform sampler2D uLakeDist;',
      'uniform vec3 uDeep,uShallow,uSun,uFogColor;',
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
      ' vec2 duv = vec2((vWorld.x-uLakeRect.x)/uLakeRect.z, (uLakeRect.y+vWorld.z)/uLakeRect.w);',
      ' float shore = texture2D(uLakeDist, clamp(duv,0.0,1.0)).r * uLakeDistMax;',
      ' float shallow = 1.0 - smoothstep(0.0, 70.0, shore);',
      ' vec3 body = mix(uDeep,uShallow,0.30+0.20*sin(vWorld.x*0.0022));',
      ' body = mix(body, uShallow*1.45, shallow*0.72);',
      ' vec3 col = mix(body,refl,fres*0.82*(1.0-0.28*shallow));',
      // 贴岸的一圈其实映的是岸，不是天：把反射压暗压绿
      ' float bank = 1.0 - smoothstep(0.0, 150.0, shore);',
      ' col = mix(col, mix(col, uShallow*0.55 + uDeep*0.30, 0.75), bank*0.55);',
      ' col += uSun*(spec+streak+wide);',
      ' col += vec3(0.055,0.062,0.060)*(1.0-smoothstep(0.0,3.5,shore));',
      ' float dist = length(cameraPosition-vWorld);',
      ' float fogF = 1.0-exp(-pow(dist*uFogDensity,2.0));',
      ' col = mix(col,uFogColor,fogF);',
      ' gl_FragColor = vec4(col,uOpacity); }'].join('\n'),
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 5;
  return mesh;
}

/* --------------------------------------------------------- distant ridge */
function makeRidges(layers, sunDir) {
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
        uNear: { value: new THREE.Color() },
        uFar: { value: new THREE.Color() },
        uSky: { value: new THREE.Color() },
        uSunDir: { value: sunDir.clone().normalize() },
        uSunColor: { value: new THREE.Color() },
        uWarm: { value: 0.2 },
        uAerial: { value: 0.6 },
        uOpacity: { value: 1 },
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

/* ------------------------------------------------------- grade / vignette */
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

/* ------------------------------------------------------------- buildings */
/* ------------------------------------------------------------ 房子体量
 * 单位空间：x,z ∈ [-0.5,0.5]，y ∈ [0,1]，按实例缩放到真实尺寸。
 * gableX / gableZ：两坡顶，屋脊沿长边，檐口有一圈外挑的薄檐板；
 * flat：平顶大跨（仓库、厂房）。
 */
function makeHouseGeometry(kind) {
  const pos = [], nor = [], idx = [];
  const push = (verts, face) => {
    const base = pos.length / 3;
    const a = verts[0], b = verts[1], c = verts[2];
    const ux = b[0]-a[0], uy = b[1]-a[1], uz = b[2]-a[2];
    const vx = c[0]-a[0], vy = c[1]-a[1], vz = c[2]-a[2];
    let nx = uy*vz - uz*vy, ny = uz*vx - ux*vz, nz = ux*vy - uy*vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;
    for (const p of verts) { pos.push(p[0], p[1], p[2]); nor.push(nx, ny, nz); }
    for (let i = 1; i < face.length - 1; i++) idx.push(base, base + i, base + i + 1);
  };
  const quad = (a, b, c, d) => push([a, b, c, d], [0, 1, 2, 3]);
  const fan = (a, b, c, d, e) => push([a, b, c, d, e], [0, 1, 2, 3, 4]);

  const H = 0.5, E = 0.70;   // 墙高（占整栋的比例）
  if (kind === 'flat') {
    quad([-H,0,H], [H,0,H], [H,E,H], [-H,E,H]);
    quad([H,0,-H], [-H,0,-H], [-H,E,-H], [H,E,-H]);
    quad([H,0,H], [H,0,-H], [H,E,-H], [H,E,H]);
    quad([-H,0,-H], [-H,0,H], [-H,E,H], [-H,E,-H]);
    quad([-H,E,H], [H,E,H], [H,E,-H], [-H,E,-H]);
  } else {
    // 两坡顶，屋脊沿 x
    quad([-H,0,H], [H,0,H], [H,E,H], [-H,E,H]);
    quad([H,0,-H], [-H,0,-H], [-H,E,-H], [H,E,-H]);
    fan([H,0,H], [H,0,-H], [H,E,-H], [H,1,0], [H,E,H]);
    fan([-H,0,-H], [-H,0,H], [-H,E,H], [-H,1,0], [-H,E,-H]);
    quad([-H,E,H], [H,E,H], [H,1,0], [-H,1,0]);
    quad([H,E,-H], [-H,E,-H], [-H,1,0], [H,1,0]);
  }
  // 檐板：薄薄一圈外挑，让房子有屋檐而不是光秃秃的盒子
  const S = 0.53, T = 0.54, L = 0.525, B = E - 0.07;
  quad([-S,E,T], [S,E,T], [S,E,-T], [-S,E,-T]);
  quad([S,B,-T], [-S,B,-T], [-S,B,T], [S,B,T]);
  quad([S,E,T], [S,B,T], [S,B,-T], [S,E,-T]);
  quad([-S,B,T], [-S,E,T], [-S,E,-T], [-S,B,-T]);
  quad([S,E,-T], [S,B,-T], [S,B,T], [S,E,T]);
  quad([-S,B,-T], [-S,E,-T], [-S,E,T], [-S,B,T]);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setIndex(idx);
  if (kind === 'gableZ') {
    // 绕 Y 轴转 90°，屋脊转到 z 轴（刚体旋转，法线与绕序都不用翻）
    const p = geo.attributes.position.array;
    const n = geo.attributes.normal.array;
    for (let i = 0; i < p.length; i += 3) {
      const x = p[i], z = p[i+2];
      p[i] = z; p[i+2] = -x;
      const nx = n[i], nz = n[i+2];
      n[i] = nz; n[i+2] = -nx;
    }
  }
  return geo;
}

function makeBuildings(flat, count, sampleHeight, ground) {
  // 按体量分桶：小house走坡顶，大跨/高大的走平顶
  const KINDS = ['gableX', 'gableZ', 'flat'];
  const buckets = KINDS.map(() => []);
  for (let i = 0; i < count; i++) {
    const o = i * 8;
    const w = flat[o + 2], d = flat[o + 3], h = flat[o + 4];
    const area = w * d;
    let k;
    if (area > 620 || h > 12.5 || area < 26 || h < 2.2) k = 2;
    else k = w >= d ? 0 : 1;
    buckets[k].push(i);
  }

  const uniforms = Object.assign({}, THREE.UniformsLib.fog, ground, {
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uSunColor: { value: new THREE.Color() },
    uSunInt: { value: 1 },
    uAmbSky: { value: new THREE.Color() },
    uAmbGround: { value: new THREE.Color() },
    uLitFrac: { value: 0 },
    uWindowColor: { value: new THREE.Color() },
    uWindowInt: { value: 0 },
    uWallTint: { value: new THREE.Color() },
    uAmbInt: { value: 1 },
    uLightScale: { value: 0.318 },
  });
  const mat = new THREE.ShaderMaterial({
    fog: true,
    uniforms,
    vertexShader: [
      'attribute vec3 aRoof; attribute float aSeed; attribute vec3 aSize;',
      'varying vec3 vNormalW; varying vec3 vLocal;',
      'varying vec3 vSize; varying float vSeed; varying vec3 vRoof;',
      'varying vec3 vWorld;',
      '#include <fog_pars_vertex>',
      'void main(){',
      ' vLocal = position; vSize = aSize; vSeed = aSeed; vRoof = aRoof;',
      ' vNormalW = normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);',
      ' vec4 wp = modelMatrix*instanceMatrix*vec4(position,1.0);',
      ' vWorld = wp.xyz;',
      ' vec4 mvPosition = viewMatrix*wp;',
      ' gl_Position = projectionMatrix*mvPosition;',
      ' #include <fog_vertex>',
      '}',
    ].join('\n'),
    fragmentShader: [
      'precision highp float;',
      'varying vec3 vNormalW; varying vec3 vLocal;',
      'varying vec3 vSize; varying float vSeed; varying vec3 vRoof;',
      'varying vec3 vWorld;',
      'uniform vec3 uSunDir,uSunColor,uAmbSky,uAmbGround,uWindowColor,uWallTint;',
      'uniform float uSunInt,uLitFrac,uWindowInt,uAmbInt,uLightScale;',
      '#include <fog_pars_fragment>',
      GROUND_GLSL,
      'float hash2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
      'void main(){',
      ' vec3 N = normalize(vNormalW);',
      ' float up = clamp(N.y,0.0,1.0);',
      // 屋顶直接取真实影像里那片屋顶；墙面按同一片屋顶的亮度推算
      ' vec3 gnd = groundColor(vWorld);',
      ' vec3 roofAlb = gnd * (0.90 + 0.20 * vSeed);',
      ' vec3 wallAlb = uWallTint * (0.62 + 0.52 * vSeed) * (0.70 + 0.36 * dot(gnd, vec3(0.33)));',
      ' vec3 base = mix(wallAlb, roofAlb, smoothstep(0.10, 0.30, up));',
      // 墙脚压暗、檐下一道阴影，房子才像站在地上
      ' base *= mix(0.66, 1.0, smoothstep(0.0, 0.18, vLocal.y));',
      ' base *= mix(0.78, 1.0, smoothstep(0.50, 0.69, vLocal.y));',
      ' float ndl = max(dot(N,normalize(uSunDir)),0.0);',
      ' vec3 amb = mix(uAmbGround,uAmbSky,N.y*0.5+0.5)*uAmbInt;',
      ' vec3 col = base*(amb + uSunColor*ndl*uSunInt)*uLightScale;',
      ' if(up < 0.25){',
      '   float hc;',
      '   if(abs(N.x)>0.55) hc = vLocal.z*vSize.z; else hc = vLocal.x*vSize.x;',
      '   float vc = vLocal.y*vSize.y;',
      '   vec2 cell = vec2(floor(hc/3.4), floor(vc/3.2));',
      '   vec2 f = vec2(fract(hc/3.4), fract(vc/3.2));',
      '   float inWin = step(0.30,f.x)*step(f.x,0.70)*step(0.30,f.y)*step(f.y,0.70);',
      '   float r = hash2(cell+vec2(vSeed*37.0,vSeed*91.0));',
      '   float lit = step(r,uLitFrac);',
      '   float flick = 0.75+0.25*hash2(cell+3.7);',
      '   col += uWindowColor*inWin*lit*uWindowInt*flick;',
      ' }',
      ' gl_FragColor = vec4(col,1.0);',
      ' #include <fog_fragment>',
      '}',
    ].join('\n'),
  });

  const group = new THREE.Group();
  const dummy = new THREE.Object3D();
  KINDS.forEach((kind, k) => {
    const list = buckets[k];
    if (!list.length) return;
    const geo = makeHouseGeometry(kind);
    const mesh = new THREE.InstancedMesh(geo, mat, list.length);
    const roofAttr = new Float32Array(list.length * 3);
    const seedAttr = new Float32Array(list.length);
    const scaleAttr = new Float32Array(list.length * 3);
    let used = 0;
    for (const i of list) {
      const o = i * 8;
      const gy = sampleHeight(flat[o], flat[o + 1]);
      if (gy === null) continue;
      dummy.position.set(flat[o], gy - 0.35, -flat[o + 1]);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(flat[o + 2], flat[o + 4], flat[o + 3]);
      dummy.updateMatrix();
      mesh.setMatrixAt(used, dummy.matrix);
      roofAttr[used * 3] = flat[o + 5] / 255;
      roofAttr[used * 3 + 1] = flat[o + 6] / 255;
      roofAttr[used * 3 + 2] = flat[o + 7] / 255;
      seedAttr[used] = (i % 9973) / 9973;
      scaleAttr[used * 3] = flat[o + 2];
      scaleAttr[used * 3 + 1] = flat[o + 4];
      scaleAttr[used * 3 + 2] = flat[o + 3];
      used++;
    }
    mesh.count = used;
    mesh.instanceMatrix.needsUpdate = true;
    geo.setAttribute('aRoof', new THREE.InstancedBufferAttribute(roofAttr.subarray(0, used * 3), 3));
    geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seedAttr.subarray(0, used), 1));
    geo.setAttribute('aSize', new THREE.InstancedBufferAttribute(scaleAttr.subarray(0, used * 3), 3));
    mesh.frustumCulled = false;
    group.add(mesh);
  });
  group.userData.counts = buckets.map(b => b.length);
  group.userData.material = mat;
  return group;
}

/* --------------------------------------------------------------- terrain */
function buildTerrain({ heights, shape, meta, ground, segd }) {
  const GH0 = shape[0], GW0 = shape[1];
  const GH = Math.max(8, Math.round(GH0 / segd));
  const GW = Math.max(8, Math.round(GW0 / segd));
  const geo = new THREE.PlaneGeometry(meta.width_m, meta.depth_m, GW - 1, GH - 1);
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

  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.96, metalness: 0.0 });

  mat.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, ground);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorldXYZ;')
      .replace('#include <begin_vertex>',
        '#include <begin_vertex>\nvWorldXYZ = (modelMatrix * vec4(transformed,1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', [
        '#include <common>',
        'varying vec3 vWorldXYZ;',
        GROUND_GLSL,
      ].join('\n'))
      .replace('#include <map_fragment>', 'diffuseColor.rgb *= groundColor(vWorldXYZ) * groundAO(vWorldXYZ);');
  };
  mat.customProgramCacheKey = () => 'itomori-terrain-ground';

  const mesh = new THREE.Mesh(geo, mat);
  // PlaneGeometry is centred on its own origin; shift so column 0 / row 0
  // land on the ROI's west (lon_w) and north (lat_n) corner.
  mesh.position.set(meta.width_m / 2, 0, -meta.depth_m / 2);
  return { mesh, gw: GW, gh: GH };
}

/* ------------------------------------------------------------------ world */
export function createWorld(opts) {
  const {
    renderer, meta, heights, shape, buildings, lakePoly, ridgeData,
    farTex, midTex, nearTex, ultraTex, lakeDistTex, aoTex, segd = 1, useBloom = true, width, height,
  } = opts;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(44, width / height, 5, 60000);

  const lonW = meta.lon_w, latS = meta.lat_s;
  const mLon = 111320 * Math.cos(36.15 * Math.PI / 180);
  const xOf = lon => (lon - lonW) * mLon;
  const zOf = lat => -(lat - latS) * 111320;

  const GH0 = shape[0], GW0 = shape[1];
  function sampleHeight(x, y) {
    const u = x / meta.width_m, v = y / meta.depth_m;
    if (u < 0 || u > 1 || v < 0 || v > 1) return null;
    const ix = Math.min(GW0 - 1, Math.max(0, Math.round(u * (GW0 - 1))));
    // grid row 0 is NORTH; v is north-positive metres -> invert
    const iy = Math.min(GH0 - 1, Math.max(0, Math.round((1 - v) * (GH0 - 1))));
    const h = heights[iy * GW0 + ix];
    if (!(h > 400)) return null;
    if (h < meta.water_el + 0.5) return null;
    return h;
  }

  const sunDir = new THREE.Vector3(0, 1, 0);
  const sunLight = new THREE.DirectionalLight(0xffffff, 1);
  scene.add(sunLight);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x404040, 1);
  scene.add(hemi);

  // 三层地表：远景全幅、中景 z17 窗口、近景 z18 窗口
  const mid = meta.mid, near = meta.near;
  const mx0 = xOf(mid.lon_w), mx1 = xOf(mid.lon_e);
  const mz1 = zOf(mid.lat_s), mz0 = zOf(mid.lat_n);
  const nx0 = xOf(near.lon_w), nx1 = xOf(near.lon_e);
  const nz1 = zOf(near.lat_s), nz0 = zOf(near.lat_n);
  const ultra = meta.ultra || null;
  const ux0 = ultra ? xOf(ultra.lon_w) : 0, ux1 = ultra ? xOf(ultra.lon_e) : 1;
  const uz1 = ultra ? zOf(ultra.lat_s) : 0, uz0 = ultra ? zOf(ultra.lat_n) : 1;
  const ao = meta.ao || null;
  const ax0 = ao ? xOf(ao.lon_w) : 0, ax1 = ao ? xOf(ao.lon_e) : 1;
  const az1 = ao ? zOf(ao.lat_s) : 0, az0 = ao ? zOf(ao.lat_n) : 1;
  const ground = {
    uGroundFar: { value: farTex },
    uGroundMid: { value: midTex },
    uGroundNear: { value: nearTex },
    uGroundUltra: { value: ultraTex || nearTex },
    uFarSize: { value: new THREE.Vector2(meta.width_m, meta.depth_m) },
    uMidRect: { value: new THREE.Vector4(mx0, mz1, mx1 - mx0, mz1 - mz0) },
    uNearRect: { value: new THREE.Vector4(nx0, nz1, nx1 - nx0, nz1 - nz0) },
    uMidCenter: { value: new THREE.Vector2((mx0 + mx1) / 2, (mz0 + mz1) / 2) },
    uNearCenter: { value: new THREE.Vector2((nx0 + nx1) / 2, (nz0 + nz1) / 2) },
    uMidFade: { value: mid.fade },
    uNearInner: { value: near.fade_inner },
    uNearOuter: { value: near.fade_outer },
    uUltraRect: { value: new THREE.Vector4(ux0, uz1, Math.max(1, ux1 - ux0), Math.max(1, uz1 - uz0)) },
    uUltraCenter: { value: new THREE.Vector2((ux0 + ux1) / 2, (uz0 + uz1) / 2) },
    uUltraInner: { value: ultra ? ultra.fade_inner : 1 },
    uUltraOuter: { value: ultra ? ultra.fade_outer : 2 },
    uAO: { value: aoTex },
    uAORect: { value: new THREE.Vector4(ax0, az1, Math.max(1, ax1 - ax0), Math.max(1, az1 - az0)) },
  };

  const terrain = buildTerrain({ heights, shape, meta, ground, segd, xOf, zOf });
  scene.add(terrain.mesh);

  const water = makeWater(lakePoly.poly, sunDir);
  water.position.y = meta.water_el + 0.08;
  if (lakeDistTex && meta.lake_dist) {
    water.material.uniforms.uLakeDist.value = lakeDistTex;
    water.material.uniforms.uLakeRect.value.set(
      meta.lake_dist.x_min, meta.lake_dist.y_max,
      meta.lake_dist.size_x, meta.lake_dist.size_y);
    water.material.uniforms.uLakeDistMax.value = meta.lake_dist.max_m;
  }
  scene.add(water);

  const skyMesh = makeSky(sunDir);
  scene.add(skyMesh);

  const ridges = makeRidges(ridgeData.layers, sunDir);
  scene.add(ridges);

  const bmesh = makeBuildings(buildings.data, buildings.count, sampleHeight, ground);
  scene.add(bmesh);

  scene.fog = new THREE.FogExp2(0x2c4674, 0.000105);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  let bloom = null;
  if (useBloom) {
    bloom = new UnrealBloomPass(
      new THREE.Vector2(Math.max(64, width >> 1), Math.max(64, height >> 1)), 0.4, 0.42, 0.78);
    composer.addPass(bloom);
  }
  composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader);
  composer.addPass(grade);

  /* ---- 把一整套状态写进场景 ---- */
  const bu = bmesh.userData.material.uniforms;
  const su = skyMesh.material.uniforms;
  const wu = water.material.uniforms;
  const ru = ridges.children.map(m => m.material.uniforms);

  function apply(state) {
    const az = state.sunAz * DEG, alt = state.sunAlt * DEG;
    sunDir.set(Math.sin(az) * Math.cos(alt), Math.sin(alt), -Math.cos(az) * Math.cos(alt)).normalize();

    sunLight.position.copy(sunDir).multiplyScalar(1000);
    sunLight.color.copy(state.sunColor);
    sunLight.intensity = state.sunInt;
    hemi.color.copy(state.ambSky);
    hemi.groundColor.copy(state.ambGround);
    hemi.intensity = state.ambInt;

    bu.uSunDir.value.copy(sunDir);
    bu.uSunColor.value.copy(state.sunColor);
    bu.uSunInt.value = state.sunInt;
    bu.uAmbSky.value.copy(state.ambSky);
    bu.uAmbGround.value.copy(state.ambGround);
    bu.uAmbInt.value = state.ambInt;
    bu.uLitFrac.value = state.litFrac;
    bu.uWindowColor.value.copy(state.windowColor);
    bu.uWindowInt.value = state.windowInt;
    bu.uWallTint.value.copy(state.wallTint);

    su.uZenith.value.copy(state.skyZenith);
    su.uHorizon.value.copy(state.skyHorizon);
    su.uMid.value.copy(state.skyMid);
    su.uHorizonCool.value.copy(state.skyHorizonCool);
    su.uGround.value.copy(state.skyGround);
    su.uSunColor.value.copy(state.skySunColor);
    su.uSunDir.value.copy(sunDir);
    su.uSunInt.value = state.skySunInt;
    su.uHaze.value = state.skyHaze;
    su.uCloud.value = state.skyCloud;

    wu.uDeep.value.copy(state.waterDeep);
    wu.uShallow.value.copy(state.waterShallow);
    wu.uSun.value.copy(state.waterSun);
    wu.uSunDir.value.copy(sunDir);
    wu.uRipple.value = state.waterRipple;
    wu.uSpec.value = state.waterSpec;
    wu.uZenith.value.copy(state.skyZenith);
    wu.uHorizon.value.copy(state.skyHorizon);
    wu.uMid.value.copy(state.skyMid);
    wu.uHorizonCool.value.copy(state.skyHorizonCool);
    wu.uGround.value.copy(state.skyGround);
    wu.uSunColor.value.copy(state.skySunColor);
    wu.uSunInt.value = state.skySunInt;
    wu.uHaze.value = state.skyHaze;
    wu.uCloud.value = state.skyCloud;
    wu.uFogColor.value.copy(state.fogColor);
    wu.uFogDensity.value = state.fogDensity;

    ru.forEach(u => {
      u.uSunDir.value.copy(sunDir);
      u.uSunColor.value.copy(state.skySunColor);
      u.uSky.value.copy(state.skyHorizonCool);
      u.uWarm.value = state.ridgeWarm;
      u.uAerial.value = state.aerial;
      u.uOpacity.value = state.ridgeOpacity;
    });
    ridges.children.forEach((m, i) => {
      m.material.uniforms.uNear.value.copy(state.ridgeNear);
      m.material.uniforms.uFar.value.copy(state.ridgeFar);
    });

    scene.fog.color.copy(state.fogColor);
    scene.fog.density = state.fogDensity;

    grade.uniforms.uVignette.value = state.vignette;
    grade.uniforms.uCoolAmt.value = state.coolAmt;
    grade.uniforms.uCool.value.copy(state.gradeCool);

    if (bloom) {
      bloom.strength = state.bloomStrength;
      bloom.radius = state.bloomRadius;
      bloom.threshold = state.bloomThreshold;
    }
    renderer.toneMappingExposure = state.exposure;
  }

  function resize(w, h) {
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    if (bloom) bloom.setSize(w, h);
  }

  function render(now) {
    skyMesh.position.copy(camera.position);
    ridges.position.set(camera.position.x, 0, camera.position.z);
    wu.uTime.value = now * 0.001;
    composer.render();
  }

  return {
    scene, camera, composer, apply, resize, render, sampleHeight, xOf, zOf,
    sunDir, meta,
    counts: { buildings: bmesh.userData.counts.reduce((a, b) => a + b, 0), terrain: [terrain.gw, terrain.gh] },
  };
}

export { COLOR_KEYS, NUMBER_KEYS };
