/* Contributors Globe — shared isolated iframe embed loader. */
(() => {
  'use strict';
  const script = document.currentScript;
  if (!script) return;
  const runtimeUrl = new URL('../_embed/runtime.js', script.src).href;

  const load = () => {
    const query = {};
    ['controls', 'search', 'flag', 'pins'].forEach(key => {
      if (script.hasAttribute('data-' + key)) query[key] = script.getAttribute('data-' + key);
    });
    const safeHttpsUrl = value => {
      if (!value) return '';
      try {
        const url = new URL(value, document.baseURI);
        return url.protocol === 'https:' && !url.username && !url.password ? url.href : '';
      } catch (_) { return ''; }
    };
    const dataUrl = safeHttpsUrl(script.getAttribute('data-contributors-src'));
    const submitUrl = safeHttpsUrl(script.getAttribute('data-submit-url'));
    if (dataUrl) query.data = dataUrl;
    if (submitUrl) query.submit = submitUrl;

    const api = window.GongshuiEmbedRuntime.mount({
      script, kind: 'contributors-globe', src: './index.html',
      title: script.getAttribute('data-label') || 'Contributors Globe',
      ratio: '1.6439', minHeight: '280px',
      allow: 'fullscreen; accelerometer; gyroscope', query
    });
    const listeners = new Set();
    api.selectWork = workId => api.postMessage({
      type: 'gongshui:contributors-globe:select-work', workId: String(workId || '')
    });
    api.setNight = enabled => api.postMessage({
      type: 'gongshui:contributors-globe:set-night', enabled: !!enabled
    });
    api.setLanguage = language => {
      const lang = String(language || '').trim();
      if (lang) api.postMessage({ type: 'gongshui:embed:language', lang });
    };
    api.onOpenWork = listener => {
      if (typeof listener !== 'function') return () => {};
      listeners.add(listener);
      return () => listeners.delete(listener);
    };
    api.onMessage(message => {
      if (!message || message.type !== 'gongshui:contributors-globe:open-work') return;
      listeners.forEach(listener => listener(message));
      api.element.dispatchEvent(new CustomEvent('gongshui:contributors-globe:open-work', { detail: message }));
    });
    const languageObserver = new MutationObserver(() => api.setLanguage(document.documentElement.lang));
    languageObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    const destroy = api.destroy;
    api.destroy = () => {
      languageObserver.disconnect();
      listeners.clear();
      destroy();
    };
    api.element.contributorsGlobe = api;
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
