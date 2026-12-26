/* ===========================================================================
   Cloud Ridge Descent — scene shaders (terrain, props, sky, particles, tracks)
   =========================================================================== */
(function () {
  'use strict';
  var CR = (window.CR = window.CR || {});
  var G = CR.GLSL;

  /* ------------------------------------------------------------- terrain -- */
  var terrainVert = [
    'uniform vec2 uOrigin; uniform float uYBias;',
    'varying vec3 vWorld; varying vec3 vNormal; varying float vSlope;',
    'void main(){',
    '  vec2 wxz = position.xz + uOrigin;',
    '  float h = terrainH(wxz);',
    '  vec3 wp = vec3(wxz.x, h - uYBias, wxz.y);',
    '  float e = 1.5;',
    '  float hx = terrainH(wxz + vec2(e,0.0)) - terrainH(wxz - vec2(e,0.0));',
    '  float hz = terrainH(wxz + vec2(0.0,e)) - terrainH(wxz - vec2(0.0,e));',
    '  vNormal = normalize(vec3(-hx, 2.0*e, -hz));',
    '  vWorld = wp;',
    '  vSlope = 1.0 - vNormal.y;',
    '  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);',
    '}'
  ].join('\n');

  var terrainFrag = [
    'varying vec3 vWorld; varying vec3 vNormal; varying float vSlope; uniform float uDebug;',
    'vec3 bumpNormal(vec3 N, vec3 wp, float h, float strength){',
    '  vec3 dpdx = dFdx(wp), dpdy = dFdy(wp);',
    '  float dhdx = dFdx(h), dhdy = dFdy(h);',
    '  vec3 r1 = cross(dpdy, N), r2 = cross(N, dpdx);',
    '  float det = dot(dpdx, r1);',
    '  vec3 grad = sign(det) * (dhdx*r1 + dhdy*r2);',
    '  return normalize(abs(det)*N - strength*grad);',
    '}',
    'void main(){',
    '  vec3 N = normalize(vNormal);',
    '  vec3 toCam = uCamPos - vWorld;',
    '  float dist = length(toCam);',
    '  vec3 V = toCam/max(dist,1e-4);',
    /* snow / rock mix */
    '  float px = max(fwidth(vWorld.x), fwidth(vWorld.z));',
    '  float fadeN = 1.0 - smoothstep(0.25, 2.2, px);',
    '  float fadeF = 1.0 - smoothstep(0.03, 0.35, px);',
    '  float rn = mix(0.5, fbm(vWorld.xz*0.055, 3)*0.5+0.5, fadeN);',
    '  float rock = smoothstep(0.16, 0.40, vSlope + (rn-0.5)*0.16);',
    '  rock *= smoothstep(-0.25, 0.35, fbm(vWorld.xz*0.008, 2));',
    '  vec3 snowAlb = vec3(0.800, 0.838, 0.910);',
    '  vec3 rockAlb = vec3(0.075,0.070,0.066) * (0.55 + 0.9*rn);',
    '  vec3 albedo = mix(snowAlb, rockAlb, rock);',
    /* wind ripples + micro texture on the snow.
       every octave is faded out once its period drops below the pixel
       footprint, otherwise the noise lattice aliases into a moire grid. */
    '  float pxF = max(fwidth(vWorld.x), fwidth(vWorld.z));',
    '  float w1 = 1.0 - smoothstep(0.16, 0.42, pxF*2.3);',
    '  float w2 = 1.0 - smoothstep(0.16, 0.42, pxF*9.1);',
    '  float w3 = 1.0 - smoothstep(0.16, 0.42, pxF*31.0);',
    '  float micro = pnoise(vWorld.xz*2.3)*0.16*w1 + pnoise(vWorld.xz*9.1)*0.07*w2 + pnoise(vWorld.xz*31.0)*0.02*w3;',
    '  float ws = 1.0 - smoothstep(0.16, 0.42, pxF*0.35);',
    '  float sastrugi = pnoise(vWorld.xz*vec2(0.35,0.06))*0.22*ws;',
    /* mid scale relief (11 m) - shading only, so the physics surface
       stays perfectly smooth and can never trap the skier */
    '  float wm = 1.0 - smoothstep(0.16, 0.42, pxF*0.09);',
    '  float wm2 = 1.0 - smoothstep(0.16, 0.42, pxF*0.26);',
    '  float relief = pnoise(vWorld.xz*0.09)*0.72*wm + pnoise(vWorld.xz*0.26)*0.22*wm2;',
    '  if(pxF < 0.55){',
    '    N = bumpNormal(N, vWorld, micro + sastrugi + relief, 0.30*(1.0-rock)*(1.0-rock));',
    '  }',
    /* ice crust patches: smoother, brighter specular */
    '  float crust = smoothstep(0.55, 0.85, mix(0.5, fbm(vWorld.xz*0.035, 3)*0.5+0.5, fadeN)) * (1.0-rock) * fadeF;',
    '  float rough = mix(mix(0.40, 0.16, crust), 0.78, rock);',
    '  rough = mix(rough, 0.72, 1.0-fadeN);',
    '  float shadow = shadowAt(vWorld, N);',
    '  if(uDebug > 0.5){ gl_FragColor = vec4(vec3(shadow), 1.0); return; }',
    '  float ao = mix(1.0, 0.72, rock) * (0.86 + 0.14*N.y);',
    '  float specFade = 1.0 - smoothstep(0.20, 1.40, px);',
    '  vec3 col = shadeSurface(albedo, N, V, vWorld, rough, 0.045, shadow, mix(0.20,0.02,rock), ao, specFade);',
    /* snow glints: crisp specular where the crust catches the sun */
    '  vec3 H = normalize(uSunDir + V);',
    '  float glint = pow(max(dot(N,H),0.0), mix(60.0, 900.0, crust)) * crust * shadow;',
    '  col += uSunColor * glint * 0.7;',
    '  col = applyFog(col, vWorld, uCamPos);',
    '  gl_FragColor = vec4(col, 1.0);',
    '}'
  ].join('\n');

  /* --------------------------------------------------------------- props -- */
  var propVert = [
    'attribute vec3 aColor;',
    'varying vec3 vWorld; varying vec3 vNormal; varying vec3 vColor; varying float vUp;',
    'uniform float uWind;',
    'void main(){',
    '  vec3 pos = position;',
    '  vec3 wp; vec3 nrm;',
    '  #ifdef USE_INSTANCING',
    '    mat4 im = instanceMatrix;',
    '    float seed = fract(sin(dot(im[3].xyz, vec3(12.9898,78.233,45.164))) * 43758.5453);',
    '    float sway = sin(uTime*1.6 + seed*41.0) * uWind * max(0.0, pos.y - 0.4);',
    '    vec3 ip = vec3(im[3].x + sway*0.30, im[3].y, im[3].z + sway*0.18);',
    '    wp = (im * vec4(pos,1.0)).xyz; wp.x += sway*0.30; wp.z += sway*0.18;',
    '    nrm = normalize(mat3(im) * normal);',
    '    vColor = aColor * mix(vec3(0.80,0.88,0.84), vec3(1.15,1.06,0.98), seed);',
    '  #else',
    '    wp = (modelMatrix * vec4(pos,1.0)).xyz;',
    '    nrm = normalize(normalMatrix * normal);',
    '    vColor = aColor;',
    '  #endif',
    '  vWorld = wp; vNormal = nrm; vUp = normal.y;',
    '  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);',
    '}'
  ].join('\n');

  var propFrag = [
    'varying vec3 vWorld; varying vec3 vNormal; varying vec3 vColor; varying float vUp;',
    'uniform float uSnowOn; uniform float uRough;',
    'void main(){',
    '  vec3 N = normalize(vNormal);',
    '  vec3 toCam = uCamPos - vWorld;',
    '  float dist = length(toCam);',
    '  vec3 V = toCam/max(dist,1e-4);',
    '  vec3 albedo = vColor;',
    '  float rough = uRough;',
    '  if(uSnowOn > 0.5){',
    '    float cap = smoothstep(0.18, 0.72, vUp);',
    '    float br = fbm(vWorld.xz*3.0 + vWorld.y*2.0, 2)*0.5+0.5;',
    '    cap *= smoothstep(0.25, 0.72, br);',
    '    albedo = mix(albedo, vec3(0.86,0.89,0.95), cap*0.88);',
    '    rough = mix(rough, 0.34, cap);',
    '  }',
    '  float shadow = shadowAt(vWorld, N);',
    '  float ao = mix(0.55, 1.0, clamp(vUp*0.5+0.6, 0.0, 1.0));',
    '  vec3 col = shadeSurface(albedo, N, V, vWorld, rough, 0.04, shadow, 0.12, ao, 1.0);',
    '  col = applyFog(col, vWorld, uCamPos);',
    '  gl_FragColor = vec4(col, 1.0);',
    '}'
  ].join('\n');

  /* -------------------------------------------------------- depth (shadow) */
  var depthVert = [
    'uniform vec2 uOrigin; uniform float uYBias; uniform mat4 uLightVP;',
    'void main(){',
    '  vec2 wxz = position.xz + uOrigin;',
    '  float h = terrainH(wxz);',
    '  vec3 wp = vec3(wxz.x, h - uYBias, wxz.y);',
    '  gl_Position = uLightVP * vec4(wp, 1.0);',
    '}'
  ].join('\n');

  var depthFrag = [
    'vec4 packDepthF(float v){',
    '  vec4 enc = fract(vec4(1.0,255.0,65025.0,16581375.0) * v);',
    '  enc -= enc.yzww * vec4(1.0/255.0,1.0/255.0,1.0/255.0,0.0);',
    '  return enc;',
    '}',
    'void main(){ gl_FragColor = packDepthF(gl_FragCoord.z); }'
  ].join('\n');

  var propDepthVert = [
    'uniform mat4 uLightVP;',
    'void main(){',
    '  vec3 wp;',
    '  #ifdef USE_INSTANCING',
    '    wp = (instanceMatrix * vec4(position,1.0)).xyz;',
    '  #else',
    '    wp = (modelMatrix * vec4(position,1.0)).xyz;',
    '  #endif',
    '  gl_Position = uLightVP * vec4(wp, 1.0);',
    '}'
  ].join('\n');

  /* ------------------------------------------------------------- the sky -- */
  var skyLutFrag = [
    'varying vec2 vUv; uniform vec3 uSunDir; uniform float uIntensity;',
    'void main(){',
    '  float az = (vUv.x - 0.5) * 6.2831853;',
    '  float el = (vUv.y - 0.5) * 3.14159265;',
    '  vec3 dir = vec3(cos(el)*sin(az), sin(el), cos(el)*cos(az));',
    '  vec3 col = atmosphere(dir, uSunDir, uIntensity);',
    '  gl_FragColor = vec4(col, 1.0);',
    '}'
  ].join('\n');

  var skyVert = [
    'varying vec2 vUv;',
    'void main(){ vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }'
  ].join('\n');

  var skyFrag = [
    'varying vec2 vUv;',
    'uniform sampler2D uLut; uniform mat4 uInvVP; uniform vec3 uCamPos;',
    'uniform vec3 uSunDir; uniform vec3 uSunColor; uniform vec3 uSkyTint;',
    'uniform vec3 uCloudLit; uniform vec3 uCloudDark; uniform float uTime;',
    'uniform float uCloudY; uniform float uCloudCover;',
    'float cloudDensity(vec2 p){',
    '  vec2 q = p*0.00028 + vec2(uTime*0.0032, uTime*0.0011);',
    '  float d = fbm(q, 4)*0.5+0.5;',
    '  float b = ridged(q*2.3, 3);',
    '  return clamp(d*0.75 + b*0.45 - 0.18, 0.0, 1.0);',
    '}',
    'void main(){',
    '  vec4 p = uInvVP * vec4(vUv*2.0-1.0, 1.0, 1.0);',
    '  vec3 rd = normalize(p.xyz/p.w - uCamPos);',
    /* atmosphere from the LUT */
    '  float az = atan(rd.x, rd.z)/6.2831853 + 0.5;',
    '  float el = asin(clamp(rd.y,-1.0,1.0))/3.14159265 + 0.5;',
  '  vec3 col = texture2D(uLut, vec2(az, el)).rgb;',
    /* single scattering alone is far too saturated - desaturate it */
    '  col = mix(col, vec3(dot(col, vec3(0.3333))), 0.38);',
    '  col *= uSkyTint;',
    /* sun disc + glow */
    '  float cosA = dot(rd, uSunDir);',
    '  float disc = smoothstep(0.99988, 0.99996, cosA);',
    '  col += uSunColor * disc * 24.0;',
    '  col += uSunColor * pow(max(cosA,0.0), 1400.0) * 2.2;',
    '  col += uSunColor * pow(max(cosA,0.0), 60.0) * 0.11;',
    /* cirrus */
    '  if(rd.y > 0.008){',
    '    float t = 11000.0/rd.y;',
    '    vec2 cp = uCamPos.xz + rd.xz*t;',
    '    float c = fbm(cp*0.000035 + vec2(uTime*0.0007, 0.0), 4)*0.5+0.5;',
    '    float a = smoothstep(0.52, 0.86, c) * 0.26 * smoothstep(0.01, 0.16, rd.y);',
    '    col = mix(col, uCloudLit*0.40 + uSunColor*0.04, a);',
    '  }',
    /* the cloud sea below */
    '  if(rd.y < -0.0025){',
    '    float t = (uCloudY - uCamPos.y)/rd.y;',
    '    if(t > 0.0){',
    '      vec2 cp = uCamPos.xz + rd.xz*t;',
    '      float d = cloudDensity(cp);',
    '      vec2 sunOff = normalize(uSunDir.xz + vec2(1e-4, 0.0))*2600.0;',
    '      float dl = cloudDensity(cp + sunOff);',
    '      float lit = clamp((dl - d)*3.4 + 0.46, 0.0, 1.0);',
    '      float cov = smoothstep(0.28, 0.58, d) * uCloudCover;',
    '      float far = exp(-t*0.000016);',
    '      float a = cov * far;',
    '      vec3 cc = mix(uCloudDark, uCloudLit, lit);',
    '      cc += uSunColor*0.16*pow(lit,3.0);',
    '      col = mix(col, cc, clamp(a,0.0,1.0));',
    '    }',
    '  }',
    '  gl_FragColor = vec4(col, 1.0);',
    '}'
  ].join('\n');

  /* ----------------------------------------------------------- particles -- */
  var partVert = [
    'attribute float aBirth; attribute float aLife; attribute float aSize; attribute float aSeed;',
    'varying float vAlpha; varying float vSeed;',
    'void main(){',
    '  float t = (uTime - aBirth)/aLife;',
    '  vAlpha = (t < 0.0 || t > 1.0) ? 0.0 : (1.0-t)*(1.0-t);',
    '  vSeed = aSeed;',
    '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
    '  float sz = aSize * (260.0/max(-mv.z, 1.0)) * (0.55 + 0.9*t);',
    '  gl_PointSize = clamp(sz, 1.0, 160.0);',
    '  gl_Position = projectionMatrix * mv;',
    '}'
  ].join('\n');

  var partFrag = [
    'varying float vAlpha; varying float vSeed;',
    'void main(){',
    '  vec2 c = gl_PointCoord - 0.5;',
    '  float d = length(c);',
    '  float a = smoothstep(0.5, 0.06, d);',
    '  a *= vAlpha;',
    '  if(a < 0.004) discard;',
    '  vec3 col = mix(vec3(0.80,0.86,0.97), vec3(1.0,0.99,0.96), vSeed);',
    '  gl_FragColor = vec4(col, a*0.85);',
    '}'
  ].join('\n');

  /* -------------------------------------------------------------- tracks -- */
  var trackVert = [
    'attribute float aBirth; attribute float aSide;',
    'varying float vFade; varying float vSide;',
    'uniform float uFadeTime;',
    'void main(){',
    '  vFade = clamp(1.0 - (uTime - aBirth)/uFadeTime, 0.0, 1.0);',
    '  vSide = aSide;',
    '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
    '}'
  ].join('\n');

  var trackFrag = [
    'varying float vFade; varying float vSide;',
    'void main(){',
    '  float e = 1.0 - abs(vSide);',
    '  float groove = smoothstep(0.0, 0.42, e);',
    '  vec3 col = mix(vec3(0.46,0.55,0.72), vec3(0.72,0.80,0.93), groove);',
    '  gl_FragColor = vec4(col, vFade*groove*0.42);',
    '}'
  ].join('\n');

  CR.SH = {
    terrainVert: terrainVert, terrainFrag: terrainFrag,
    propVert: propVert, propFrag: propFrag,
    depthVert: depthVert, depthFrag: depthFrag, propDepthVert: propDepthVert,
    skyLutFrag: skyLutFrag, skyVert: skyVert, skyFrag: skyFrag,
    partVert: partVert, partFrag: partFrag,
    trackVert: trackVert, trackFrag: trackFrag
  };
})();
