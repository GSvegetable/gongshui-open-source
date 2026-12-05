/* Gongshui Embed Runtime — shared isolated iframe mount contract.
 * Public API: element, iframe, ready, postMessage(), onMessage(), destroy().
 */
(() => {
  'use strict';
  if (window.GongshuiEmbedRuntime) return;

  const mount = options => {
    const config = options || {};
    const script = config.script || document.currentScript;
    if (!script) throw new Error('Gongshui embed loader requires its script element.');

    const targetId = script.getAttribute('data-target');
    let slot = targetId ? document.getElementById(targetId) : script.previousElementSibling;
    let ownsSlot = false;
    if (!slot || (!targetId && !slot.hasAttribute('data-gongshui-embed-slot'))) {
      slot = document.createElement('div');
      slot.setAttribute('data-gongshui-embed-slot', '');
      ownsSlot = true;
      const insert = () => {
        if (script.parentNode && script.parentNode !== document.head) script.parentNode.insertBefore(slot, script);
        else (document.body || document.documentElement).appendChild(slot);
      };
      if (document.body) insert();
      else document.addEventListener('DOMContentLoaded', insert, { once: true });
    }

    const previous = {
      style: slot.getAttribute('style'),
      kind: slot.getAttribute('data-gongshui-embed'),
      marker: slot.getAttribute('data-gongshui-embed-slot'),
      children: [...slot.childNodes]
    };

    const kind = String(config.kind || 'component');
    slot.setAttribute('data-gongshui-embed', kind);
    slot.style.display = slot.style.display || 'block';
    slot.style.width = script.getAttribute('data-width') || slot.style.width || '100%';
    if (script.hasAttribute('data-height')) slot.style.height = script.getAttribute('data-height');
    else if (!slot.hasAttribute('data-embed-fill') && !slot.style.height) {
      slot.style.aspectRatio = script.getAttribute('data-ratio') || config.ratio || '16 / 9';
      slot.style.minHeight = script.getAttribute('data-min-height') || config.minHeight || '160px';
    }
    if (!slot.hasAttribute('data-embed-fill') && !slot.style.position) slot.style.position = 'relative';
    slot.style.overflow = 'hidden';

    const frameUrl = new URL(config.src, script.src);
    frameUrl.searchParams.set('embed', '1');
    const lang = script.getAttribute('data-lang') || document.documentElement.lang;
    if (lang && !frameUrl.searchParams.has('lang')) frameUrl.searchParams.set('lang', lang);
    if (config.query) {
      Object.entries(config.query).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '') frameUrl.searchParams.set(key, String(value));
      });
    }

    const frame = document.createElement('iframe');
    frame.src = frameUrl.href;
    frame.title = script.getAttribute('data-label') || config.title || 'Gongshui interactive work';
    frame.className = script.getAttribute('data-frame-class') || '';
    (script.getAttribute('data-frame-attributes') || '').split(/\\s+/).filter(name => /^[a-z][a-z0-9-]*$/i.test(name)).forEach(name => frame.setAttribute(name, ''));
    if (script.hasAttribute('data-ready-on-load')) frame.setAttribute('data-ready-on-load', '');
    frame.loading = script.getAttribute('data-loading') || 'lazy';
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.allow = config.allow || 'fullscreen';
    frame.style.cssText = 'display:block;position:absolute;inset:0;width:100%;height:100%;border:0;margin:0;padding:0;background:transparent;';
    const origin = frameUrl.origin;
    const listeners = new Set();
    const pendingMessages = [];
    let frameLoaded = false;
    let destroyed = false;
    let settled = false;
    let resolveReady;
    const ready = new Promise(resolve => { resolveReady = resolve; });
    const timeout = window.setTimeout(() => {
      if (settled || destroyed) return;
      settled = true;
      slot.dispatchEvent(new CustomEvent('gongshui:embed:error', { detail: { kind, element: slot, iframe: frame } }));
      resolveReady(false);
    }, Number(script.getAttribute('data-timeout')) || 30000);

    const onLoad = () => {
      if (destroyed || settled) return;
      settled = true;
      frameLoaded = true;
      window.clearTimeout(timeout);
      while (pendingMessages.length) frame.contentWindow.postMessage(pendingMessages.shift(), origin);
      resolveReady(true);
      slot.dispatchEvent(new CustomEvent('gongshui:embed:load', { detail: { kind, element: slot, iframe: frame, api } }));
    };
    const onError = () => {
      if (destroyed || settled) return;
      settled = true;
      window.clearTimeout(timeout);
      resolveReady(false);
      slot.dispatchEvent(new CustomEvent('gongshui:embed:error', { detail: { kind, element: slot, iframe: frame } }));
    };
    const onWindowMessage = event => {
      if (destroyed || event.source !== frame.contentWindow || event.origin !== origin) return;
      listeners.forEach(listener => {
        try { listener(event.data, event); } catch (error) { window.setTimeout(() => { throw error; }); }
      });
      slot.dispatchEvent(new CustomEvent('gongshui:embed:message', { detail: { kind, data: event.data, event } }));
    };

    frame.addEventListener('load', onLoad);
    frame.addEventListener('error', onError);
    window.addEventListener('message', onWindowMessage);
    slot.replaceChildren(frame);

    const api = {
      kind, element: slot, iframe: frame, ready,
      postMessage(message) {
        if (destroyed || !frame.contentWindow || !message || typeof message !== 'object') return false;
        if (!frameLoaded) pendingMessages.push(message);
        else frame.contentWindow.postMessage(message, origin);
        return true;
      },
      onMessage(listener) {
        if (typeof listener !== 'function') return () => {};
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
      destroy() {
        if (destroyed) return;
        destroyed = true;
        window.clearTimeout(timeout);
        if (!settled) resolveReady(false);
        listeners.clear();
        pendingMessages.length = 0;
        frame.removeEventListener('load', onLoad);
        frame.removeEventListener('error', onError);
        window.removeEventListener('message', onWindowMessage);
        frame.remove();
        if (ownsSlot) slot.remove();
        else {
          slot.replaceChildren(...previous.children);
          if (previous.style === null) slot.removeAttribute('style');
          else slot.setAttribute('style', previous.style);
          if (previous.kind === null) slot.removeAttribute('data-gongshui-embed');
          else slot.setAttribute('data-gongshui-embed', previous.kind);
          if (previous.marker === null) slot.removeAttribute('data-gongshui-embed-slot');
          else slot.setAttribute('data-gongshui-embed-slot', previous.marker);
          delete slot.gongshuiEmbed;
        }
      }
    };

    slot.gongshuiEmbed = api;
    window.dispatchEvent(new CustomEvent('gongshui:embed:ready', {
      detail: { kind, element: slot, iframe: frame, api }
    }));
    return api;
  };

  window.GongshuiEmbedRuntime = Object.freeze({ mount });
})();
