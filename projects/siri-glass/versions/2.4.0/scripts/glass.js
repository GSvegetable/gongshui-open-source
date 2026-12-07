/* Siri Glass 2.4.0 · WebGL2 液态玻璃渲染器（灵动岛 → Siri 气泡）
 *
 * 以 2.2.0 为基线（2.3.0 的黑顶比例 / 第四色层改动已撤回），
 * 所有视觉常数集中到 TUNING，可用 URL 参数实时覆盖，例如：
 *   index.html?rimTop=0.2&waveGain=0.5&specPow=60
 * 默认值 = 2.2.0 的数值，唯一新增项 rimTop 默认 0.10。
 *
 * 材质取 Apple Liquid Glass 的 crystal 档：无磨砂、整体穹顶折射、
 * 边缘倒像与彩虹带、底缘强高光。
 */

(function (global) {
  'use strict';

  /* ───────────────────────── 可调参数 ───────────────────────── */
  const TUNING = {
    /* Siri GLSL 声波 / 流体圆点的整体增益 */
    waveGain: 0.62,
    /* 玻璃 */
    fresnelMix: 0.75, fresnelMax: 0.42,
    specPow: 46.0, specGain: 0.40,
    underDark: 0.46,
    rimBase: 0.10, rimBottom: 0.34, innerBase: 0.10, innerBottom: 0.30,
    /* 2.4.0 新增：黑顶边缘的一圈冷色细光（0 = 关闭 = 2.2.0 行为） */
    rimTop: 0.10
  };

  (function applyQuery() {
    try {
      const q = new URLSearchParams(global.location.search);
      Object.keys(TUNING).forEach(function (k) {
        if (q.has(k)) { const v = parseFloat(q.get(k)); if (isFinite(v)) TUNING[k] = v; }
      });
    } catch (e) { /* 忽略 */ }
  })();

  const F = function (v) { return Number(v).toFixed(4); };

  const VERT = `#version 300 es
void main(){
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

  function buildFrag(T) {
    return `#version 300 es
precision highp float;
out vec4 fragColor;

uniform vec2  iRes;
uniform vec2  uOrigin;
uniform vec2  uPage;
uniform float uTime;
uniform float uActivity;
uniform float uMode;       // 0 = Siri Wave，1 = Fluid Dots
uniform sampler2D uBg;

uniform vec4  uBubble;   // cx, cy, halfX, halfY（画布局部，y 向下）
uniform vec4  uPill;
uniform vec4  uSq;
uniform float uProg;
uniform float uSplitY;
uniform float uSoft;
uniform float uVoice;
uniform float uSpeak;
uniform float uThickness;
uniform float uBezel;
uniform float uIor;
uniform float uDisp;
uniform int   uSpecN;
uniform float uGate;
uniform float uCurve;
uniform float uIntro;

const float PI = 3.14159265359;

float sdPill(vec2 p, vec2 b, float r){
  vec2 q = abs(p) - b + vec2(r);
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}

float sdSquircle(vec2 p, vec2 b){
  vec2 n = abs(p / max(b, vec2(0.001)));
  float f = pow(pow(n.x, 2.4) + pow(n.y, 2.4), 1.0 / 2.4) - 1.0;
  return f * min(b.x, b.y);
}

float shapeSDF(vec2 p){
  float d1 = sdPill(p - uPill.xy, uPill.zw, uPill.w);
  float d2 = sdSquircle(p - uSq.xy, uSq.zw);
  return mix(d1, d2, uProg);
}

/* 穹顶高度剖面：h(x) = (1-(1-x)^4)^(1/4) */
float heightAt(vec2 p, float bezel){
  float sd = shapeSDF(p);
  float x = clamp(-sd / max(bezel, 1.0), 0.0, 1.0);
  return pow(max(1.0 - pow(1.0 - x, 4.0), 0.0), 0.25);
}

/* CIE 1931 色彩匹配函数的高斯近似（Wyman 等，2013） */
float gauss(float x, float mu, float s1, float s2){
  float t = (x - mu) / (x < mu ? s1 : s2);
  return exp(-0.5 * t * t);
}
vec3 cieWeight(float l){
  float X = 1.056 * gauss(l, 599.8, 37.9, 31.0) + 0.362 * gauss(l, 442.0, 16.0, 26.7) - 0.065 * gauss(l, 501.1, 20.4, 26.2);
  float Y = 0.821 * gauss(l, 568.8, 46.9, 40.5) + 0.286 * gauss(l, 530.9, 16.3, 31.1);
  float Z = 1.217 * gauss(l, 437.0, 11.8, 36.0) + 0.681 * gauss(l, 459.0, 26.0, 13.8);
  return vec3(X, Y, Z);
}
vec3 xyzToRGB(vec3 c){
  return vec3(
    dot(c, vec3( 3.2406, -1.5372, -0.4986)),
    dot(c, vec3(-0.9689,  1.8758,  0.0415)),
    dot(c, vec3( 0.0557, -0.2040,  1.0570))
  );
}

vec3 envColor(vec3 d){
  float t = clamp(-d.y * 0.5 + 0.5, 0.0, 1.0);
  vec3 c = mix(vec3(0.24, 0.26, 0.32), vec3(0.74, 0.78, 0.86), smoothstep(0.30, 1.0, t));
  float key = pow(max(dot(d, normalize(vec3(-0.42, -0.66, 0.62))), 0.0), 22.0);
  c += vec3(1.00, 0.98, 0.94) * key * 0.85;
  float bounce = pow(max(d.y, 0.0), 2.2);
  c += vec3(0.30, 0.31, 0.34) * bounce * 0.55;
  return c;
}

/* siri-wave.html · siriWaveCore：光谱声波 */
vec3 siriWaveCore(vec2 p, float t, float aspect){
  const float AMPLITUDE = 0.32;
  const float FREQ = 1.1;
  const float ABER_FREQ = 1.0;
  const float SPEED = 2.4;
  const float WAVE_SCALE = 0.6;
  const float ABERRATION = 2.6;
  const float THICKNESS = 3.0;
  const float INTENSITY = 2.0;
  const float FALLOFF = 1.7;
  const float EDGE_MASK = 0.4;
  const float BAND_FILL = 30000.0;
  const float BAND_THICK = 0.08;
  const float SOFTNESS = 2.5;
  const float LOW_AMP = 6.0;
  const float LOW_INT = 1.5;
  const float MID_ABER = 0.8;
  const float MID_ABAMP = 0.05;
  const float HIGH_ABER = 0.5;
  const float HIGH_ABAMP = 0.06;

  float yScreen = p.y;
  p.x *= aspect;
  p /= max(WAVE_SCALE, 0.1);
  float low = clamp(0.45 + 0.45*sin(t*0.8)*sin(t*0.37+1.0), 0.0, 1.0);
  float mid = clamp(0.40 + 0.40*sin(t*1.7+2.0)*sin(t*0.53), 0.0, 1.0);
  float high = clamp(0.30 + 0.30*sin(t*2.9+4.0)*sin(t*0.71+2.0), 0.0, 1.0);
  float drift = mod(t, 20.0*PI) * SPEED;
  float xN = p.x / max(aspect, 1.0);
  float env = cos(PI*0.5 * min(abs(0.9*xN), 1.0));
  env *= env;
  float A1 = AMPLITUDE + 0.01*low*LOW_AMP;
  float A2 = A1 + mid*MID_ABAMP + high*HIGH_ABAMP;
  float AB = ABERRATION + mid*MID_ABER + high*HIGH_ABER;
  float th = 0.01*THICKNESS;
  float inten = 0.01*(INTENSITY + low*LOW_INT);
  float soft = 0.01*max(0.0, SOFTNESS + mid*0.4);
  float yMain = A1 * env * sin(p.x*FREQ + drift);
  float bandFillTh = max(BAND_THICK, 1e-4);
  float bandAmt = 1e-4 * BAND_FILL * inten;
  vec3 num = vec3(0.0), den = vec3(0.0);
  for(int s=0;s<4;s++){
    float x = float(s);
    vec3 hue = clamp(vec3(abs(x-3.0)-1.0,2.0-abs(x-2.0),2.0-abs(x-4.0)),0.0,1.0);
    den += hue;
    float ab = mix(-AB,AB,x/3.0);
    float yL = A2 * env * sin(p.x*ABER_FREQ + drift + ab);
    float d = abs(p.y-yL);
    float line = inten / (sqrt(d*d+soft*soft)+th);
    float lo=min(yMain,yL), hi=max(yMain,yL);
    float dBand=max(0.0,max(p.y-hi,lo-p.y));
    float band=bandAmt/(dBand+bandFillTh);
    num += hue * (line+band);
  }
  vec3 col=num/max(den,vec3(0.001));
  float dM=abs(p.y-yMain);
  col += 0.5*inten/(sqrt(dM*dM+soft*soft)+th);
  col=pow(max(col,0.0),vec3(1.5));
  float emT=clamp((abs(yScreen)-1.0)/(-max(EDGE_MASK,1e-4)),0.0,1.0);
  float em=emT*emT*(3.0-2.0*emT);
  float gauss=exp(-pow(xN*FALLOFF,2.0));
  col *= em*gauss;
  return col;
}

/* siri-wave.html · siriFluidDotsCore：metaball + smooth-min 流体圆点 */
const float SIRI_TAU = 6.28318530718;
const int SIRI_DOT_COUNT = 6;
float siriHash11(float n){return fract(sin(n*127.1+311.7)*43758.5453);}
float siriSettleWL(float tau,float w,float l){
  if(tau<=0.0)return 0.0;
  return 1.0-exp(-l*tau)*cos(w*tau);
}
float siriSettle(float tau){return siriSettleWL(tau,4.6,3.2);}
float siriSettleCrit(float tau,float l){
  if(tau<=0.0)return 0.0;
  return 1.0-exp(-l*tau)*(1.0+l*tau);
}
float siriSmin(float a,float b,float k){
  float h=max(k-abs(a-b),0.0)/k;
  return min(a,b)-h*h*k*0.25;
}
vec3 siriHue2rgb(float h){
  h=fract(h);
  return vec3(clamp(abs(h*6.0-3.0)-1.0,0.0,1.0),
              clamp(2.0-abs(h*6.0-2.0),0.0,1.0),
              clamp(2.0-abs(h*6.0-4.0),0.0,1.0));
}
float siriDotR(float fi,float seed,float t){
  return 0.036+0.010*sin(t*1.3+seed*SIRI_TAU)+0.005*sin(t*2.4+fi*1.3);
}
float siriDotSD(vec2 p,vec2 pos,float r,float t,float fi,float shapeDamp){
  vec2 d=p-pos;
  float sq=0.075*(0.5+0.5*sin(t*0.9+fi*2.0))*shapeDamp;
  float ca=cos(t*0.35+fi),sa=sin(t*0.35+fi);
  d=mat2(ca,-sa,sa,ca)*d;
  d*=vec2(1.0+sq,1.0-sq);
  return length(d)-r;
}
vec3 siriFluidDotsScene(vec2 p,float t){
  const float SMOOTH_K=0.08;
  const float INTENSITY=0.0025;
  const float FALLOFF_P=1.35;
  const float FADE_START=0.02;
  const float FADE_END=0.56;
  const vec3 SPECTRAL=vec3(0.0,0.5,1.0)*0.005;
  const float HUE_SPEED=0.06;
  const float COLOR_K=0.5;
  const float SAT=0.01;
  const float HUE_SPAN=0.667;
  const float MERGE_PERIOD=6.0;
  const float STAGGER=0.33;
  const float RECOIL=0.035;
  const float PIERCE=0.12;
  const float REC_LAG=0.11;
  const float HOLD=0.0;
  const float GATHER_PERIOD=12.0;
  const float GATHER_START=9.2;
  const float GATHER_HOLD=0.8;
  const float GATHER_R=0.008;
  const float GATHER_DIM=0.85;
  const float GATHER_IN=1.8;
  const float GATHER_IN_L=7.5;
  const float BURST_W=6.5;
  const float BURST_L=4.0;
  const float CHARGE_T=0.30;
  const float CHARGE_SHRK=0.18;
  const float CHARGE_GLOW=0.35;
  const float FLASH_GAIN=1.2;
  const float FLASH_DECAY=7.0;

  float k=floor(t/MERGE_PERIOD);
  float u=fract(t/MERGE_PERIOD);
  float te=u*MERGE_PERIOD;
  float tg=mod(t,GATHER_PERIOD);
  float g=siriSettleCrit((tg-GATHER_START)*GATHER_IN,GATHER_IN_L)
        -siriSettleWL(tg-GATHER_START-GATHER_HOLD,BURST_W,BURST_L);
  float gC=clamp(g,0.0,1.0);
  float tb=tg-(GATHER_START+GATHER_HOLD);
  float charge=smoothstep(-CHARGE_T,0.0,min(tb,0.0))*gC;
  float flash=tb>0.0?exp(-tb*FLASH_DECAY):0.0;
  float gBright=mix(1.0,GATHER_DIM,gC)*(1.0+CHARGE_GLOW*charge+FLASH_GAIN*flash);
  vec3 total3=vec3(1e5);
  vec3 cAcc=vec3(0.0);
  float wAcc=1e-6;
  for(int i=0;i<SIRI_DOT_COUNT;i++){
    float fi=float(i);
    float seed=siriHash11(fi);
    float ang=fi/float(SIRI_DOT_COUNT)*SIRI_TAU+t*0.35;
    vec2 dir=vec2(cos(ang),sin(ang));
    float R=0.17+0.010*sin(t)+0.007*sin(t*1.3+seed*SIRI_TAU);
    float pairId=mod(fi,3.0);
    float moverLow=mod(k+pairId,2.0);
    float isMover=(fi<2.5)?step(moverLow,0.5):step(0.5,moverLow);
    float goStart=pairId*STAGGER;
    float retStart=3.0*STAGGER+HOLD+pairId*STAGGER;
    float m=(siriSettle(te-goStart)-siriSettle(te-retStart))*isMover;
    float rec=(siriSettle(te-goStart-REC_LAG)-siriSettle(te-retStart-REC_LAG))*(1.0-isMover);
    float rSelf=siriDotR(fi,seed,t);
    rSelf=mix(rSelf,0.036,gC);
    rSelf*=1.0-CHARGE_SHRK*charge;
    float fj=mod(fi+3.0,6.0);
    float rPart=siriDotR(fj,siriHash11(fj),t);
    float deep=-(R+RECOIL)-PIERCE*rPart;
    float radial=mix(R,deep,m)+RECOIL*rec;
    radial=mix(radial,GATHER_R,g);
    vec2 pos=radial*dir;
    float sdR=siriDotSD(p-SPECTRAL.r*dir,pos,rSelf,t,fi,1.0-gC);
    float sdG=siriDotSD(p-SPECTRAL.g*dir,pos,rSelf,t,fi,1.0-gC);
    float sdB=siriDotSD(p-SPECTRAL.b*dir,pos,rSelf,t,fi,1.0-gC);
    total3=vec3(siriSmin(total3.r,sdR,SMOOTH_K),
                siriSmin(total3.g,sdG,SMOOTH_K),
                siriSmin(total3.b,sdB,SMOOTH_K));
    float hue=fract(fi/float(SIRI_DOT_COUNT)+t*HUE_SPEED)*HUE_SPAN;
    vec3 dotCol=mix(vec3(1.0),siriHue2rgb(hue),SAT);
    float w=exp(-sdG*COLOR_K);
    cAcc+=w*dotCol;
    wAcc+=w;
  }
  vec3 sd3=max(total3,vec3(0.0))+1e-4;
  vec3 core3=clamp(INTENSITY/pow(sd3,vec3(FALLOFF_P)),0.0,1.0);
  vec3 edge3=1.0-smoothstep(vec3(FADE_START),vec3(FADE_END),sd3);
  vec3 bright=core3*edge3*gBright;
  return bright*(cAcc/wAcc);
}
vec3 siriFluidDotsCore(vec2 p,float t){
  p/=1.0+0.03*sin(t);
  vec3 col=siriFluidDotsScene(p,t);
  col*=1.0+0.05*sin(t+1.0);
  col=pow(col,vec3(1.0/1.2));
  return min(col,vec3(1.0));
}


void main(){
  vec2 c = vec2(gl_FragCoord.x, iRes.y - gl_FragCoord.y);
  vec2 page = vec2(c.x + uOrigin.x, uOrigin.y + c.y);
  vec2 uv = page / uPage;

  vec3 bg = texture(uBg, uv).rgb;
  float d = shapeSDF(c);

  vec2 sq = (c - (uBubble.xy + vec2(10.0, 16.0))) / uBubble.zw;
  float sh = 1.0 - smoothstep(-0.12, 1.25, length(sq));

  vec4 outCol = vec4(0.0);

  if(d < 2.0){
    float mask = 1.0 - smoothstep(-0.7, 0.7, d);

    float e = 1.25;
    float hC = heightAt(c, uBezel);
    float hX = heightAt(c + vec2(e, 0.0), uBezel);
    float hY = heightAt(c + vec2(0.0, e), uBezel);
    vec2 gradH = vec2(hX - hC, hY - hC) / e;

    vec3 I = vec3(0.0, 0.0, -1.0);
    vec3 N = normalize(vec3(-gradH * uThickness, 1.0));

    vec3 acc = vec3(0.0);
    vec3 bandSum = vec3(0.0);
    vec2 midOff = vec2(0.0);
    for(int i = 0; i < 9; i++){
      if(i >= uSpecN) break;
      float t = float(i) / float(uSpecN - 1);
      float ior = uIor + uDisp * (t - 0.5);
      vec3 R = refract(I, N, 1.0 / ior);
      float dist = (hC * uThickness + 10.0) / max(-R.z, 1e-3);
      vec2 sp = c + R.xy * dist;
      if(i == (uSpecN / 2)) midOff = R.xy * dist;
      vec2 g = vec2(sp.x + uOrigin.x, uOrigin.y + sp.y);
      vec3 sampleCol = texture(uBg, g / uPage).rgb;
      vec3 band = max(xyzToRGB(cieWeight(400.0 + t * 300.0)), vec3(0.0));
      acc += sampleCol * band;
      bandSum += band;
    }
    vec3 trans = acc / max(bandSum, vec3(0.02));

    float cosT = clamp(dot(N, vec3(0.0, 0.0, 1.0)), 0.0, 1.0);
    float F0 = 0.04 + 0.96 * pow(1.0 - cosT, 5.0);
    vec3 env = envColor(reflect(I, N));
    vec3 glass = mix(trans, env, clamp(F0 * ${F(T.fresnelMix)}, 0.0, ${F(T.fresnelMax)}));

    vec3 L = normalize(vec3(-0.42, -0.66, 0.62));
    vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
    glass += vec3(1.0, 0.99, 0.96) * pow(max(dot(N, H), 0.0), ${F(T.specPow)}) * ${F(T.specGain)};

    float under = smoothstep(0.0, uSoft * 3.2, c.y - uSplitY);
    glass *= mix(${F(T.underDark)}, 1.0, under);

    float rim = exp(-abs(d) / 1.7);
    float innerLine = exp(-abs(d + 3.0) / 1.6);
    float ny = (c.y - uBubble.y) / max(uBubble.w, 1.0);
    float bottom = smoothstep(-0.5, 0.95, ny);
    glass += rim * (vec3(0.72, 0.76, 0.86) * ${F(T.rimBase)} + vec3(1.0, 0.98, 0.94) * bottom * ${F(T.rimBottom)});
    glass += innerLine * vec3(0.90, 0.92, 0.98) * (${F(T.innerBase)} + ${F(T.innerBottom)} * bottom);

    /* 直接使用 glsl-playground 的两套 GLSL：Wave / Fluid Dots */
    vec3 wave = vec3(0.0);
    if(uIntro > 0.001){
      vec2 wp = (c + midOff - uBubble.xy) / uBubble.z;
      wp.y -= 0.30;
      float aspect = uBubble.z / max(uBubble.w, 1.0);
      vec3 spectralWave = siriWaveCore(wp, uTime, aspect);
      vec3 fluidDots = siriFluidDotsCore(wp * aspect, uTime);
      wave = mix(spectralWave, fluidDots, step(0.5, uMode));
      wave *= smoothstep(0.0, 0.35, uIntro) * mix(0.82, 1.18, clamp(uVoice, 0.0, 1.0));
    }

    float nx = (c.x - uBubble.x) / max(uBubble.z, 1.0);
    float curve = -uCurve * (1.0 - nx * nx);
    float black = 1.0 - smoothstep(-uSoft, uSoft, c.y - (uSplitY + curve));
    vec3 col = mix(glass, vec3(0.0), black);
    col += wave * (1.0 - black) * uGate * ${F(T.waveGain)} * mix(1.0, 1.75, uActivity);

    /* 2.4.0：黑顶边缘的冷色细光，偏左上，随形变进度淡入（胶囊态不出现） */
    float upW = clamp(0.55 - ny * 0.6 - nx * 0.15, 0.0, 1.0);
    col += (rim * 0.8 + innerLine * 0.35) * vec3(0.78, 0.84, 1.0) * upW * ${F(T.rimTop)} * black * uProg;

    outCol = vec4(col, mask);
  }

  if(sh > 0.001){
    if(outCol.a < 0.001) outCol = vec4(0.0, 0.0, 0.0, sh * 0.30);
    else{
      outCol.rgb *= mix(1.0, 0.62, sh * 0.55);
      outCol.a = clamp(outCol.a + sh * 0.30, 0.0, 1.0);
    }
  }

  fragColor = vec4(outCol.rgb * outCol.a, outCol.a);
}`;
  }

  /* ───────────────────────── 壁纸 ───────────────────────── */

  function buildWallpaper(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(2, Math.round(w));
    c.height = Math.max(2, Math.round(h));
    const x = c.getContext('2d');

    const g = x.createLinearGradient(0, 0, w * 0.2, h);
    g.addColorStop(0, '#e9e9ec');
    g.addColorStop(0.45, '#dcdce0');
    g.addColorStop(1, '#c9cad0');
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);

    const band = x.createLinearGradient(0, h * 0.30, 0, h * 0.62);
    band.addColorStop(0, 'rgba(255,255,255,0)');
    band.addColorStop(0.5, 'rgba(255,255,255,.55)');
    band.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = band;
    x.fillRect(0, h * 0.30, w, h * 0.32);

    const diag = x.createLinearGradient(w, 0, 0, h);
    diag.addColorStop(0, 'rgba(150,170,210,.16)');
    diag.addColorStop(0.6, 'rgba(255,255,255,0)');
    diag.addColorStop(1, 'rgba(120,140,180,.12)');
    x.fillStyle = diag;
    x.fillRect(0, 0, w, h);

    const img = x.getImageData(0, 0, c.width, c.height);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (Math.random() - 0.5) * 6;
      d[i] = Math.max(0, Math.min(255, d[i] + n));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
    }
    x.putImageData(img, 0, 0);
    return c;
  }

  /* ───────────────────────── 渲染器 ───────────────────────── */

  function compile(gl, type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(s);
      gl.deleteShader(s);
      throw new Error('着色器编译失败：' + log);
    }
    return s;
  }

  function GlassRenderer(canvas) {
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true });
    if (!gl) throw new Error('WebGL2 不可用');
    this.canvas = canvas;
    this.gl = gl;

    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, buildFrag(TUNING)));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      throw new Error('渲染程序链接失败：' + gl.getProgramInfoLog(prog));
    }
    this.prog = prog;
    this.loc = {};
    this.vao = gl.createVertexArray();

    this.tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.pageW = 1; this.pageH = 1; this.originX = 0; this.originY = 0;
    this.wallpaper = null;
  }

  GlassRenderer.prototype.u = function (name) {
    if (!(name in this.loc)) this.loc[name] = this.gl.getUniformLocation(this.prog, name);
    return this.loc[name];
  };

  GlassRenderer.prototype.setPage = function (w, h) {
    this.pageW = Math.max(1, w);
    this.pageH = Math.max(1, h);
  };

  GlassRenderer.prototype.setViewport = function (cssLeft, cssTop, cssW, cssH, dpr) {
    const w = Math.max(1, Math.round(cssW * dpr));
    const h = Math.max(1, Math.round(cssH * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    const style = this.canvas.style;
    const width = cssW + 'px', height = cssH + 'px';
    const left = cssLeft + 'px', top = cssTop + 'px';
    if (style.width !== width) style.width = width;
    if (style.height !== height) style.height = height;
    if (style.left !== left) style.left = left;
    if (style.top !== top) style.top = top;
    this.originX = cssLeft * dpr;
    this.originY = cssTop * dpr;
  };

  GlassRenderer.prototype.setWallpaper = function (source) {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    this.wallpaper = source;
  };

  GlassRenderer.prototype.render = function (s) {
    const gl = this.gl;
    if (!this.wallpaper) return;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(this.prog);
    gl.bindVertexArray(this.vao);

    const u = this.u.bind(this);
    gl.uniform2f(u('iRes'), this.canvas.width, this.canvas.height);
    gl.uniform2f(u('uOrigin'), this.originX, this.originY);
    gl.uniform2f(u('uPage'), this.pageW, this.pageH);
    gl.uniform1f(u('uTime'), s.time);
    gl.uniform1f(u('uActivity'), s.activity || 0);
    gl.uniform1f(u('uMode'), s.mode || 0);
    gl.uniform1i(u('uBg'), 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);

    gl.uniform4f(u('uBubble'), s.bubble[0], s.bubble[1], s.bubble[2], s.bubble[3]);
    gl.uniform1f(u('uSplitY'), s.splitY);
    gl.uniform1f(u('uSoft'), s.soft);
    gl.uniform1f(u('uVoice'), s.voice);
    gl.uniform1f(u('uSpeak'), s.speak);
    gl.uniform1f(u('uThickness'), s.thickness);
    gl.uniform1f(u('uBezel'), s.bezel);
    gl.uniform1f(u('uIor'), s.ior);
    gl.uniform1f(u('uDisp'), s.disp);
    gl.uniform1i(u('uSpecN'), s.specN || 9);
    gl.uniform1f(u('uGate'), s.gate);
    gl.uniform1f(u('uCurve'), s.curve);
    gl.uniform1f(u('uIntro'), s.intro);
    gl.uniform4f(u('uPill'), s.pill[0], s.pill[1], s.pill[2], s.pill[3]);
    gl.uniform4f(u('uSq'), s.sq[0], s.sq[1], s.sq[2], s.sq[3]);
    gl.uniform1f(u('uProg'), s.prog);

    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
  };

  global.SiriGlassRenderer = { GlassRenderer: GlassRenderer, buildWallpaper: buildWallpaper, tuning: TUNING };
})(window);
