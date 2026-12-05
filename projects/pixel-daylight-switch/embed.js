/* Pixel Daylight Switch — isolated iframe embed entry.
 * The renderer remains in preview.html/app.js; this loader only mounts its frame.
 */
(() => {
  'use strict';
  const script = document.currentScript;
  if (!script) return;
  const runtimeUrl = new URL('../_embed/runtime.js', script.src).href;
  const load = () => {
    const forwarded = ['speed', 'refraction', 'bezel', 'start-night', 'friction', 'bounce', 'dispersion', 'shine', 'time-speed', 'weather', 'scene'];
    const query = {};
    forwarded.forEach(name => {
      if (script.hasAttribute('data-' + name)) query[name] = script.getAttribute('data-' + name);
    });
    const api = window.GongshuiEmbedRuntime.mount({
      script, kind: 'pixel-daylight-switch', src: './preview.html',
      title: script.getAttribute('data-label') || 'Pixel Daylight Switch',
      ratio: '1.6439', minHeight: '160px', allow: 'fullscreen', query
    });
    const validScenes = new Set(['countryside', 'japanese-street', 'apartment', 'seaside', 'mountain-cabin']);
    let selectedScene = validScenes.has(script.getAttribute('data-scene')) ? script.getAttribute('data-scene') : 'seaside';
    const applyScene = () => api.postMessage({ type: 'pds-set-scene', scene: selectedScene });
    api.setScene = scene => {
      if (!validScenes.has(scene)) return false;
      selectedScene = scene;
      api.ready.then(ok => { if (ok) applyScene(); });
      return true;
    };
    api.getScene = () => selectedScene;
    api.ready.then(ok => { if (ok) applyScene(); });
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
