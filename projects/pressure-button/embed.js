/* PRESSURE — isolated iframe embed loader. */
(() => {
  'use strict';
  const script = document.currentScript;
  if (!script) return;
  const base = new URL('./', script.src);
  const targetId = script.getAttribute('data-target');
  let slot = targetId ? document.getElementById(targetId) : script.previousElementSibling;
  let ownsSlot = false;
  if (!slot || (!targetId && !slot.hasAttribute('data-pressure-button-embed'))) {
    slot = document.createElement('div');
    slot.setAttribute('data-pressure-button-embed','');
    ownsSlot = true;
    const insert = () => {
      if (script.parentNode && script.parentNode !== document.head) script.parentNode.insertBefore(slot,script);
      else (document.body || document.documentElement).appendChild(slot);
    };
    if (document.body) insert(); else document.addEventListener('DOMContentLoaded',insert,{once:true});
  }
  const previousStyle = slot.getAttribute('style');
  const previousKind = slot.getAttribute('data-gongshui-embed');
  const previousChildren = [...slot.childNodes];
  slot.setAttribute('data-gongshui-embed','pressure-button');
  slot.style.display = slot.style.display || 'grid';
  slot.style.placeItems = 'center';
  slot.style.width = script.getAttribute('data-width') || slot.style.width || '100%';
  if (script.hasAttribute('data-height')) slot.style.height = script.getAttribute('data-height');
  else if (!slot.hasAttribute('data-embed-fill') && !slot.style.height) {
    slot.style.aspectRatio = '1 / 1';
    slot.style.minHeight = '150px';
  }
  slot.style.overflow = 'hidden';
  const url = new URL('index.html',base);
  url.searchParams.set('embed','1');
  url.searchParams.set('v',script.getAttribute('data-version') || '1.0.1');
  const frame = document.createElement('iframe');
  frame.src = url.href;
  frame.title = script.getAttribute('data-label') || 'PRESSURE 精密压力按钮';
  frame.loading = script.getAttribute('data-loading') || 'eager';
  frame.referrerPolicy = 'strict-origin-when-cross-origin';
  frame.style.cssText = 'display:block;width:100%;height:100%;border:0;margin:0;padding:0;background:transparent;';
  const origin = new URL(frame.src).origin;
  const listeners = new Set();
  const pending = [];
  let ready = false, destroyed = false, resolveReady;
  const readyPromise = new Promise(resolve => resolveReady = resolve);
  const send = message => {
    if (destroyed || !frame.contentWindow) return;
    if (!ready) pending.push(message); else frame.contentWindow.postMessage(message,origin);
  };
  const onLoad = () => {
    ready = true; resolveReady(true);
    while (pending.length) frame.contentWindow.postMessage(pending.shift(),origin);
  };
  const onMessage = event => {
    if (event.source !== frame.contentWindow || event.origin !== origin || !event.data) return;
    if (event.data.type !== 'gongshui:pressure-button:change') return;
    const detail = {checked:!!event.data.checked};
    listeners.forEach(fn => fn(detail));
    slot.dispatchEvent(new CustomEvent('gongshui:pressure-button:change',{detail}));
  };
  frame.addEventListener('load',onLoad);
  window.addEventListener('message',onMessage);
  slot.replaceChildren(frame);
  const api = {
    element:slot,iframe:frame,ready:readyPromise,
    setChecked(value){send({type:'gongshui:pressure-button:set',checked:!!value});},
    setDisabled(value){send({type:'gongshui:pressure-button:disabled',disabled:!!value});},
    toggle(){send({type:'gongshui:pressure-button:toggle'});},
    onChange(fn){if(typeof fn!=='function')return()=>{};listeners.add(fn);return()=>listeners.delete(fn);},
    destroy(){
      if(destroyed)return;destroyed=true;resolveReady(false);listeners.clear();pending.length=0;
      frame.removeEventListener('load',onLoad);window.removeEventListener('message',onMessage);frame.remove();
      if(ownsSlot)slot.remove();else{
        slot.replaceChildren(...previousChildren);
        if(previousStyle===null)slot.removeAttribute('style');else slot.setAttribute('style',previousStyle);
        if(previousKind===null)slot.removeAttribute('data-gongshui-embed');else slot.setAttribute('data-gongshui-embed',previousKind);
        delete slot.gongshuiEmbed;
      }
    }
  };
  slot.gongshuiEmbed=api;
  window.dispatchEvent(new CustomEvent('gongshui:embed:ready',{detail:{kind:'pressure-button',element:slot,iframe:frame,api}}));
})();