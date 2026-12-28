/* 切尔诺贝利辐射走廊 · Chernobyl Corridor — isolated, one-script embed entry. */
(() => {
  'use strict';
  const script = document.currentScript;
  if (!script) return;
  const runtimeUrl = new URL('../_embed/runtime.js', script.src).href;
  const load = () => {
    const api = window.GongshuiEmbedRuntime.mount({
      script, kind: 'chernobyl-corridor', src: './versions/3.0/index.html', title: '切尔诺贝利辐射走廊 3.0 · 照片级 2',
      ratio: '16 / 9', minHeight: '260px'
    });
    const pathOf = version => version === 'v1' ? './index.html'
      : version === 'v2' ? './versions/2.0/index.html'
      : './versions/3.0/index.html';
    api.setVersion = version => {
      const next = version === 'v1' ? 'v1' : version === 'v2' ? 'v2' : 'v3';
      const url = new URL(pathOf(next), script.src);
      url.searchParams.set('embed', '1');
      api.iframe.src = url.href;
    };
    api.getVersion = () => /\/versions\/2\.0\//.test(api.iframe.src) ? 'v2'
      : /\/versions\/3\.0\//.test(api.iframe.src) ? 'v3' : 'v1';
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
