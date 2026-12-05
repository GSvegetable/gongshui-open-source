/* The Bookmark Hall — shared isolated iframe embed loader. */
(() => {
  'use strict';
  const script = document.currentScript;
  if (!script) return;
  const runtimeUrl = new URL('../_embed/runtime.js', script.src).href;

  const load = () => {
    const query = {};
    ['icons', 'controls', 'max-items'].forEach(key => {
      if (script.hasAttribute('data-' + key)) query[key] = script.getAttribute('data-' + key);
    });
    const api = window.GongshuiEmbedRuntime.mount({
      script, kind: 'bookmark-hall', src: './index.html',
      title: script.getAttribute('data-label') || 'The Bookmark Hall',
      ratio: '1.6439', minHeight: '280px',
      allow: 'fullscreen; accelerometer; gyroscope', query
    });
    const listeners = new Set();
    api.setItems = items => {
      if (!Array.isArray(items)) return false;
      return api.postMessage({ type: 'gongshui:bookmark-hall:data', items: items.slice(0, 300) });
    };
    api.controls = {
      advance: delta => api.postMessage({ type: 'gongshui:bookmark-hall:control', action: 'advance', delta: Number(delta) || 1 }),
      back: () => api.postMessage({ type: 'gongshui:bookmark-hall:control', action: 'back' }),
      openCurrent: () => api.postMessage({ type: 'gongshui:bookmark-hall:control', action: 'openCurrent' })
    };
    api.setLanguage = language => {
      const lang = String(language || '').trim();
      if (lang) api.postMessage({ type: 'gongshui:embed:language', lang });
    };
    api.onOpen = listener => {
      if (typeof listener !== 'function') return () => {};
      listeners.add(listener);
      return () => listeners.delete(listener);
    };
    api.onMessage(message => {
      if (!message || message.type !== 'gongshui:bookmark-hall:open') return;
      listeners.forEach(listener => listener(message));
      api.element.dispatchEvent(new CustomEvent('gongshui:bookmark-hall:open', { detail: message }));
    });
    const languageObserver = new MutationObserver(() => api.setLanguage(document.documentElement.lang));
    languageObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    const destroy = api.destroy;
    api.destroy = () => {
      languageObserver.disconnect();
      listeners.clear();
      destroy();
    };
    api.setLanguage(document.documentElement.lang);
  };

  if (window.GongshuiEmbedRuntime) load();
  else {
    const runtime = document.createElement('script');
    runtime.src = runtimeUrl;
    runtime.onload = load;
    runtime.onerror = () => script.dispatchEvent(new CustomEvent('gongshui:embed:error', { bubbles: true }));
    document.head.appendChild(runtime);
  }
})();
