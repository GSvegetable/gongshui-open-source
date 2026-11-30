/* FOLD — an origami slider switch. Zero dependencies. */
(() => {
  'use strict';
  if (customElements.get('pressure-button')) return;

  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  class PressureButton extends HTMLElement {
    static get observedAttributes() { return ['checked', 'disabled']; }
    constructor() {
      super();
      this.attachShadow({mode:'open'});
      this._checked = this.hasAttribute('checked');
      this._disabled = this.hasAttribute('disabled');
      this._dragging = false;
      this._pointer = null;
      this._position = this._checked ? 1 : 0;
      this._velocity = 0;
      this._raf = 0;
      this._lastTime = 0;
      this._width = 320;
      this.shadowRoot.innerHTML = `
        <style>
          :host{display:block;width:100%;height:100%;--progress:0;touch-action:pan-y;user-select:none;-webkit-user-select:none}
          *{box-sizing:border-box}
          .assembly{position:relative;width:100%;height:100%;display:grid;place-items:center;outline:0}
          .track{position:relative;width:min(100%,390px);height:clamp(88px,31%,112px);min-height:88px;border-radius:999px;isolation:isolate;touch-action:pan-y;cursor:grab;
            background:linear-gradient(180deg,#252a2b 0%,#15191a 26%,#0c1011 72%,#202525 100%);
            box-shadow:inset 0 2px 3px rgba(255,255,255,.16),inset 0 -4px 8px rgba(0,0,0,.9),0 18px 28px rgba(0,0,0,.42),0 2px 3px rgba(0,0,0,.8)}
          .track:before{content:"";position:absolute;inset:5px;border-radius:999px;border:1px solid rgba(255,255,255,.11);box-shadow:inset 0 1px 1px rgba(255,255,255,.07);pointer-events:none}
          .track:after{content:"";position:absolute;inset:13px 15px;border-radius:999px;background:linear-gradient(90deg,rgba(220,210,188,.045),rgba(255,255,255,.018) 50%,rgba(220,210,188,.045));box-shadow:inset 0 2px 7px rgba(0,0,0,.8);pointer-events:none}
          .track:focus-visible{outline:2px solid rgba(227,207,165,.85);outline-offset:8px}
          .rail{position:absolute;z-index:1;left:25px;right:25px;top:50%;height:1px;transform:translateY(-50%);background:linear-gradient(90deg,rgba(232,214,178,.05),rgba(232,214,178,.23),rgba(232,214,178,.05))}
          .ticks{position:absolute;z-index:2;left:29px;right:29px;top:50%;height:16px;transform:translateY(-50%);display:flex;justify-content:space-between;align-items:center;pointer-events:none}
          .ticks i{width:2px;height:5px;border-radius:2px;background:rgba(226,215,190,.26)}
          .ticks i:nth-child(2),.ticks i:nth-child(4){height:8px}
          .thumb{position:absolute;z-index:4;left:10px;top:50%;width:clamp(68px,23%,88px);aspect-ratio:1;transform:translate3d(var(--x,0px),-50%,0);border-radius:50%;
            background:linear-gradient(145deg,#fffdf5 0%,#e6e0d1 42%,#bcb5a4 100%);
            box-shadow:inset 0 2px 3px rgba(255,255,255,.95),inset 0 -4px 7px rgba(87,76,59,.24),0 5px 8px rgba(0,0,0,.48),0 1px 1px rgba(255,255,255,.22);
            display:grid;place-items:center;will-change:transform}
          .thumb:before{content:"";position:absolute;inset:5px;border-radius:50%;border:1px solid rgba(91,78,58,.19);box-shadow:inset 0 1px 1px rgba(255,255,255,.7)}
          .paper{position:relative;width:58%;height:58%;perspective:160px;filter:drop-shadow(0 3px 2px rgba(60,48,31,.18));transform:rotate(-9deg) scale(var(--paper-scale,.94));}
          .fold{position:absolute;inset:0;transform-style:preserve-3d}
          .facet{position:absolute;inset:0;backface-visibility:hidden}.facet.top{transform-origin:50% 100%}.facet.right{transform-origin:0 50%}.facet.bottom{transform-origin:50% 0}.facet.left{transform-origin:100% 50%}
          .facet.top{background:linear-gradient(145deg,#fffdf4,#d9cdb4);clip-path:polygon(50% 50%,0 0,100% 0);transform:rotateX(var(--fold-top,0deg)) translateY(var(--fold-top-y,0px))}
          .facet.right{background:linear-gradient(135deg,#e9dfc9,#b9a98d);clip-path:polygon(50% 50%,100% 0,100% 100%);transform:rotateY(var(--fold-right,0deg)) translateX(var(--fold-right-x,0px))}
          .facet.bottom{background:linear-gradient(145deg,#cbbd9f,#f3ead7);clip-path:polygon(50% 50%,100% 100%,0 100%);transform:rotateX(var(--fold-bottom,0deg)) translateY(var(--fold-bottom-y,0px))}
          .facet.left{background:linear-gradient(135deg,#b4a487,#e8ddc5);clip-path:polygon(50% 50%,0 100%,0 0);transform:rotateY(var(--fold-left,0deg)) translateX(var(--fold-left-x,0px))}
          .crease{position:absolute;left:50%;top:50%;width:1px;height:70%;background:rgba(105,86,57,.34);transform:translate(-50%,-50%) rotate(45deg);box-shadow:0 0 1px rgba(255,255,255,.6)}
          .core{position:absolute;left:50%;top:50%;width:13%;height:13%;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff9e9,#a18b68 75%);transform:translate(-50%,-50%);box-shadow:0 1px 2px rgba(70,53,31,.4)}
          .label{position:absolute;z-index:2;top:50%;transform:translateY(-50%);font:8px/1 ui-monospace,monospace;letter-spacing:.2em;color:rgba(218,207,181,.42);pointer-events:none}
          .off{left:22px}.on{right:22px}
          .index{position:absolute;z-index:3;right:12px;top:50%;width:5px;height:5px;border-radius:50%;background:#65715e;opacity:.3;transform:translateY(-50%);transition:opacity .3s,box-shadow .3s,background .3s}
          :host([checked]) .index{background:#d9c58f;opacity:1;box-shadow:0 0 8px rgba(221,195,132,.65)}
          :host([disabled]){opacity:.48}
          :host([disabled]) .track{cursor:not-allowed}
          .track.dragging{cursor:grabbing}
          @media(prefers-reduced-motion:reduce){.facet{transition:none}.thumb{will-change:auto}}
        </style>
        <div class="assembly">
          <div class="track" role="switch" tabindex="0" aria-checked="false" aria-label="折叠开关">
            <span class="rail"></span><span class="ticks"><i></i><i></i><i></i><i></i><i></i></span>
            <span class="label off">FOLD</span><span class="label on">UNFOLD</span>
            <span class="thumb"><span class="paper"><span class="fold"><i class="facet top"></i><i class="facet right"></i><i class="facet bottom"></i><i class="facet left"></i><i class="crease"></i><i class="core"></i></span></span></span>
            <span class="index"></span>
          </div>
        </div>`;
      this._track = this.shadowRoot.querySelector('.track');
      this._thumb = this.shadowRoot.querySelector('.thumb');
      this._track.addEventListener('pointerdown', e => this._down(e));
      this._track.addEventListener('pointermove', e => this._move(e));
      this._track.addEventListener('pointerup', e => this._up(e));
      this._track.addEventListener('pointercancel', e => this._cancel(e));
      this._track.addEventListener('lostpointercapture', e => this._cancel(e));
      this._track.addEventListener('click', e => { if (!this._dragged && !this._disabled) this.checked = !this._checked; });
      this._track.addEventListener('keydown', e => this._key(e));
      this._sync();
      this._measure();
      if ('ResizeObserver' in window) {
        this._observer = new ResizeObserver(() => this._measure());
        this._observer.observe(this._track);
      } else window.addEventListener('resize', () => this._measure(), {passive:true});
    }
    get checked(){return this._checked}
    set checked(value){this._setChecked(!!value,true)}
    get disabled(){return this._disabled}
    set disabled(value){this._disabled=!!value;this.toggleAttribute('disabled',this._disabled);this._sync()}
    toggle(){this.checked=!this._checked;return this._checked}
    attributeChangedCallback(name,_old,value){
      if(name==='checked')this._setChecked(value!==null,false);
      if(name==='disabled'){this._disabled=value!==null;this._sync()}
    }
    _measure(){
      const rect=this._track.getBoundingClientRect();
      this._width=rect.width;
      this._thumbSize=this._thumb.getBoundingClientRect().width;
      this._paint();
    }
    _sync(){
      if(!this._track)return;
      this._track.setAttribute('aria-checked',String(this._checked));
      this._track.setAttribute('aria-disabled',String(this._disabled));
      this._track.tabIndex=this._disabled?-1:0;
      this._track.style.pointerEvents=this._disabled?'none':'auto';
      this._paint();
    }
    _setChecked(value,emit){
      if(this._checked===value){if(!this._dragging)this._springTo(value?1:0);return;}
      this._checked=value;
      if(this.hasAttribute('checked')!==value)this.toggleAttribute('checked',value);
      this._sync();
      this._springTo(value?1:0);
      if(emit){
        this.dispatchEvent(new CustomEvent('input',{bubbles:true,composed:true,detail:{checked:value}}));
        this.dispatchEvent(new CustomEvent('change',{bubbles:true,composed:true,detail:{checked:value}}));
      }
    }
    _paint(){
      if(!this._track)return;
      const travel=Math.max(0,this._width-(this._thumbSize||78)-20);
      const x=10+this._position*travel;
      this._thumb.style.setProperty('--x',x.toFixed(2)+'px');
      this.style.setProperty('--progress',this._position.toFixed(4));
      this.style.setProperty('--paper-scale',(0.88+this._position*0.14).toFixed(4));
      this.style.setProperty('--fold-top',(-this._position*18).toFixed(2)+'deg');
      this.style.setProperty('--fold-top-y',(-this._position*2).toFixed(2)+'px');
      this.style.setProperty('--fold-right',(-this._position*34).toFixed(2)+'deg');
      this.style.setProperty('--fold-right-x',(this._position*2).toFixed(2)+'px');
      this.style.setProperty('--fold-bottom',(this._position*26).toFixed(2)+'deg');
      this.style.setProperty('--fold-bottom-y',(this._position*2).toFixed(2)+'px');
      this.style.setProperty('--fold-left',(this._position*34).toFixed(2)+'deg');
      this.style.setProperty('--fold-left-x',(-this._position*2).toFixed(2)+'px');
    }
    _down(e){
      if(this._disabled||e.button!==0)return;
      e.preventDefault();
      this._pointer=e.pointerId;this._dragging=true;this._dragged=false;
      this._startX=e.clientX;this._startPosition=this._position;this._lastX=e.clientX;this._lastMove=performance.now();
      this._velocity=0;this._track.classList.add('dragging');this._track.setPointerCapture(e.pointerId);
      this._raf&&cancelAnimationFrame(this._raf);this._raf=0;
    }
    _move(e){
      if(!this._dragging||e.pointerId!==this._pointer)return;
      const travel=Math.max(1,this._width-(this._thumbSize||78)-20);
      const dx=e.clientX-this._startX;
      if(Math.abs(dx)>3)this._dragged=true;
      this._position=clamp(this._startPosition+dx/travel,0,1);
      const now=performance.now(),dt=Math.max(8,now-this._lastMove);
      this._velocity=(e.clientX-this._lastX)/dt/travel*16;
      this._lastX=e.clientX;this._lastMove=now;this._paint();
    }
    _up(e){
      if(!this._dragging||e.pointerId!==this._pointer)return;
      this._dragging=false;this._pointer=null;this._track.classList.remove('dragging');
      const next=this._dragged?(this._position>.5||this._velocity>.22):!this._checked;
      this._setChecked(next,true);
      this._dragged=true;
      setTimeout(()=>{this._dragged=false},0);
    }
    _cancel(e){
      if(!this._dragging|| (e.pointerId!==undefined&&e.pointerId!==this._pointer))return;
      this._dragging=false;this._pointer=null;this._track.classList.remove('dragging');this._springTo(this._checked?1:0);
    }
    _key(e){
      if(this._disabled)return;
      if([' ','Enter','ArrowLeft','ArrowRight','Home','End'].includes(e.key)){
        e.preventDefault();
        if(e.key==='ArrowLeft'||e.key==='Home')this.checked=false;
        else if(e.key==='ArrowRight'||e.key==='End')this.checked=true;
        else this.checked=!this._checked;
      }
    }
    _springTo(target){
      if(reducedMotion.matches){this._position=target;this._velocity=0;this._paint();return}
      if(this._raf)cancelAnimationFrame(this._raf);
      this._lastTime=0;
      const tick=time=>{
        if(!this._lastTime)this._lastTime=time;
        const dt=Math.min(.032,(time-this._lastTime)/1000);this._lastTime=time;
        const stiffness=245,damping=25;
        const acceleration=(target-this._position)*stiffness-this._velocity*damping;
        this._velocity+=acceleration*dt;this._position+=this._velocity*dt;
        this._position=clamp(this._position,-.035,1.035);this._paint();
        if(Math.abs(this._position-target)<.001&&Math.abs(this._velocity)<.01){
          this._position=target;this._velocity=0;this._paint();this._raf=0;return;
        }
        this._raf=requestAnimationFrame(tick);
      };
      this._raf=requestAnimationFrame(tick);
    }
    disconnectedCallback(){if(this._raf)cancelAnimationFrame(this._raf);if(this._observer)this._observer.disconnect()}
  }
  customElements.define('pressure-button',PressureButton);
})();