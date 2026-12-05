/* Chrome Cube — isolated, one-script embed entry. */
(() => {
  'use strict';
  const script = document.currentScript;
  if (!script) return;
  const runtimeUrl = new URL('../_embed/runtime.js', script.src).href;
  const load = () => {
    const api = window.GongshuiEmbedRuntime.mount({
      script, kind: 'chrome-cube', src: './index.html', title: 'Chrome Cube V4',
      ratio: '16 / 9', minHeight: '180px'
    });
    api.setVersion = version => {
      const next = version === 'v3' ? 'v3' : 'v4';
      const url = new URL(next === 'v3' ? './versions/v3/index.html' : './index.html', script.src);
      url.searchParams.set('embed', '1');
      api.iframe.src = url.href;
    };
    api.getVersion = () => /\/versions\/v3\//.test(api.iframe.src) ? 'v3' : 'v4';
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
