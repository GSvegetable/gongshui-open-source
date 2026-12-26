/* ===========================================================================
   Cloud Ridge Descent — post processing (bloom, god rays, grade)
   =========================================================================== */
(function () {
  'use strict';
  var CR = (window.CR = window.CR || {});

  var fsVert = [
    'varying vec2 vUv;',
    'void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }'
  ].join('\n');

  var brightFrag = [
    'varying vec2 vUv; uniform sampler2D uTex; uniform float uThreshold; uniform float uKnee;',
    'void main(){',
    '  vec3 c = texture2D(uTex, vUv).rgb;',
    '  float br = max(c.r, max(c.g, c.b));',
    '  float soft = clamp(br - uThreshold + uKnee, 0.0, 2.0*uKnee);',
    '  soft = soft*soft/(4.0*uKnee + 1e-5);',
    '  float k = max(soft, br - uThreshold)/max(br, 1e-5);',
    '  gl_FragColor = vec4(c*k, 1.0);',
    '}'
  ].join('\n');

  var downFrag = [
    'varying vec2 vUv; uniform sampler2D uTex; uniform vec2 uTexel;',
    'void main(){',
    '  vec2 t = uTexel;',
    '  vec3 a = texture2D(uTex, vUv + t*vec2(-1.0, 1.0)).rgb;',
    '  vec3 b = texture2D(uTex, vUv + t*vec2( 0.0, 1.0)).rgb;',
    '  vec3 c = texture2D(uTex, vUv + t*vec2( 1.0, 1.0)).rgb;',
    '  vec3 d = texture2D(uTex, vUv + t*vec2(-0.5, 0.5)).rgb;',
    '  vec3 e = texture2D(uTex, vUv + t*vec2( 0.5, 0.5)).rgb;',
    '  vec3 f = texture2D(uTex, vUv + t*vec2(-1.0, 0.0)).rgb;',
    '  vec3 g = texture2D(uTex, vUv).rgb;',
    '  vec3 h = texture2D(uTex, vUv + t*vec2( 1.0, 0.0)).rgb;',
    '  vec3 i = texture2D(uTex, vUv + t*vec2(-0.5,-0.5)).rgb;',
    '  vec3 j = texture2D(uTex, vUv + t*vec2( 0.5,-0.5)).rgb;',
    '  vec3 k = texture2D(uTex, vUv + t*vec2(-1.0,-1.0)).rgb;',
    '  vec3 l = texture2D(uTex, vUv + t*vec2( 0.0,-1.0)).rgb;',
    '  vec3 m = texture2D(uTex, vUv + t*vec2( 1.0,-1.0)).rgb;',
    '  vec3 o = (d+e+i+j)*0.5*0.25 + (a+b+g+f)*0.125*0.5 + (b+c+h+g)*0.125*0.5 + (f+g+l+k)*0.125*0.5 + (g+h+m+l)*0.125*0.5;',
    '  gl_FragColor = vec4(o, 1.0);',
    '}'
  ].join('\n');

  var upFrag = [
    'varying vec2 vUv; uniform sampler2D uTex; uniform vec2 uTexel;',
    'void main(){',
    '  vec2 t = uTexel;',
    '  vec3 s = texture2D(uTex, vUv + t*vec2(-1.0, 1.0)).rgb',
    '         + texture2D(uTex, vUv + t*vec2( 0.0, 1.0)).rgb*2.0',
    '         + texture2D(uTex, vUv + t*vec2( 1.0, 1.0)).rgb',
    '         + texture2D(uTex, vUv + t*vec2(-1.0, 0.0)).rgb*2.0',
    '         + texture2D(uTex, vUv).rgb*4.0',
    '         + texture2D(uTex, vUv + t*vec2( 1.0, 0.0)).rgb*2.0',
    '         + texture2D(uTex, vUv + t*vec2(-1.0,-1.0)).rgb',
    '         + texture2D(uTex, vUv + t*vec2( 0.0,-1.0)).rgb*2.0',
    '         + texture2D(uTex, vUv + t*vec2( 1.0,-1.0)).rgb;',
    '  gl_FragColor = vec4(s/16.0, 1.0);',
    '}'
  ].join('\n');

  var rayFrag = [
    'varying vec2 vUv; uniform sampler2D uTex; uniform vec2 uSunUv;',
    'uniform float uDensity; uniform float uDecay; uniform float uWeight;',
    'void main(){',
    '  vec2 delta = (vUv - uSunUv) * (uDensity/16.0);',
    '  vec2 uv = vUv;',
    '  float illum = 1.0;',
    '  vec3 acc = vec3(0.0);',
    '  for(int i=0;i<16;i++){',
    '    uv -= delta;',
    '    acc += texture2D(uTex, clamp(uv, 0.0, 1.0)).rgb * illum * uWeight;',
    '    illum *= uDecay;',
    '  }',
    '  gl_FragColor = vec4(acc/16.0, 1.0);',
    '}'
  ].join('\n');

  var compositeFrag = [
    'varying vec2 vUv;',
    'uniform sampler2D uScene; uniform sampler2D uBloom; uniform sampler2D uRays;',
    'uniform vec2 uResolution;',
    'uniform float uExposure; uniform float uBloomAmt; uniform float uRayAmt;',
    'uniform float uSpeed; uniform float uTime; uniform float uVignette; uniform float uGrain;',
    'uniform float uFlash;',
    'vec3 aces(vec3 x){',
    '  float a=2.51,b=0.03,c=2.43,d=0.59,e=0.14;',
    '  return clamp((x*(a*x+b))/(x*(c*x+d)+e), 0.0, 1.0);',
    '}',
    'void main(){',
    '  vec2 uv = vUv;',
    '  vec2 cc = uv - 0.5;',
    '  float r2 = dot(cc,cc);',
    '  float ca = (0.0012 + uSpeed*0.0055) * (0.35 + r2*3.0);',
    '  vec3 col;',
    '  col.r = texture2D(uScene, uv + cc*ca).r;',
    '  col.g = texture2D(uScene, uv).g;',
    '  col.b = texture2D(uScene, uv - cc*ca).b;',
    '  if(uSpeed > 0.02){',
    '    vec3 acc = vec3(0.0); float wsum = 0.0;',
    '    float amt = uSpeed * 0.16 * smoothstep(0.015, 0.28, r2);',
    '    for(int i=0;i<8;i++){',
    '      float t = float(i)/7.0;',
    '      vec2 su = 0.5 + cc*(1.0 - t*amt);',
    '      float w = 1.0 - t*0.5;',
    '      acc += texture2D(uScene, su).rgb * w; wsum += w;',
    '    }',
    '    col = mix(col, acc/wsum, clamp(uSpeed*0.8, 0.0, 0.8));',
    '  }',
    '  col += texture2D(uBloom, uv).rgb * uBloomAmt;',
    '  col += texture2D(uRays, uv).rgb * uRayAmt;',
    '  col *= uExposure;',
    '  col += uFlash;',
    '  col = aces(col);',
    '  float lum = dot(col, vec3(0.2126,0.7152,0.0722));',
    '  col = mix(col, col*vec3(0.90,0.97,1.14), (1.0 - smoothstep(0.0,0.5,lum))*0.55);',
    '  col = mix(col, col*vec3(1.07,1.01,0.94), smoothstep(0.5,1.0,lum)*0.5);',
    '  col *= 1.0 - uVignette*pow(clamp(r2*2.4,0.0,1.0),1.45);',
    '  float g = fract(sin(dot(uv*uResolution + vec2(uTime*37.0, uTime*17.0), vec2(12.9898,78.233)))*43758.5453);',
    '  col += (g-0.5)*uGrain;',
    '  col = pow(max(col, 0.0), vec3(1.0/2.2));',
    '  gl_FragColor = vec4(col, 1.0);',
    '}'
  ].join('\n');

  CR.POST = {
    fsVert: fsVert, brightFrag: brightFrag, downFrag: downFrag,
    upFrag: upFrag, rayFrag: rayFrag, compositeFrag: compositeFrag
  };
})();
