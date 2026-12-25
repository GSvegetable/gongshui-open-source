/* Gongshui pause shim — shared by every work hosted in the gallery.
 *
 * The host pauses a card when it is off-screen by posting
 *   { type: 'gongshui:embed:pause' }  /  { type: 'gongshui:embed:resume' }
 * to the work's iframe. The host's visibility:hidden only hides pixels; the
 * work's requestAnimationFrame loop would keep running forever. This shim
 * queues the loop's next frame while paused and replays it on resume.
 *
 * Since 2026-12-25 the shim also owns the work's audio. Every AudioContext
 * and every media element the work creates is tracked here, so:
 *   pause   -> rAF frozen  + audio contexts suspended / media paused
 *   resume  -> rAF replayed + exactly what pause suspended comes back
 *   silence -> rAF keeps running, but ALL audio stops for good. The host
 *              sends this the moment a work is closed (or the tab is hidden):
 *              nothing may keep playing in the background, and a later
 *              resume does not bring the sound back — only a fresh user
 *              gesture inside the work (ctx.resume() / el.play()) can.
 *
 * Load it FIRST in <head> so every loop and every AudioContext goes through
 * the shim.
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

  /* ---------- audio registry ---------- */
  const contexts = new Set();        // every AudioContext the work has created
  const media = new Set();           // every <audio>/<video> the work has played
  const pausedContexts = new Set();  // suspended by "pause" — resumed by "resume"
  const pausedMedia = new Set();     // paused by "pause" — played again by "resume"

  const NativeAC = window.AudioContext || window.webkitAudioContext;
  if (NativeAC) {
    const TrackedAC = function (options) {
      const ctx = new NativeAC(options);
      contexts.add(ctx);
      return ctx;
    };
    TrackedAC.prototype = NativeAC.prototype;
    try {
      window.AudioContext = TrackedAC;
      if (window.webkitAudioContext) window.webkitAudioContext = TrackedAC;
    } catch (_) {}
  }

  const trackMedia = element => {
    if (element && typeof element.pause === 'function' && typeof element.play === 'function') media.add(element);
    return element;
  };
  try {
    document.querySelectorAll('audio,video').forEach(trackMedia);
  } catch (_) {}
  const nativeMediaPlay = window.HTMLMediaElement && window.HTMLMediaElement.prototype.play;
  if (nativeMediaPlay) {
    window.HTMLMediaElement.prototype.play = function () {
      trackMedia(this);
      // The work itself asked to play: this element is no longer held by the host.
      pausedMedia.delete(this);
      return nativeMediaPlay.apply(this, arguments);
    };
  }

  const suspendContexts = record => {
    contexts.forEach(ctx => {
      if (ctx.state !== 'running') return;
      try {
        const task = ctx.suspend();
        if (task && task.catch) task.catch(() => {});
      } catch (_) {}
      record.add(ctx);
    });
  };
  const resumeContexts = record => {
    record.forEach(ctx => {
      if (ctx.state !== 'suspended') return;
      // A context the visitor muted or the work stopped by itself stays stopped:
      // only contexts this host suspended are woken up here.
      try {
        const task = ctx.resume();
        if (task && task.catch) task.catch(() => {});
      } catch (_) {}
    });
    record.clear();
  };
  const pauseMedia = record => {
    media.forEach(el => {
      if (el.paused || el.ended) return;
      try { el.pause(); record.add(el); } catch (_) {}
    });
  };
  const resumeMedia = record => {
    record.forEach(el => {
      try {
        const task = el.play();
        if (task && task.catch) task.catch(() => {});
      } catch (_) {}
    });
    record.clear();
  };

  const freezeAudio = () => { suspendContexts(pausedContexts); pauseMedia(pausedMedia); };
  const thawAudio = () => { resumeContexts(pausedContexts); resumeMedia(pausedMedia); };
  const silenceAudio = () => {
    // Everything stops and nothing is remembered for a later resume.
    pausedContexts.clear();
    pausedMedia.clear();
    contexts.forEach(ctx => {
      if (ctx.state !== 'running') return;
      try {
        const task = ctx.suspend();
        if (task && task.catch) task.catch(() => {});
      } catch (_) {}
    });
    media.forEach(el => {
      if (el.paused) return;
      try { el.pause(); } catch (_) {}
    });
    try {
      if (window.speechSynthesis && window.speechSynthesis.speaking) window.speechSynthesis.cancel();
    } catch (_) {}
  };

  window.addEventListener('message', event => {
    const data = event.data;
    if (!data || typeof data !== 'object') return;
    if (data.type === 'gongshui:embed:pause') {
      paused = true;
      freezeAudio();
    } else if (data.type === 'gongshui:embed:resume' && paused) {
      paused = false;
      const pending = [...queued.keys()];
      queued.clear();
      // Replaying through nativeRaf keeps one frame per loop even when a work
      // re-requested a frame while it was paused (visibilitychange handlers do).
      new Set(pending).forEach(callback => nativeRaf(now => {
        try { callback(now); } catch (error) { console.error(error); }
      }));
      thawAudio();
    } else if (data.type === 'gongshui:embed:silence') {
      // Close / hide: audio stops immediately and stays stopped.
      silenceAudio();
    }
  });

  /* A hidden tab must never keep a work sounding either. */
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) silenceAudio();
  });

  window.__gongshuiPauseState = () => ({ paused, pending: queued.size });
  window.__gongshuiAudioState = () => ({
    contexts: [...contexts].map(ctx => ctx.state),
    media: [...media].map(el => (el.paused ? 'paused' : 'playing'))
  });
  window.__gongshuiSilenceAll = silenceAudio;
})();
