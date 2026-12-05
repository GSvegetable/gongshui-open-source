/* Liquid Mercury Toggle — isolated iframe embed loader. */
(() => {
  'use strict';
  const script = document.currentScript;
  if (!script) return;
  const baseUrl = new URL('./', script.src);
  const targetId = script.getAttribute('data-target');
  let slot = targetId ? document.getElementById(targetId) : script.previousElementSibling;
  let ownsSlot = false;
  if (!slot || (!targetId && !slot.hasAttribute('data-liquid-toggle-embed'))) {
    slot = document.createElement('div');
    slot.setAttribute('data-liquid-toggle-embed', '');
    ownsSlot = true;
    const insert = () => {
      if (script.parentNode && script.parentNode !== document.head) script.parentNode.insertBefore(slot, script);
      else (document.body || document.documentElement).appendChild(slot);
    };
    if (document.body) insert();
    else document.addEventListener('DOMContentLoaded', insert, { once: true });
  }
  const previousStyle = slot.getAttribute('style');
  const previousKind = slot.getAttribute('data-gongshui-embed');
  const previousChildren = [...slot.childNodes];
  slot.setAttribute('data-gongshui-embed', 'liquid-toggle');
  slot.style.display = slot.style.display || 'block';
  slot.style.width = script.getAttribute('data-width') || slot.style.width || '100%';
  if (script.hasAttribute('data-height')) slot.style.height = script.getAttribute('data-height');
  else if (!slot.hasAttribute('data-embed-fill') && !slot.style.height) {
    slot.style.aspectRatio = '240 / 112';
    slot.style.minHeight = '112px';
  }
  if (!slot.hasAttribute('data-embed-fill') && !slot.style.position) slot.style.position = 'relative';
  slot.style.overflow = 'hidden';
  const requestedEngine = script.getAttribute('data-engine');
  let currentVersion = ['legacy','math','math2','v4'].includes(requestedEngine) ? requestedEngine : 'math2';
  const lang = script.getAttribute('data-lang') || document.documentElement.lang;
  const makeFrameUrl = version => {
    const page = version === 'legacy' ? 'versions/1.7.3/index.html' : version === 'math2' ? 'math2.html' : version === 'v4' ? 'versions/4.0.0/index.html' : 'math.html';
    const url = new URL(page, baseUrl);
    url.searchParams.set('embed', '1');
    url.searchParams.set('v', version === 'legacy' ? '1.7.3' : version === 'math2' ? '2.0.4' : version === 'v4' ? '4.0.0' : '3.1.0');
    if (lang) url.searchParams.set('lang', lang);
    return url;
  };
  const frameUrl = makeFrameUrl(currentVersion);
  let frame = document.createElement('iframe');
  frame.src = frameUrl.href;
  frame.title = script.getAttribute('data-label') || 'Liquid Mercury Toggle · 水银液态开关';
  frame.loading = script.getAttribute('data-loading') || 'eager';
  frame.referrerPolicy = 'strict-origin-when-cross-origin';
  frame.style.cssText = 'position:absolute;inset:0;display:block;width:100%;height:100%;border:0;margin:0;padding:0;background:transparent;';
  const frameOrigin = new URL(frame.src).origin;
  const listeners = new Set();
  const pending = [];
  let frameReady = false;
  const initialVersion = currentVersion;
  const frames = new Map([[currentVersion, frame]]);
  const loadedVersions = new Set();
  let pendingVersion = null;
  let api;
  let currentChecked = script.getAttribute('data-checked') === 'true';
  let currentDisabled = script.getAttribute('data-disabled') === 'true';
  let currentGlow = script.getAttribute('data-glow') || '';
  let currentMode = 'return';
  let destroyed = false;
  let resolveReady;
  const ready = new Promise(resolve => { resolveReady = resolve; });
  const flushFrame = target => {
    if (!target?.contentWindow) return;
    while (pending.length) target.contentWindow.postMessage(pending.shift(), frameOrigin);
    if (currentChecked) target.contentWindow.postMessage({ type: 'gongshui:liquid-toggle:set', checked: true }, frameOrigin);
    if (currentDisabled) target.contentWindow.postMessage({ type: 'gongshui:liquid-toggle:disabled', disabled: true }, frameOrigin);
    if (currentGlow) target.contentWindow.postMessage({ type: 'gongshui:liquid-toggle:glow', color: currentGlow }, frameOrigin);
    if (currentVersion === 'legacy') target.contentWindow.postMessage({ type: 'gongshui:liquid-toggle:mode', mode: currentMode }, frameOrigin);
    target.contentWindow.postMessage({ type: 'gongshui:embed:ping' }, frameOrigin);
  };
  const activateFrame = (version, target) => {
    const previous = frame;
    if (previous && previous !== target) {
      previous.style.display = 'none';
      previous.style.opacity = '0';
      previous.style.pointerEvents = 'none';
    }
    frame = target;
    currentVersion = version;
    frameReady = true;
    pendingVersion = null;
    api.iframe = target;
    target.style.display = 'block';
    target.style.position = 'absolute';
    target.style.inset = '0';
    target.style.opacity = '1';
    target.style.pointerEvents = 'auto';
    flushFrame(target);
    resolveReady(true);
  };
  const send = message => {
    if (destroyed || !frame.contentWindow) return;
    if (!frameReady) pending.push(message);
    else frame.contentWindow.postMessage(message, frameOrigin);
  };
  const onLoad = () => {
    if (destroyed) return;
    loadedVersions.add(initialVersion);
    if (frame === initialFrame && !pendingVersion) activateFrame(initialVersion, initialFrame);
    else initialFrame.style.display = 'none';
  };
  const initialFrame = frame;
  const onMessage = event => {
    if (event.source !== frame.contentWindow || event.origin !== frameOrigin || !event.data) return;
    if (event.data.type !== 'gongshui:liquid-toggle:change') return;
    const detail = { checked: !!event.data.checked };
    currentChecked = detail.checked;
    listeners.forEach(listener => listener(detail));
    slot.dispatchEvent(new CustomEvent('gongshui:liquid-toggle:change', { detail }));
  };
  frame.addEventListener('load', onLoad);
  window.addEventListener('message', onMessage);
  slot.replaceChildren(frame);
  api = {
    element: slot, iframe: frame, ready,
    setChecked(checked) { currentChecked = !!checked; send({ type: 'gongshui:liquid-toggle:set', checked: currentChecked }); },
    setGlow(color) { currentGlow = String(color || ''); send({ type: 'gongshui:liquid-toggle:glow', color: currentGlow }); },
    setDisabled(disabled) { currentDisabled = !!disabled; send({ type: 'gongshui:liquid-toggle:disabled', disabled: currentDisabled }); },
    setMode(mode) { if (['return', 'pulse', 'gyro'].includes(mode)) { currentMode = mode; send({ type: 'gongshui:liquid-toggle:mode', mode }); } },
    setVersion(version) {
      const next = ['legacy','math','math2','v4'].includes(version) ? version : 'math2';
      if (destroyed) return;
      if (next === currentVersion) {
        pendingVersion = null;
        return;
      }
      const cached = frames.get(next);
      if (cached && loadedVersions.has(next)) {
        activateFrame(next, cached);
        return;
      }
      pendingVersion = next;
      if (cached) return;

      const nextFrame = document.createElement('iframe');
      nextFrame.title = initialFrame.title;
      nextFrame.loading = 'eager';
      nextFrame.referrerPolicy = initialFrame.referrerPolicy;
      nextFrame.style.cssText = 'position:absolute;inset:0;display:none;width:100%;height:100%;border:0;margin:0;padding:0;background:transparent;opacity:0;pointer-events:none;';
      frames.set(next, nextFrame);
      nextFrame.addEventListener('load', () => {
        if (destroyed) {
          nextFrame.remove();
          frames.delete(next);
          return;
        }
        loadedVersions.add(next);
        if (pendingVersion === next) activateFrame(next, nextFrame);
      }, { once: true });
      nextFrame.addEventListener('error', () => {
        frames.delete(next);
        if (pendingVersion === next) {
          pendingVersion = null;
          const fallback = frames.get(currentVersion);
          if (fallback && loadedVersions.has(currentVersion)) {
            frame = fallback;
            frameReady = true;
            api.iframe = fallback;
            fallback.style.display = 'block';
            fallback.style.opacity = '1';
            fallback.style.pointerEvents = 'auto';
          }
        }
        nextFrame.remove();
      }, { once: true });
      slot.appendChild(nextFrame);
      nextFrame.src = makeFrameUrl(next).href;
    },
    getVersion() { return currentVersion; },
    toggle() { currentChecked = !currentChecked; send({ type: 'gongshui:liquid-toggle:set', checked: currentChecked }); },
    onChange(listener) {
      if (typeof listener !== 'function') return () => {};
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    destroy() {
      if (destroyed) return;
      destroyed = true; resolveReady(false); listeners.clear(); pending.length = 0;
      initialFrame.removeEventListener('load', onLoad);
      window.removeEventListener('message', onMessage);
      frames.forEach(cachedFrame => cachedFrame.remove());
      frames.clear();
      if (ownsSlot) slot.remove();
      else {
        slot.replaceChildren(...previousChildren);
        if (previousStyle === null) slot.removeAttribute('style'); else slot.setAttribute('style', previousStyle);
        if (previousKind === null) slot.removeAttribute('data-gongshui-embed'); else slot.setAttribute('data-gongshui-embed', previousKind);
        delete slot.gongshuiEmbed;
      }
    }
  };
  slot.gongshuiEmbed = api;
  window.dispatchEvent(new CustomEvent('gongshui:embed:ready', {
    detail: { kind: 'liquid-toggle', element: slot, iframe: frame, api }
  }));
})();