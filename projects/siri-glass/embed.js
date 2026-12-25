/* Siri Glass — isolated, one-script embed entry. */
(() => {
  'use strict';
  const script = document.currentScript;
  if (!script) return;
  const runtimeUrl = new URL('../_embed/runtime.js', script.src).href;
  const VERSIONS = {
    v220: './index.html',
    v230: './versions/2.3.0/index.html',
    v240: './versions/2.4.0/index.html',
    v250: './versions/2.5.0/index.html'
  };
  const load = () => {
    const api = window.GongshuiEmbedRuntime.mount({
      script,
      kind: 'siri-glass',
      src: VERSIONS.v250,
      title: 'Siri Glass 2.5.0 · Dynamic Island',
      ratio: '16 / 9',
      minHeight: '220px'
    });
    api.setVersion = version => {
      const next = VERSIONS[version] ? version : 'v250';
      const url = new URL(VERSIONS[next], script.src);
      url.searchParams.set('embed', '1');
      api.iframe.src = url.href;
    };
    api.getVersion = () => {
      const current = api.iframe.src;
      if (current.includes('/versions/2.3.0/')) return 'v230';
      if (current.includes('/versions/2.4.0/')) return 'v240';
      if (current.includes('/versions/2.5.0/')) return 'v250';
      return 'v220';
    };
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
