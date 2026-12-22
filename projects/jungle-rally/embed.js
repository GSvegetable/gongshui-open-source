/* Jungle Rally · 雨林拉力 — isolated, one-script embed entry using the shared runtime. */
(() => {
  'use strict';
  const script = document.currentScript;
  if (!script) return;
  const runtimeUrl = new URL('../_embed/runtime.js', script.src).href;
  const load = () => window.GongshuiEmbedRuntime.mount({
    script, kind: 'jungle-rally', src: './index.html', title: 'Jungle Rally · 雨林拉力',
    ratio: '16 / 10', minHeight: '240px'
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
