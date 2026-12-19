/* Thorn Rose — isolated, one-script embed entry using the shared runtime. Defaults to the 2.0 edition. */
(() => {
  'use strict';
  const script = document.currentScript;
  if (!script) return;
  const runtimeUrl = new URL('../_embed/runtime.js', script.src).href;
  const load = () => window.GongshuiEmbedRuntime.mount({
    script, kind: 'thorn-switch', src: './versions/2.0/index.html', title: 'Thorn Rose · 荆棘玫瑰',
    ratio: '2 / 1', minHeight: '220px'
  });
  if (window.GongshuiEmbedRuntime) load();
  else {
    const runtime = document.createElement('script');
    runtime.src = runtimeUrl;
    runtime.onload = load;
    runtime.onerror = () => script.dispatchEvent(new CustomEvent('gongshui:embed:error', { bubbles: true }));
    document.head.appendChild(runtime);
  }
})();
