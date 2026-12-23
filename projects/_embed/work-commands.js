/* Gongshui work command bridge — lets the host drive a work's own buttons.
 *
 * A work keeps its buttons in the artwork for the standalone page. When the
 * work is shown inside the gallery, the site can move those buttons into the
 * detail panel next to the artwork instead of covering the picture with them.
 *
 * Handshake (work -> host -> work):
 *   work  : { type: 'gongshui:work:hello' }
 *   host  : { type: 'gongshui:work:host', host: 'panel-controls' }
 * The reply hides the work's own controls; from then on the host sends
 *   { type: 'gongshui:work:command', id: '<control>', value: '<argument>' }
 * and the work answers with a 'gongshui:work:command' DOM event.
 *
 * Load it in <head>, after the pause shim.
 */
(() => {
  'use strict';
  if (window.__gongshuiWorkBridge) return;
  window.__gongshuiWorkBridge = true;

  let announced = 0;
  const sayHello = () => {
    if (announced >= 4 || window.parent === window) return;
    announced += 1;
    try {
      window.parent.postMessage({ type: 'gongshui:work:hello' }, '*');
    } catch (_) {}
  };

  window.addEventListener('message', event => {
    const data = event.data;
    if (!data || typeof data !== 'object') return;
    if (event.source !== window.parent) return;

    if (data.type === 'gongshui:work:host') {
      if (data.host === 'panel-controls') {
        document.documentElement.classList.add('gongshui-panel-controls');
      }
      return;
    }

    if (data.type !== 'gongshui:work:command') return;
    window.dispatchEvent(new CustomEvent('gongshui:work:command', { detail: data }));
  });

  if (document.readyState === 'complete') sayHello();
  else window.addEventListener('load', sayHello);
  setTimeout(sayHello, 120);
})();
