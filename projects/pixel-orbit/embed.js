/* Pixel Orbit — isolated iframe embed entry using the shared runtime. */
(() => {
  'use strict';
  const script = document.currentScript;
  if (!script) return;
  const runtimeUrl = new URL('./_embed/runtime.js', script.src).href;
  const load = () => {
    const scenes = new Set(['countryside', 'planet', 'world']);
    const compositions = new Set(['art', 'full']);
    const read = (name, fallback) => script.getAttribute(name) || fallback;
    let scene = read('data-scene', 'planet');
    let composition = read('data-composition', 'full');
    if (!scenes.has(scene)) scene = 'planet';
    if (!compositions.has(composition)) composition = 'full';

    const base = read('data-base', new URL('./', script.src).href);
    const showcase = new URL('showcase.html', base.endsWith('/') ? base : base + '/');
    showcase.searchParams.set('v', '1.2.4');
    showcase.searchParams.set('scene', scene);
    showcase.searchParams.set('composition', composition);

    const api = window.GongshuiEmbedRuntime.mount({
      script, kind: 'pixel-orbit', src: showcase.href,
      title: script.getAttribute('data-label') || 'Pixel Orbit',
      ratio: '1 / 1', minHeight: '180px'
    });
    const navigate = () => {
      const next = new URL(showcase.href);
      next.searchParams.set('scene', scene);
      next.searchParams.set('composition', composition);
      api.iframe.src = next.href;
    };
    api.setScene = next => {
      if (!scenes.has(next)) return false;
      if (scene !== next) { scene = next; navigate(); }
      return true;
    };
    api.getScene = () => scene;
    api.setComposition = next => {
      if (!compositions.has(next)) return false;
      composition = next;
      api.postMessage({ type: 'pixel-orbit-composition', composition });
      return true;
    };
    api.getComposition = () => composition;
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
