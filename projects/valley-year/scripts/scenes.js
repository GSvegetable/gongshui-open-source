/* 小景：灰斑鸠（含合成叫声）、大雁、纸鸢、钓鱼人、白鹭、荷花、雪人。 */
(() => {
  'use strict';
  const V = window.Valley;
  const { clamp, hash, hex, css, mul } = V;

  /* ---------- 灰斑鸠叫声：三音节“咕——咕咕”，中间一声重而长 ---------- */
  let ac = null, out = null;
  const toggle = V.audio.toggle;
  V.audio.toggle = function (...args) {
    const on = toggle.apply(this, args);
    try {
      if (on && !ac) {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        out = ac.createBiquadFilter();
        out.type = 'lowpass';
        out.frequency.value = 1100;
        out.connect(ac.destination);
      }
      if (ac) on ? ac.resume() : ac.suspend();
    } catch (_) { ac = null; }
    return on;
  };

  function coo(t, dur, f0, f1, f2, peak) {
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.06);
    g.gain.linearRampToValueAtTime(peak * 0.75, t + dur * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(out);
    for (const [type, mult, level] of [['sine', 1, 1], ['triangle', 2, 0.14]]) {
      const o = ac.createOscillator(), v = ac.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f0 * mult, t);
      o.frequency.linearRampToValueAtTime(f1 * mult, t + dur * 0.35);
      o.frequency.linearRampToValueAtTime(f2 * mult, t + dur);
      v.gain.value = level;
      o.connect(v); v.connect(g);
      o.start(t); o.stop(t + dur + 0.02);
    }
  }
  function song() {
    if (!ac || !V.audio.enabled) return;
    for (let i = 0; i < 3; i++) {
      const t = ac.currentTime + 0.05 + i * 1.6;
      coo(t, 0.22, 450, 500, 480, 0.11);
      coo(t + 0.3, 0.55, 500, 560, 505, 0.19);
      coo(t + 0.98, 0.24, 480, 470, 440, 0.1);
    }
  }

  /* ---------- 灰斑鸠画面 ---------- */
  const PAL = { h: '#d6cbbf', b: '#bcae9f', w: '#8f8278', t: '#6f655f', e: '#b02e2a', k: '#241f22', n: '#4a4247', f: '#cc6f6f' };
  const POSE = {
    sit: ['..hh', '.heh', 'nhhk', '..hkbb', '..bbwwww', '...bbwwwtt', '....f.f.tt'],
    call: ['', '..hh', '.hehk', 'nhhhkbb', '.hbbbwww', '...bbwwwtt', '....f.f'],
    sleep: ['', '', '..hhk', '.hhhkbb', '..bbbwww', '...bbwwwtt', '....f.f'],
  };
  const doves = [1, 2, 4].map((n, i) => ({ house: V.features.houses[n], flip: i === 1, until: 0, x: -99, y: -99 }));
  let clock = 0, wait = 6;

  function call(dove) {
    dove.until = clock + 4.8;
    song();
  }

  let tapped = null;
  const cv = document.getElementById('valley');
  window.addEventListener('pointerdown', ev => {
    if (ev.target !== cv) return;
    const r = cv.getBoundingClientRect(), S = V.state;
    const x = (ev.clientX - r.left) / r.width * S.W, y = (ev.clientY - r.top) / r.height * S.H;
    tapped = doves.find(d => Math.abs(x - d.x - 5) < 10 && Math.abs(y - d.y - 3) < 10) || null;
    if (tapped) ev.stopPropagation();
  }, true);
  window.addEventListener('pointerup', () => {
    if (!tapped) return;
    if (!V.audio.enabled) V.audio.toggle();
    call(tapped);
    tapped = null;
  }, true);

  const update = V.life.update;
  V.life.update = function (S, dt) {
    update.call(this, S, dt);
    clock += dt;
    wait -= dt;
    if (wait > 0 || V.skyState.day < 0.3 || S.w.storm > 0.3) return;
    wait = 16 + Math.random() * 18;
    const seen = doves.filter(d => d.x > 0 && d.x < S.W - 10);
    if (seen.length) call(seen[Math.floor(Math.random() * seen.length)]);
  };

  /* ---------- 绘制 ---------- */
  function drawScenes(S, ctx) {
    const amb = V.skyState.ambient.map(v => Math.max(0.35, v / 255));
    const tint = c => css(mul(hex(c), amb));
    const dot = (x, y, c, w = 1, h = 1) => { ctx.fillStyle = tint(c); ctx.fillRect(Math.round(x), Math.round(y), w, h); };
    const line = (x0, y0, x1, y1, c) => {
      const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)));
      for (let i = 0; i <= n; i++) dot(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, c);
    };
    const sx = wx => Math.round(wx - S.camX);
    const bank = wx => S.waterY - Math.round(V.ridges.front[wx]) + 1;
    const day = V.skyState.day > 0.35, season = S.season, W = S.W, Y = S.waterY;

    /* 大雁：春归秋去 */
    if ((season === 0 || season === 2) && day && S.w.storm < 0.4) {
      const p = (S.time * 13) % (W + 260), dir = season === 0 ? 1 : -1;
      const gx = dir > 0 ? p - 80 : W + 80 - p;
      for (let i = -3; i <= 3; i++) {
        const x = gx - dir * Math.abs(i) * 9, y = 46 + i * 5, up = Math.sin(S.time * 6 + i) > 0 ? -1 : 1;
        dot(x, y, '#2f3444', 2, 1); dot(x - 2, y + up, '#2f3444', 2, 1); dot(x + 2, y + up, '#2f3444', 2, 1);
      }
    }

    /* 春天放纸鸢 */
    if (season === 0 && day && S.w.rain < 0.3) {
      const ax = sx(500), ay = bank(500);
      dot(ax, ay - 6, '#b5523c', 3, 4); dot(ax, ay - 9, '#e0b48c', 3, 3); dot(ax, ay - 2, '#2f3444', 1, 2); dot(ax + 2, ay - 2, '#2f3444', 1, 2);
      const kx = ax + 46 + Math.sin(S.time * 0.7) * 8, ky = ay - 92 + Math.cos(S.time * 0.9) * 6;
      line(ax + 3, ay - 5, kx, ky + 6, '#d8d2c4');
      for (let r = -5; r <= 5; r++) dot(kx - (5 - Math.abs(r)), ky + r, r < 0 ? '#e2574c' : '#f4bd3c', 2 * (5 - Math.abs(r)) + 1, 1);
      for (let i = 1; i < 12; i++) dot(kx + Math.sin(S.time * 3 - i * 0.6) * 2 - i, ky + 5 + i * 2, i % 3 ? '#f2ecdf' : '#e2574c');
    }

    /* 钓鱼人 */
    if (S.w.storm < 0.5) {
      const x = sx(575), y = bank(575);
      dot(x, y - 6, '#3f5f7a', 4, 5); dot(x + 1, y - 9, '#e0b48c', 3, 3); dot(x - 1, y - 10, '#c9a13a', 7, 1); dot(x + 1, y - 11, '#c9a13a', 3, 1); dot(x + 3, y - 2, '#2f3444', 4, 2);
      const bob = Math.round(Math.sin(S.time * 1.7));
      line(x + 3, y - 5, x + 17, y - 15, '#6e5039');
      line(x + 17, y - 15, x + 23, Y + 7 + bob, '#cfd6de');
      dot(x + 22, Y + 7 + bob, '#e2574c', 2, 2);
    }

    /* 白鹭：偶尔低头啄水 */
    if (season !== 3) {
      const x = sx(625), y = Y + 6, peck = (S.time % 9) > 7.6;
      dot(x + 2, y - 4, '#2f3444', 1, 5); dot(x + 4, y - 4, '#2f3444', 1, 5);
      dot(x + 1, y - 8, '#f7f9fc', 6, 3); dot(x + 6, y - 7, '#dfe5ee', 3, 1);
      if (peck) { line(x + 1, y - 7, x - 3, y - 2, '#f7f9fc'); dot(x - 4, y - 1, '#e8a23a', 1, 2); }
      else { line(x + 1, y - 8, x, y - 13, '#f7f9fc'); dot(x - 1, y - 14, '#f7f9fc', 2, 2); dot(x - 4, y - 13, '#e8a23a', 3, 1); }
    }

    /* 夏天荷花 */
    if (season === 1) {
      for (let i = 0; i < 22; i++) {
        const x = sx((i < 11 ? 450 : 780) + Math.floor(hash(i, 2, 91) * 90));
        const y = Y + 5 + Math.floor(hash(i, 4, 93) * 18);
        dot(x, y, '#2f7a4a', 7, 1); dot(x + 1, y - 1, '#52a558', 5, 1);
        if (i % 4 === 0) { dot(x + 2, y - 4, '#f4a6c0', 3, 2); dot(x + 3, y - 5, '#fde6ef'); dot(x + 3, y - 2, '#2f7a4a'); }
      }
    }

    /* 冬天雪人 */
    if (season === 3) {
      const x = sx(540), y = bank(540);
      dot(x, y - 5, '#f4f8ff', 7, 5); dot(x + 1, y - 9, '#f4f8ff', 5, 4); dot(x + 1, y - 6, '#c8402a', 5, 1);
      dot(x + 2, y - 8, '#241f22'); dot(x + 4, y - 8, '#241f22'); dot(x + 3, y - 7, '#e8842a', 2, 1); dot(x + 1, y - 11, '#3a3338', 5, 2);
    }

    /* 灰斑鸠 */
    const nearTop = Y - V.LAYERS[2].maxH;
    for (const d of doves) {
      const h = d.house;
      d.x = Math.round(h.px + h.w / 2 - S.camX * 0.55) - 5;
      d.y = nearTop + h.py - 4;
      if (d.x < -12 || d.x > W + 2) continue;
      const calling = clock < d.until;
      const pose = calling && (clock * 1.9) % 1 < 0.6 ? POSE.call : (V.skyState.night > 0.6 && !calling ? POSE.sleep : POSE.sit);
      pose.forEach((row, j) => {
        for (let i = 0; i < row.length; i++) if (row[i] !== '.') dot(d.x + (d.flip ? 9 - i : i), d.y + j, PAL[row[i]]);
      });
      if (calling) {
        const rise = (clock * 9) % 10;
        const nx = d.x + (d.flip ? 11 : -3), ny = d.y - 2 - rise;
        dot(nx, ny, '#fff3d0', 2, 2); dot(nx + 1, ny - 3, '#fff3d0', 1, 3);
      }
    }
  }

  const front = V.life.drawFront;
  V.life.drawFront = function (S, ctx) {
    front.call(this, S, ctx);
    drawScenes(S, ctx);
  };
})();
