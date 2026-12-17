/* Gongshui pause shim — shared by every work hosted in the gallery.
 *
 * The host pauses a card when it is off-screen by posting
 *   { type: 'gongshui:embed:pause' }  /  { type: 'gongshui:embed:resume' }
 * to the work's iframe. The host's visibility:hidden only hides pixels; the
 * work's requestAnimationFrame loop would keep running forever. This shim
 * queues the loop's next frame while paused and replays it on resume.
 *
 * Load it FIRST in <head> so every loop goes through the shim.
 */
(() => {
  'use strict';
  if (window.__gongshuiPauseShim) return;
  window.__gongshuiPauseShim = true;

  const nativeRaf = window.requestAnimationFrame.bind(window);
  const nativeCancel = window.cancelAnimationFrame.bind(window);
  const queued = new Map();
  let paused = false;

  window.requestAnimationFrame = callback => {
    if (typeof callback !== 'function' || !paused) return nativeRaf(callback);
    const token = -1 - queued.size;
    queued.set(callback, token);
    return token;
  };
  window.cancelAnimationFrame = id => {
    if (typeof id === 'number' && id < 0) {
      for (const [callback, token] of queued) {
        if (token === id) { queued.delete(callback); break; }
      }
      return;
    }
    return nativeCancel(id);
  };

  window.addEventListener('message', event => {
    const data = event.data;
    if (!data || typeof data !== 'object') return;
    if (data.type === 'gongshui:embed:pause') {
      paused = true;
    } else if (data.type === 'gongshui:embed:resume' && paused) {
      paused = false;
      const pending = [...queued.keys()];
      queued.clear();
      // Replaying through nativeRaf keeps one frame per loop even when a work
      // re-requested a frame while it was paused (visibilitychange handlers do).
      new Set(pending).forEach(callback => nativeRaf(now => {
        try { callback(now); } catch (error) { console.error(error); }
      }));
    }
  });

  window.__gongshuiPauseState = () => ({ paused, pending: queued.size });
})();
