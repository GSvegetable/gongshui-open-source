/*! <mercury-switch-v4> 水银液态开关 · 第四版 — zero-dependency Web Component, WebGL2 with 2D fallback */
(()=>{'use strict';
/* ===== Mercury Switch V4 · physics core (DOM-free, unit-testable) ===== */
const W=240,H=112,BZ=11,R0=43,CY=56,HH=45,XL=58,XR=182,XM=120,D=62,WL=11,WR=229;
const MASS=R0*R0,TAIL=5,DT=1/120;
const P={k:260,c:2.4,cq:0.0014,kick:640,gb:1100,gs:4200,pull:420,near:2200,e:.3,cap:.3,maxB:24};
const clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t,rnd=(a,b)=>a+Math.random()*(b-a);
const TRATE=[30,21,15,11,8];
class Sim{
  constructor(rm){this.rm=!!rm;this.onCommit=null;this.reset(false);}
  reset(on){Object.assign(this,{x:on?XR:XL,v:0,on,side:on?1:-1,drag:false,target:on?XR:XL,press:0,pressT:0,comp:0,compV:0,bul:0,bulV:0,ag:0,hit:0,emit:0,t:0,gx:0,F:0,det:0,beads:[],
    tail:Array.from({length:TAIL},()=>({x:on?XR:XL,y:CY}))});}
  shape(){const s=this,st=clamp(Math.abs(s.v)/1000,0,.26)*(s.rm?.3:1),sq=s.comp*.017,pr=s.press*.06,
    k=R0*(1+s.bul)*Math.sqrt(1-s.det/MASS),f=1+st-sq;
    return{a:k*(f+pr*.8),b:Math.min(k*(1+pr*.2)/Math.pow(Math.max(f,.5),.9),44)};}
  commit(on,kick){const s=this;if(on===s.on)return;s.on=on;const d=on?1:-1;
    if(kick&&d*s.v<60)s.v=d*P.kick*(s.rm?.7:1);if(s.onCommit)s.onCommit(on);}
  step(dt){
    const s=this,rm=s.rm;s.t+=dt;const sh=s.shape(),lo=WL+sh.a,hi=WR-sh.a;let F;
    if(s.drag)F=820*(clamp(s.target,lo,hi)-s.x)-44*s.v;
    else{const u=s.x-XM;F=-P.k*u*(u*u-D*D)/(2*D*D)-P.c*(rm?2.2:1)*s.v-P.cq*Math.abs(s.v)*s.v+P.gs*s.gx;}
    s.F=F;s.v+=F*dt;s.x+=s.v*dt;
    let compT=0;
    if(s.drag){const o=s.target>hi?s.target-hi:s.target<lo?lo-s.target:0;compT=clamp(o*.14,0,6);}
    if(s.x>hi||s.x<lo){const dir=s.x>hi?1:-1,vin=s.v*dir;s.x=dir>0?hi:lo;
      if(vin>0){s.v=-s.v*.22;s.compV+=clamp(vin*.2,0,150);if(vin>170&&s.hit<=0){s.splash(dir,vin);s.hit=.25;}}}
    s.hit-=dt;
    s.compV+=(520*(compT-s.comp)-15*s.compV)*dt;s.comp+=s.compV*dt;
    s.bulV+=(260*-s.bul-9*s.bulV)*dt;s.bulV=clamp(s.bulV,-1.2,1.2);s.bul=clamp(s.bul+s.bulV*dt,-.08,.16);
    s.press+=(s.pressT-s.press)*(1-Math.exp(-dt*18));
    s.ag+=(clamp(Math.abs(s.v)/500,0,1)-s.ag)*(1-Math.exp(-dt*8));
    // physics-driven state: the logical state follows whichever side of the barrier the slug is on (tilt, flicks)
    if(!s.drag){const u=s.x-XM;
      if(u>.15*D&&s.side<0){s.side=1;s.commit(true,false);}
      else if(u<-.15*D&&s.side>0){s.side=-1;s.commit(false,false);}}
    let px=s.x;const wig=Math.min(Math.abs(s.v)/520,1)*2.2;
    for(let i=0;i<TAIL;i++){const n=s.tail[i],f=1-Math.exp(-dt*TRATE[i]);
      n.x+=(px-n.x)*f;n.y+=(CY+Math.sin(s.t*17-i*1.35)*wig*(.5+i*.45)-n.y)*f;px=n.x;}
    const sp=Math.abs(s.v);
    if(sp>130&&!rm){s.emit+=sp*dt;const g=lerp(15,9,clamp(sp/700,0,1));
      while(s.emit>g){s.emit-=g*rnd(.7,1.3);s.trail(sp);}}else s.emit=Math.min(s.emit,4);
    s.beads_(dt,sh);
  }
  add(x,y,vx,vy,r){const s=this,m=r*r;if(s.beads.length>=P.maxB||s.det+m>MASS*P.cap)return;
    const M=MASS-s.det;s.v=(M*s.v-m*vx)/(M-m);               // M·V = (M−m)·V′ + m·v
    s.det+=m;s.beads.push({x,y,vx,vy,m,r,sep:false,age:0,ph:Math.random()*6.283,k:1,dead:false});}
  trail(sp){const s=this,sf=clamp((sp-130)/600,0,1),n=s.tail[1+Math.floor(Math.random()*(TAIL-1))];
    s.add(n.x+rnd(-3,3),CY+(Math.random()+Math.random()-1)*8*(.5+sf*.7),s.v*rnd(.04,.14),0,
      lerp(2.3,6.2,clamp(sf*Math.random()*.7+sf*.3,0,1))*rnd(.8,1.1));}
  splash(dir,vin){if(this.rm)return;const s=this,sf=clamp((vin-170)/520,0,1),n=Math.round(6+sf*8),a=s.shape().a;
    for(let i=0;i<n;i++){const ang=rnd(-1.2,1.2),t=Math.random(),r=t<.68?rnd(1.8,3.4):t<.93?rnd(3.6,5.4):rnd(5.6,7),
      spd=lerp(220,700,sf)*rnd(.9,1.1)*Math.pow(3.6/r,.3);
      s.add(s.x+dir*(a-12),CY+rnd(-16,16),-dir*Math.cos(ang)*spd*.8,-(Math.abs(Math.sin(ang))+.25)*spd*.8,r);}
    s.bulV+=.25*sf;}
  beads_(dt,sh){
    const s=this,B=s.beads,hw=XM-BZ-HH;
    for(const b of B){
      const ex=(s.x-b.x)/sh.a,ey=(CY-b.y)/sh.b,er=Math.hypot(ex,ey)||1e-4,gap=(er-1)*Math.min(sh.a,sh.b);
      const dx=s.x-b.x,dy=CY-b.y,dl=Math.hypot(dx,dy)||1;
      let ax=1100*s.gx,ay=P.gb;
      const pl=P.pull+P.near*Math.exp(-Math.max(gap,0)/14);   // capillary cohesion: long tail + short-range contact
      ax+=dx/dl*pl;ay+=dy/dl*pl*.35;
      b.vx+=ax*dt;b.vy+=ay*dt;const f=Math.exp(-dt*1.6);b.vx*=f;b.vy*=f;
      b.x+=b.vx*dt;b.y+=b.vy*dt;
      // groove walls (capsule SDF)
      const qx=b.x-XM,qy=b.y-CY,vx=Math.max(Math.abs(qx)-hw,0)*Math.sign(qx),l=Math.hypot(vx,qy)||1e-4,pen=l+b.r-HH;
      if(pen>0){const nx=vx/l,ny=qy/l;b.x-=nx*pen;b.y-=ny*pen;const vn=b.vx*nx+b.vy*ny;
        if(vn>0){b.vx-=(1+P.e)*vn*nx;b.vy-=(1+P.e)*vn*ny;const tx=-ny,ty=nx,vt=b.vx*tx+b.vy*ty;b.vx-=vt*.05*tx;b.vy-=vt*.05*ty;}}
      b.age+=dt;if(!b.sep&&(gap>b.r+2||b.age>.2))b.sep=true;
      else if(b.sep&&gap<=b.r*.4){const M=MASS-s.det;                // absorption: momentum back to the slug
        s.v=(M*s.v+b.m*b.vx)/(M+b.m);s.det=Math.max(0,s.det-b.m);s.bulV+=.028*b.m;b.dead=true;}
    }
    for(let i=0;i<B.length;i++){const p=B[i];if(p.dead)continue;
      for(let j=i+1;j<B.length;j++){const q=B[j];if(q.dead)continue;
        const dx=q.x-p.x,dy=q.y-p.y,d=Math.hypot(dx,dy)||1,ov=p.r+q.r-d;if(ov<=0)continue;
        const nx=dx/d,ny=dy/d,rv=Math.hypot(q.vx-p.vx,q.vy-p.vy);
        if(rv<70&&ov>Math.min(p.r,q.r)*.15){const t=p.m+q.m;       // coalescence: mass & momentum conserved
          p.x=(p.m*p.x+q.m*q.x)/t;p.y=(p.m*p.y+q.m*q.y)/t;p.vx=(p.m*p.vx+q.m*q.vx)/t;p.vy=(p.m*p.vy+q.m*q.vy)/t;
          p.m=t;p.r=Math.sqrt(t);q.dead=true;}
        else{const vn=(q.vx-p.vx)*nx+(q.vy-p.vy)*ny;
          if(vn<0){const j2=-(1+P.e)*vn/(1/p.m+1/q.m);p.vx-=j2*nx/p.m;p.vy-=j2*ny/p.m;q.vx+=j2*nx/q.m;q.vy+=j2*ny/q.m;}
          const c=ov*.5;p.x-=nx*c;p.y-=ny*c;q.x+=nx*c;q.y+=ny*c;}}}
    s.beads=B.filter(b=>!b.dead);
  }
  settled(){const s=this;if(s.drag)return false;
    return Math.abs(s.v)<2.5&&Math.abs(s.F)<14&&Math.abs(s.comp)<.04&&Math.abs(s.compV)<.4&&Math.abs(s.bul)<.002&&Math.abs(s.bulV)<.03&&
      Math.abs(s.press-s.pressT)<.01&&s.ag<.01&&s.tail.every(n=>Math.abs(n.x-s.x)<.4&&Math.abs(n.y-CY)<.4)&&s.beads.length===0;}
}
if(typeof module!=='undefined')module.exports={Sim,P};
/* ===== renderer + <mercury-switch-v4> ===== */
const PAD=40,N=30;
if(typeof HTMLElement==='undefined'||customElements.get('mercury-switch-v4'))return;
const sstep=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
const VERT='#version 300 es\nvoid main(){vec2 v=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(v*2.-1.,0.,1.);}';
const FRAG=`#version 300 es
precision highp float;
#define N ${N}
#define K 0.115
const vec2 TRK=vec2(${W}.,${H}.);const float BZ=${BZ}.,CY=${CY}.,XL=${XL}.,XR=${XR}.;
out vec4 oc;
uniform vec2 uRes,uSize,uMo;uniform float uPx,uOn,uT;uniform vec4 uHead,uBox,uA[N];uniform float uR[N];uniform int uN;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec4 over(vec4 a,vec4 b){return a+b*(1.-a.a);}
float sdT(vec2 p,out vec2 g){vec2 q=p-TRK*.5;float hh=TRK.y*.5,hw=TRK.x*.5-hh;vec2 v=vec2(max(abs(q.x)-hw,0.)*sign(q.x),q.y);float l=length(v);g=v/max(l,1e-4);return l-hh;}
float sdT(vec2 p){vec2 g;return sdT(p,g);}
float card(vec3 r,vec3 d,float hw,float hh,float f){vec3 c=normalize(d),R=normalize(cross(vec3(0.,0.,1.),c)),U=normalize(cross(c,R));float z=max(dot(r,c),1e-3);
  return smoothstep(.02,.22,dot(r,c))*(1.-smoothstep(hw,hw+f,abs(dot(r,R))/z))*(1.-smoothstep(hh,hh+f,abs(dot(r,U))/z));}
// mirror-ball studio: bright sky, dark horizon band, lit floor bounce; soft box + strip + one flag
vec3 env(vec3 r){float z=r.z;
  vec3 sky=mix(vec3(.46,.48,.52),vec3(.93,.95,.98),smoothstep(0.,1.,z));
  vec3 gnd=mix(vec3(.07,.08,.095),vec3(.52,.54,.58),smoothstep(0.,.95,-z));
  vec3 c=mix(gnd,sky,smoothstep(-.1,.1,z));
  c+=vec3(.5)*card(r,vec3(-.42,-.48,.77),.3,.75,.4);
  c+=vec3(.55)*card(r,vec3(.78,.43,.46),.055,.9,.14);
  c*=1.-.62*card(r,vec3(.12,.7,.66),.22,.7,.2);
  return clamp(c,0.,1.);}
void main(){
  vec2 fc=gl_FragCoord.xy,p=vec2(fc.x,uRes.y-fc.y)/uRes*uSize-vec2(${PAD}.);float px=uPx;vec2 g0;float dt=sdT(p,g0);
  vec4 col=vec4(0.,0.,0.,.6*(1.-smoothstep(-10.,26.,sdT(p-vec2(2.,12.)))));
  float cov=1.-smoothstep(-.7*px,.7*px,dt);
  if(cov>0.){
    float u=clamp(-dt/BZ,0.,1.),sO=(1.-smoothstep(0.,.42,u))*.93,sI=smoothstep(.58,1.,u)*.93;
    vec2 bn=g0*(sO-sI);float bz=sqrt(max(1.-dot(bn,bn),.03));
    vec3 bez=env(vec3(2.*bz*bn,2.*bz*bz-1.))*vec3(.40,.42,.48)+.012;
    bez+=vec3(.035)*uOn*smoothstep(.62,1.,u);bez*=.965+.07*hash(fc);
    float dw=-dt-BZ,wm=smoothstep(-.8*px,.8*px,dw);
    vec3 wc=vec3(.028,.034,.046)+vec3(.01,.012,.016)*clamp(1.-p.y/TRK.y,0.,1.);
    float ao=exp(-max(dw,0.)/10.),cs=smoothstep(-BZ-3.,-BZ+3.,sdT(p+vec2(-.7071)*8.));
    wc*=(1.-.6*ao)*(1.-.55*cs);
    wc+=vec3(.13)*uOn*(.2+exp(-length((p-uHead.xy)*vec2(.62,1.))/58.))*(.45+.55*(1.-.7*ao));
    float mr=abs(length(p-vec2(XL,CY))-8.5)-1.3;vec2 pb=p-vec2(XR,CY);
    float mb=length(vec2(pb.x,pb.y-clamp(pb.y,-8.5,8.5)))-1.5;
    wc=mix(wc,vec3(.17,.2,.26),(1.-smoothstep(-px,px,min(mr,mb)))*.9);
    col=over(vec4(mix(bez,wc,wm)*cov,cov),col);}
  if(p.x>uBox.x&&p.y>uBox.y&&p.x<uBox.z&&p.y<uBox.w){
    vec2 psh=p-vec2(2.,7.);float S=0.,SR=0.,ds=1e4;vec2 SG=vec2(0.);
    {vec2 ab=uHead.zw,q=p-uHead.xy;float rr=min(ab.x,ab.y),dh=(length(q/ab)-1.)*rr;vec2 gq=q/(ab*ab);float e=exp(-K*dh);
     S+=e;SR+=e*rr;SG+=e*gq/max(length(gq),1e-4);ds=min(ds,(length((psh-uHead.xy)/ab)-1.)*rr);}
    for(int i=0;i<N;i++){if(i>=uN)break;vec4 a=uA[i];float r=uR[i];vec2 ba=a.zw;float il=1./max(dot(ba,ba),1e-4);
      vec2 pa=p-a.xy,v=pa-ba*clamp(dot(pa,ba)*il,0.,1.);float l=length(v),e=exp(-K*(l-r));
      S+=e;SR+=e*r;SG+=e*v/max(l,1e-4);vec2 pq=psh-a.xy;ds=min(ds,length(pq-ba*clamp(dot(pq,ba)*il,0.,1.))-r);}
    float d=-log(max(S,1e-9))/K;
    col=over(vec4(0.,0.,0.,(1.-smoothstep(-4.,9.,ds))*.22),col);
    if(d<px){
      float reff=max(SR/S,1.),m=pow(clamp(1.+d/reff,0.,1.),1.22),mA=clamp(length(uMo),0.,1.);
      vec2 dir=SG/max(length(SG),1e-4),bq=(p-uHead.xy)/max(uHead.zw,vec2(1.));float bR=length(bq);
      vec2 fd=normalize(uMo+vec2(1e-4,0.));
      float wake=sin(dot(p-uHead.xy,fd)*.082-uT*3.8+sin(p.y*.105+uT*1.2))*exp(-bR*.62);
      float cap=cos(bR*20.-uT*(4.+4.*mA))*exp(-bR*1.65)*mA;
      vec2 nxy=dir*m+normalize(bq+vec2(1e-4))*cap*.02+vec2(wake,-wake*.58)*(.006+.012*mA)*m;
      nxy*=mix(.92,1.,1.-smoothstep(.48,.98,bR));
      nxy*=min(1.,.998/max(length(nxy),1e-4));
      float nz=sqrt(max(1.-dot(nxy,nxy),0.));vec3 n=vec3(nxy,nz),R=normalize(vec3(2.*nz*nxy,2.*nz*nz-1.));
      float rough=clamp(.035+.075*mA,.03,.15);
      vec3 mc=mix(env(R),.28*(env(normalize(R+vec3(.018,0.,0.)))+env(normalize(R-vec3(.018,0.,0.))))+.22*(env(normalize(R+vec3(0.,.018,0.)))+env(normalize(R-vec3(0.,.018,0.)))),rough);
      mc*=vec3(.95,.96,.98);
      vec3 Hh=normalize(normalize(vec3(-.42,-.48,.77))+vec3(0.,0.,1.));
      mc+=vec3(pow(max(dot(n,Hh),0.),220.)*.095);
      mc+=vec3(.045,.052,.06)*exp(-abs(d)/max(1.35*px,.9))*(.22+.18*mA);
      float aa=1.-smoothstep(-.6*px,.6*px,d);col=over(vec4(clamp(mc,0.,1.)*aa,aa),col);}}
  col.rgb+=vec3((hash(fc)-.5)*(1.5/255.))*col.a;col.rgb=min(col.rgb,vec3(col.a));oc=col;}`;
const CSS=`:host{--ms-width:240px;display:inline-block;position:relative;vertical-align:middle;width:var(--ms-width);aspect-ratio:${W}/${H};border-radius:999px;cursor:pointer;outline:none;touch-action:pan-y;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent}
:host([disabled]),:host([data-fd]){cursor:not-allowed;opacity:.45;filter:grayscale(.5)}
:host(:focus-visible){outline:2px solid var(--ms-focus,rgba(255,255,255,.85));outline-offset:7px}
canvas{position:absolute;pointer-events:none;left:${-PAD/W*100}%;top:${-PAD/H*100}%;width:${(W+2*PAD)/W*100}%;height:${(H+2*PAD)/H*100}%}
.fb{display:none;position:absolute;inset:0;border-radius:999px;box-sizing:border-box;border:calc(var(--u,1)*${BZ}px) solid transparent;background:radial-gradient(120% 160% at 30% 10%,#1a2030,#080a0f 70%) padding-box,linear-gradient(160deg,#b4bccd,#4a5263 22%,#12151c 50%,#323a4b 78%,#b9c1d2) border-box;box-shadow:inset 0 6px 14px rgba(0,0,0,.85),0 12px 28px rgba(0,0,0,.55)}
:host(.fallback) .fb{display:block}`;
class MercurySwitch extends HTMLElement{
  static get observedAttributes(){return['checked','disabled','value','tilt']}
  static get formAssociated(){return true}
  constructor(){super();try{this._in=this.attachInternals()}catch(_){this._in=null}
    const r=this.attachShadow({mode:'open'});r.innerHTML='<style>'+CSS+'</style><div class="fb"></div>';this._fb=r.querySelector('.fb');
    this._A=new Float32Array(N*4);this._R=new Float32Array(N);this._q=1;this._ft=.0167;this._warm=0;this._acc=0;this._run=false;this._ready=false;this._init=null;this._fd=false;this._keyboardHandledAt=0;
    this.sim=new Sim((typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches));
    this.sim.onCommit=on=>{this.toggleAttribute('checked',on);this._aria();this._form();if(this._quiet)return;
      const detail={checked:on};for(const t of['input','change'])this.dispatchEvent(new CustomEvent(t,{bubbles:true,composed:true,detail}));this._wake();};
    this._frame=this._frame.bind(this);this._ori=this._onOri.bind(this);this._mk();
    const E=(t,f)=>this.addEventListener(t,f);
    E('pointerdown',e=>this._down(e));E('pointermove',e=>this._move(e));E('pointerup',e=>this._up(e));E('pointercancel',e=>this._up(e));E('lostpointercapture',e=>this._up(e));
    E('keydown',e=>this._key(e));E('contextmenu',e=>e.preventDefault());E('click',e=>{if(e.detail===0&&!this.disabled&&performance.now()-this._keyboardHandledAt>750)this.sim.commit(!this.checked,true),this._wake()});}
  connectedCallback(){if(this._init===null)this._init=this.checked;if(!this.hasAttribute('role'))this.setAttribute('role','switch');
    this._dis();this._rend();this.sim.reset(this.checked);this._aria();this._form();
    this._ro=new ResizeObserver(()=>this._resize());this._ro.observe(this);this._ready=true;this._resize();}
  disconnectedCallback(){this._ro&&this._ro.disconnect();this.disableTilt();cancelAnimationFrame(this._raf);this._run=false;}
  attributeChangedCallback(n,o,v){if(o===v)return;
    if(n==='checked'){if(this.checked!==this.sim.on){this._quiet=true;this.sim.commit(this.checked,true);this._quiet=false;this._aria();this._form();this._wake();}}
    else if(n==='disabled')this._dis();else if(n==='value')this._form();}
  get checked(){return this.hasAttribute('checked')}set checked(v){this.toggleAttribute('checked',!!v)}
  get disabled(){return this.hasAttribute('disabled')||this._fd}set disabled(v){this.toggleAttribute('disabled',!!v)}
  get value(){return this.getAttribute('value')||'on'}set value(v){this.setAttribute('value',String(v))}
  toggle(){if(!this.disabled){this.sim.commit(!this.checked,true);this._wake();}}
  formDisabledCallback(d){this._fd=!!d;this._dis()}formResetCallback(){if(this._init!==null)this.checked=this._init}formStateRestoreCallback(s){this.checked=s==='checked'}
  async enableTilt(){if(!('DeviceOrientationEvent'in window))return false;
    try{if(typeof DeviceOrientationEvent.requestPermission==='function'&&await DeviceOrientationEvent.requestPermission()!=='granted')return false;
      addEventListener('deviceorientation',this._ori,{passive:true});this._tilt=true;return true}catch(_){return false}}
  disableTilt(){removeEventListener('deviceorientation',this._ori);this._tilt=false;this.sim.gx=0;this._wake();}
  _onOri(e){if(!this._tilt||e.gamma==null||e.beta==null)return;const a=(screen.orientation&&screen.orientation.angle)||0;
    const g=a===90?e.beta:a===270||a===-90?-e.beta:Math.abs(a)===180?-e.gamma:e.gamma,s=this.sim;
    s.gx+=(clamp(g/35,-1,1)-s.gx)*.2;this._wake();}
  _aria(){this.setAttribute('aria-checked',String(this.sim.on))}
  _form(){if(this._in&&this._in.setFormValue)try{this._in.setFormValue(this.checked?this.value:null,this.checked?'checked':null)}catch(_){}}
  _dis(){const d=this.disabled;this.setAttribute('aria-disabled',String(d));this.toggleAttribute('data-fd',this._fd);this.tabIndex=d?-1:0;
    if(d&&this.sim.drag){this.sim.drag=false;this.sim.pressT=0;this._wake()}}
  _lx(e){const r=this.getBoundingClientRect();return(e.clientX-r.left)/r.width*W}
  _down(e){if(this.disabled||(e.pointerType==='mouse'&&e.button!==0))return;const s=this.sim;
    try{this.setPointerCapture(e.pointerId)}catch(_){}
    if(this.hasAttribute('tilt')&&!this._tilt&&!this._asked){this._asked=true;this.enableTilt()}
    s.drag=true;this._moved=false;this._pid=e.pointerId;this._sx=this._lx(e);this._x0=s.x;s.target=s.x;s.pressT=1;this._wake();}
  _move(e){const s=this.sim;if(!s.drag||e.pointerId!==this._pid)return;const dx=this._lx(e)-this._sx;if(Math.abs(dx)>4)this._moved=true;s.target=this._x0+dx;}
  _up(e){const s=this.sim;if(!s.drag||e.pointerId!==this._pid)return;s.drag=false;s.pressT=0;
    try{this.releasePointerCapture(e.pointerId)}catch(_){}
    const ok=e.type==='pointerup';let on=s.on;
    if(this._moved)on=s.x-XM+s.v*.1>0;else if(ok)on=!s.on;
    if(on!==s.on)s.commit(on,!this._moved);this._wake();}
  _key(e){if(this.disabled)return;const k=e.key,s=this.sim;
    if(k===' '||k==='Enter')e.preventDefault(),s.commit(!s.on,true);else if(k==='ArrowRight'||k==='End')e.preventDefault(),s.commit(true,true);else if(k==='ArrowLeft'||k==='Home')e.preventDefault(),s.commit(false,true);
    this._wake();}
  _wake(){if(this._run||!this._ready)return;this._run=true;this._warm=0;this._acc=0;this._last=performance.now();this._raf=requestAnimationFrame(this._frame);}
  _frame(now){const d=clamp((now-this._last)/1000,0,.05);this._last=now;this._acc+=d;let n=0;
    while(this._acc>=DT&&n<10){this.sim.step(DT);this._acc-=DT;n++}if(n===10)this._acc=0;
    this._render();
    if(++this._warm>15){this._ft+=(d-this._ft)*.1;if(this._ft>.028&&this._q>.62){this._q=Math.max(.62,this._q-.13);this._ft=.0167;this._resize()}}
    if(this.sim.settled()){this._run=false;return}this._raf=requestAnimationFrame(this._frame);}
  _mk(){this._cv&&this._cv.remove();const c=document.createElement('canvas');c.setAttribute('aria-hidden','true');
    c.addEventListener('webglcontextlost',e=>{e.preventDefault();this._lost=true});
    c.addEventListener('webglcontextrestored',()=>{this._lost=false;try{this._gl_();this._resize()}catch(_){}});
    this.shadowRoot.appendChild(c);this._cv=c;}
  _rend(){if(this._gl||this._c2)return;let ok=false;try{ok=this._gl_()}catch(e){console.warn('[mercury-switch-v4] WebGL2 unavailable, using 2D fallback',e)}
    if(!ok){this._gl=null;this._mk();this._c2=this._cv.getContext('2d');this.classList.add('fallback')}}
  _gl_(){const gl=this._cv.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false,stencil:false});if(!gl)return false;
    const mk=(t,s)=>{const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(h));return h};
    const p=gl.createProgram();gl.attachShader(p,mk(gl.VERTEX_SHADER,VERT));gl.attachShader(p,mk(gl.FRAGMENT_SHADER,FRAG));gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));gl.useProgram(p);
    const U={};['uRes','uSize','uPx','uHead','uN','uA','uR','uBox','uOn','uT','uMo'].forEach(n=>U[n]=gl.getUniformLocation(p,n));
    gl.uniform2f(U.uSize,W+2*PAD,H+2*PAD);this._gl=gl;this._U=U;return true;}
  _resize(){const cv=this._cv;if(!cv||!this.isConnected)return;const r=this.getBoundingClientRect();if(!r.width)return;
    const sc=r.width/W*Math.min(devicePixelRatio||1,2.5)*this._q,cw=Math.max(2,Math.round((W+2*PAD)*sc)),ch=Math.max(2,Math.round((H+2*PAD)*sc));
    if(cv.width!==cw||cv.height!==ch){cv.width=cw;cv.height=ch}this._fb.style.setProperty('--u',(this.offsetWidth/W).toFixed(4));this._render();}
  _scene(){const s=this.sim,sh=s.shape(),A=this._A,R=this._R;let n=0,x0=s.x-sh.a,x1=s.x+sh.a,y0=CY-sh.b,y1=CY+sh.b;
    const put=(x,y,tx,ty,r)=>{if(n>=N)return;A.set([x,y,tx,ty],n*4);R[n++]=r;x0=Math.min(x0,x-r,x+tx-r);x1=Math.max(x1,x+r,x+tx+r);y0=Math.min(y0,y-r,y+ty-r);y1=Math.max(y1,y+r,y+ty+r)};
    const TR=[.86,.74,.62,.5,.4];
    s.tail.forEach((nd,i)=>{const vis=sstep(2.5,15,Math.abs(s.x-nd.x)+Math.abs(nd.y-CY)*.5),r=R0*TR[i]*vis*(1+s.bul)*Math.sqrt(1-s.det/MASS);if(r>.7)put(nd.x,nd.y,0,0,r)});
    for(const b of s.beads){const r=b.r*(1+.05*Math.sin(s.t*8+b.ph));put(b.x,b.y,clamp(-b.vx*.011,-9,9),clamp(-b.vy*.011,-9,9),r)}
    this._n=n;this._sh=sh;this._box=[x0-30,y0-30,x1+30,y1+30];}
  _render(){if(!this._cv||this._lost||!this._ready)return;const s=this.sim;this._scene();
    const on=sstep(.04,.96,clamp((s.x-XL)/(XR-XL),0,1));this._gl?this._draw(on):this._c2&&this._d2(on);}
  _draw(on){const gl=this._gl,U=this._U,cv=this._cv,s=this.sim,sh=this._sh,b=this._box;gl.viewport(0,0,cv.width,cv.height);
    gl.uniform2f(U.uRes,cv.width,cv.height);gl.uniform1f(U.uPx,(W+2*PAD)/cv.width);gl.uniform4f(U.uHead,s.x,CY,sh.a,sh.b);gl.uniform1i(U.uN,this._n);
    gl.uniform4fv(U.uA,this._A);gl.uniform1fv(U.uR,this._R);gl.uniform4f(U.uBox,b[0],b[1],b[2],b[3]);gl.uniform1f(U.uOn,on);gl.uniform1f(U.uT,s.t%1000);
    gl.uniform2f(U.uMo,clamp(s.v/900,-1,1),clamp(s.ag,0,1));gl.drawArrays(gl.TRIANGLES,0,3);}
  _d2(on){const c=this._c2,cv=this._cv,s=this.sim,sh=this._sh,k=cv.width/(W+2*PAD);c.setTransform(k,0,0,k,PAD*k,PAD*k);c.clearRect(-PAD,-PAD,W+2*PAD,H+2*PAD);
    const blob=(x,y,rx,ry)=>{const g=c.createRadialGradient(x-rx*.34,y-ry*.42,1,x+rx*.04,y+ry*.05,Math.max(rx,ry)*1.12);
      [[0,'#f8fafc'],[.19,'#aab5c3'],[.31,'#303a48'],[.52,'#f4f7fa'],[.77,'#171d27'],[.91,'#8793a2'],[1,'#242c37']].forEach(a=>g.addColorStop(a[0],a[1]));
      c.fillStyle=g;c.beginPath();c.ellipse(x,y,rx,ry,0,0,6.2832);c.fill()};
    c.shadowColor='rgba(0,0,0,.5)';c.shadowBlur=8*k;c.shadowOffsetY=6*k;
    for(let i=0;i<this._n;i++)blob(this._A[i*4],this._A[i*4+1],this._R[i],this._R[i]);blob(s.x,CY,sh.a,sh.b);this._fb.style.setProperty('--on',on.toFixed(3));}
}
customElements.define('mercury-switch-v4',MercurySwitch);
})();