/* PRESSURE — tactile pressure-core button. Zero dependencies. */
(() => {
  'use strict';
  if (customElements.get('pressure-button')) return;

  const TAU = Math.PI * 2;
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

  class PressureButton extends HTMLElement {
    static get observedAttributes() { return ['checked', 'disabled']; }
    constructor() {
      super();
      this.attachShadow({mode:'open'});
      this._checked = this.hasAttribute('checked');
      this._disabled = this.hasAttribute('disabled');
      this._pressed = false;
      this._pointer = null;
      this._position = 0;
      this._velocity = 0;
      this._impact = 0;
      this._phase = 0;
      this._raf = 0;
      this._lastTime = 0;
      this._reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.shadowRoot.innerHTML = `
        <style>
          :host{display:block;width:100%;height:100%;--travel:0;--impact:0;--charge:0;touch-action:manipulation;user-select:none;-webkit-user-select:none}
          *{box-sizing:border-box}
          .assembly{appearance:none;-webkit-appearance:none;display:grid;place-items:center;position:relative;width:100%;height:100%;margin:0;padding:0;border:0;border-radius:50%;background:transparent;color:inherit;font:inherit;line-height:normal;outline:none;cursor:pointer;isolation:isolate;touch-action:manipulation}
          .assembly:focus-visible .housing{outline:2px solid rgba(236,190,111,.8);outline-offset:7px}
          .housing{position:absolute;inset:3.4%;border-radius:50%;background:linear-gradient(145deg,#747b80 0%,#333a40 12%,#151a1f 34%,#080b0e 56%,#4b5256 78%,#171c20 100%);box-shadow:inset 0 1px 1px rgba(255,255,255,.58),inset 0 -2px 5px rgba(0,0,0,.95),0 22px 38px rgba(0,0,0,.56),0 4px 8px rgba(0,0,0,.9)}
          .housing:before{content:"";position:absolute;inset:2.2%;border-radius:50%;background:repeating-conic-gradient(from -2deg,rgba(255,255,255,.24) 0deg .32deg,transparent .32deg 3deg);mask:radial-gradient(circle,transparent 0 78%,#000 78.4% 80.2%,transparent 80.6%);opacity:.48}
          .housing:after{content:"";position:absolute;inset:5.1%;border-radius:50%;border:1px solid rgba(255,255,255,.18);box-shadow:0 1px 0 rgba(0,0,0,.8),inset 0 1px 1px rgba(255,255,255,.16)}
          .bezel{position:absolute;inset:10%;border-radius:50%;background:linear-gradient(155deg,#d2d0c7 0%,#777d7d 8%,#252c31 20%,#090d11 47%,#53595b 70%,#14191c 88%,#92948b 100%);box-shadow:inset 0 2px 2px rgba(255,255,255,.72),inset 0 -3px 5px rgba(0,0,0,.95),0 1px 2px rgba(0,0,0,.8)}
          .bezel:before{content:"";position:absolute;inset:3.4%;border-radius:50%;border:1px solid rgba(255,255,255,.22);box-shadow:0 0 0 1px rgba(0,0,0,.65),inset 0 1px 1px rgba(255,255,255,.22)}
          .bezel:after{content:"";position:absolute;inset:8%;border-radius:50%;background:conic-gradient(from 0deg,rgba(255,255,255,.12),transparent 17%,rgba(0,0,0,.42) 36%,transparent 55%,rgba(255,255,255,.15) 72%,transparent);opacity:.65}
          .chamber{position:absolute;inset:17%;border-radius:50%;background:radial-gradient(circle at 38% 27%,#58616a 0%,#20282e 26%,#090e13 64%,#030608 100%);box-shadow:inset 0 4px 10px rgba(0,0,0,.95),inset 0 -1px 1px rgba(255,255,255,.24),0 0 0 1px rgba(0,0,0,.85);overflow:hidden}
          .chamber:before{content:"";position:absolute;inset:2%;border-radius:50%;background:linear-gradient(145deg,rgba(255,255,255,.19),transparent 24% 69%,rgba(255,255,255,.06));z-index:2;pointer-events:none}
          .chamber:after{content:"";position:absolute;inset:0;border-radius:50%;box-shadow:inset 0 0 22px 6px rgba(0,0,0,.65);z-index:3;pointer-events:none}
          svg{position:absolute;z-index:4;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none}
          .membrane{fill:url(#fluid);stroke:rgba(255,224,171,.76);stroke-width:1.1;filter:url(#soft)}
          .membrane-edge{fill:none;stroke:rgba(255,242,214,.72);stroke-width:1.1;opacity:.82}
          .core-glint{fill:none;stroke:rgba(255,255,255,.72);stroke-width:2;stroke-linecap:round;opacity:.68}
          .wave{fill:none;stroke:rgba(240,190,112,.7);stroke-width:1.2;opacity:0;transform-origin:120px 120px}
          .wave.w2{stroke:rgba(255,235,194,.34);stroke-width:.8}
          .piston{z-index:3;position:absolute;inset:23%;border-radius:50%;transform:translateY(calc(var(--travel)*10%)) scale(calc(1 - var(--travel)*.035));background:linear-gradient(145deg,#aeb3b0 0%,#616a6d 9%,#20272c 25%,#080d11 49%,#8a8e89 74%,#30383b 100%);box-shadow:inset 0 2px 2px rgba(255,255,255,.72),inset 0 -5px 8px rgba(0,0,0,.95),0 0 0 1px rgba(0,0,0,.85),0 5px 9px rgba(0,0,0,.55);transition:filter .2s;will-change:transform}
          .piston:before{content:"";position:absolute;inset:5%;border-radius:50%;border:1px solid rgba(255,255,255,.28);box-shadow:inset 0 1px 1px rgba(255,255,255,.3)}
          .piston:after{content:"";position:absolute;inset:16%;border-radius:50%;background:radial-gradient(ellipse at 35% 24%,rgba(255,255,255,.27),transparent 34%),radial-gradient(circle at 50% 60%,rgba(10,14,17,.9),rgba(32,40,43,.35) 56%,rgba(255,255,255,.08) 76%,transparent 79%);box-shadow:inset 0 0 12px rgba(0,0,0,.85)}
          .piston-core{position:absolute;inset:32%;border-radius:50%;background:radial-gradient(circle at 35% 28%,#fff2d7 0%,#e7bd7d 9%,#a36f38 24%,#2c2117 52%,#0b0c0d 72%);box-shadow:0 0 8px rgba(226,169,89,.22),inset 0 1px 2px rgba(255,255,255,.82),inset 0 -3px 5px rgba(0,0,0,.9);transform:scale(calc(1 + var(--charge)*.045))}
          .piston-core:after{content:"";position:absolute;inset:28%;border-radius:50%;background:#f4d9a8;filter:blur(5px);opacity:calc(.16 + var(--charge)*.35)}
          .index{position:absolute;inset:0;pointer-events:none}
          .index i{position:absolute;left:50%;top:4.8%;width:2px;height:5px;background:linear-gradient(#e1d2b5,transparent);transform-origin:50% 900%;opacity:.72}
          .index i:nth-child(1){transform:rotate(0deg)}.index i:nth-child(2){transform:rotate(30deg)}.index i:nth-child(3){transform:rotate(60deg)}.index i:nth-child(4){transform:rotate(90deg)}.index i:nth-child(5){transform:rotate(120deg)}.index i:nth-child(6){transform:rotate(150deg)}.index i:nth-child(7){transform:rotate(180deg)}.index i:nth-child(8){transform:rotate(210deg)}.index i:nth-child(9){transform:rotate(240deg)}.index i:nth-child(10){transform:rotate(270deg)}.index i:nth-child(11){transform:rotate(300deg)}.index i:nth-child(12){transform:rotate(330deg)}
          .fastener{position:absolute;width:3.5%;aspect-ratio:1;border-radius:50%;background:radial-gradient(circle at 35% 30%,#d1d0c6,#52595b 38%,#12171a 72%);box-shadow:0 1px 2px #000,inset 0 1px 1px rgba(255,255,255,.5)}
          .f1{left:18%;top:49%}.f2{right:18%;top:49%}
          .engrave{position:absolute;bottom:12%;left:0;right:0;text-align:center;color:rgba(224,218,203,.52);font:7px/1 ui-monospace,monospace;letter-spacing:.32em;text-indent:.32em}
          .status-ring{position:absolute;inset:15%;border-radius:50%;border:1px solid rgba(220,173,104,calc(.12 + var(--charge)*.4));box-shadow:0 0 calc(4px + var(--charge)*12px) rgba(220,173,104,calc(var(--charge)*.24));pointer-events:none;transition:border-color .25s,box-shadow .25s}
          :host([checked]) .status-ring{border-color:rgba(232,182,104,.68);box-shadow:0 0 18px rgba(224,165,86,.22),inset 0 0 12px rgba(224,165,86,.08)}
          :host([disabled]){opacity:.45}
          :host([disabled]) .assembly{cursor:not-allowed}
          @media(prefers-reduced-motion:reduce){.piston{transition:none}}
        </style>
        <button class="assembly" type="button" role="switch" aria-checked="false" part="button">
          <span class="housing"></span><span class="bezel"></span><span class="chamber"></span>
          <svg viewBox="0 0 240 240" aria-hidden="true">
            <defs>
              <radialGradient id="fluid" cx="37%" cy="25%" r="78%"><stop offset="0" stop-color="#fff1d4"/><stop offset=".18" stop-color="#e9bd7e"/><stop offset=".42" stop-color="#956638"/><stop offset=".68" stop-color="#30271d"/><stop offset="1" stop-color="#090b0c"/></radialGradient>
              <filter id="soft"><feGaussianBlur stdDeviation=".35"/></filter>
            </defs>
            <path class="membrane" d="M120 65 C150 65 175 90 175 120 C175 150 150 175 120 175 C90 175 65 150 65 120 C65 90 90 65 120 65Z"/>
            <path class="membrane-edge" d="M120 69 C148 69 171 92 171 120"/>
            <path class="core-glint" d="M87 94 Q100 78 119 80"/>
            <circle class="wave w1" cx="120" cy="120" r="42"/><circle class="wave w2" cx="120" cy="120" r="42"/>
          </svg>
          <span class="piston"><span class="piston-core"></span></span>
          <span class="status-ring"></span><span class="index"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span>
          <span class="fastener f1"></span><span class="fastener f2"></span><span class="engrave">P / 01</span>
        </button>`;
      this._button = this.shadowRoot.querySelector('button');
      this._membrane = this.shadowRoot.querySelector('.membrane');
      this._membraneEdge = this.shadowRoot.querySelector('.membrane-edge');
      this._waves = [...this.shadowRoot.querySelectorAll('.wave')];
      this._button.addEventListener('pointerdown', e => this._onDown(e));
      this._button.addEventListener('pointerup', e => this._onUp(e));
      this._button.addEventListener('pointercancel', e => this._onCancel(e));
      this._button.addEventListener('lostpointercapture', e => this._onCancel(e));
      this._button.addEventListener('keydown', e => {
        if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!this._pressed) this._beginPress(); }
      });
      this._button.addEventListener('keyup', e => {
        if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); this._finishPress(); }
      });
      this._button.addEventListener('blur', () => this._finishPress());
      this._sync();
    }

    get checked() { return this._checked; }
    set checked(value) { this._setChecked(!!value, true); }
    get disabled() { return this._disabled; }
    set disabled(value) {
      this._disabled = !!value;
      this.toggleAttribute('disabled', this._disabled);
      this._sync();
    }
    toggle() { this.checked = !this.checked; return this._checked; }

    attributeChangedCallback(name, _old, value) {
      if (name === 'checked') this._setChecked(value !== null, false);
      if (name === 'disabled') { this._disabled = value !== null; this._sync(); }
    }
    _sync() {
      if (!this._button) return;
      this._button.disabled = this._disabled;
      this._button.setAttribute('aria-checked', String(this._checked));
      this._button.setAttribute('aria-label', this.getAttribute('aria-label') || (this._checked ? '关闭压力按钮' : '开启压力按钮'));
      this._button.setAttribute('aria-pressed', String(this._checked));
    }
    _setChecked(value, emit) {
      if (this._checked === value) return;
      this._checked = value;
      if (this.hasAttribute('checked') !== value) this.toggleAttribute('checked', value);
      this._sync();
      this._impact = 1;
      this._velocity -= .12;
      this._phase = 0;
      this._wake();
      if (emit) {
        this.dispatchEvent(new CustomEvent('input', {bubbles:true,composed:true,detail:{checked:value}}));
        this.dispatchEvent(new CustomEvent('change', {bubbles:true,composed:true,detail:{checked:value}}));
      }
    }
    _onDown(event) {
      if (this._disabled || event.button !== 0) return;
      event.preventDefault();
      this._pointer = event.pointerId;
      this._button.setPointerCapture(event.pointerId);
      this._beginPress();
    }
    _onUp(event) {
      if (this._pointer !== event.pointerId) return;
      this._pointer = null;
      this._finishPress();
    }
    _onCancel(event) {
      if (this._pointer !== null && event.pointerId !== undefined && this._pointer !== event.pointerId) return;
      this._pointer = null;
      if (this._pressed) this._release(false);
    }
    _beginPress() {
      if (this._disabled || this._pressed) return;
      this._pressed = true;
      this._velocity += 1.8;
      this._impact = .25;
      this._wake();
    }
    _finishPress() {
      if (!this._pressed || this._disabled) return;
      this._release(true);
    }
    _release(toggle) {
      this._pressed = false;
      this._velocity -= 2.6;
      this._impact = 1;
      this._phase = 0;
      if (toggle) this._setChecked(!this._checked, true);
      this._wake();
    }
    _wake() {
      if (this._reduced) { this._position = this._pressed ? 1 : 0; this._velocity = 0; this._impact = 0; this._render(0); return; }
      if (this._raf) return;
      this._lastTime = 0;
      this._raf = requestAnimationFrame(t => this._tick(t));
    }
    _tick(time) {
      if (!this._lastTime) this._lastTime = time;
      const dt = Math.min(.032, (time - this._lastTime) / 1000);
      this._lastTime = time;
      const target = this._pressed ? 1 : 0;
      const stiffness = this._pressed ? 260 : 190;
      const damping = this._pressed ? 27 : 18;
      const acceleration = (target - this._position) * stiffness - this._velocity * damping;
      this._velocity += acceleration * dt;
      this._position += this._velocity * dt;
      this._impact *= Math.exp(-dt * 5.8);
      this._phase += dt * 5.2;
      this._position = clamp(this._position, -.11, 1.08);
      this._render(dt);
      if (Math.abs(this._position - target) < .001 && Math.abs(this._velocity) < .008 && this._impact < .012) {
        this._position = target; this._velocity = 0; this._impact = 0;
        this._render(0); this._raf = 0; return;
      }
      this._raf = requestAnimationFrame(t => this._tick(t));
    }
    _render() {
      const press = clamp(this._position, 0, 1);
      const impact = clamp(this._impact, 0, 1);
      const charge = this._checked ? 1 : 0;
      this.style.setProperty('--travel', String(press));
      this.style.setProperty('--impact', String(impact));
      this.style.setProperty('--charge', String(charge));
      const amplitude = (0.025 + impact * .14 + press * .035) * (this._checked ? 1.12 : 1);
      const phase = this._phase;
      const points = 56;
      let d = '';
      for (let i=0;i<points;i++) {
        const a = i / points * TAU;
        const r = 48 * (1 + Math.sin(a*3 + phase)*amplitude + Math.sin(a*7 - phase*1.4)*amplitude*.32);
        const x = 120 + Math.cos(a)*r;
        const y = 120 + Math.sin(a)*r;
        d += (i ? 'L' : 'M') + x.toFixed(2) + ' ' + y.toFixed(2) + ' ';
      }
      this._membrane.setAttribute('d', d + 'Z');
      this._membraneEdge.setAttribute('d', d + 'Z');
      this._waves.forEach((wave, i) => {
        const wavePhase = (phase * 1.4 + i * .46) % 1;
        wave.setAttribute('r', String(42 + wavePhase * 35));
        wave.style.opacity = String(impact * (1 - wavePhase) * .72);
      });
    }
  }

  customElements.define('pressure-button', PressureButton);
})();