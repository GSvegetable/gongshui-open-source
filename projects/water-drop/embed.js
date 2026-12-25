/* Water Drop — isolated, one-script embed entry using the shared runtime. */
(() => {
  'use strict';
  const script = document.currentScript;
  if (!script) return;
  const runtimeUrl = new URL('../_embed/runtime.js', script.src).href;
  const load = () => window.GongshuiEmbedRuntime.mount({
    script, kind: 'water-drop', src: './index.html', title: '一滴水 · Water Drop',
    ratio: '16 / 9', minHeight: '240px'
  });
  if (window.GongshuiEmbedRuntime) load();
  else {
    const runtime = document.createElement('script');
    runtime.src = runtimeUrl;
    runtime.onerror = () => script.dispatchEvent(new CustomEvent('gongshui:embed:error', { bubbles: true }));
    document.head.appendChild(runtime);
  }
})();
