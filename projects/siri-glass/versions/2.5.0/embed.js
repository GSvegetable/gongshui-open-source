/* Siri Glass 2.5.0 · Dynamic Island — isolated, one-script embed entry. */
(() => {
  'use strict';
  const script = document.currentScript;
  if (!script) return;
  const runtimeUrl = new URL('../../../_embed/runtime.js', script.src).href;
  const load = () => window.GongshuiEmbedRuntime.mount({
    script,
    kind: 'siri-glass',
    src: './index.html',
    title: 'Siri Glass 2.5.0 · Dynamic Island',
    ratio: '16 / 9',
    minHeight: '220px'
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
