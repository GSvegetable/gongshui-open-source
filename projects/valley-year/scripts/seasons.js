/* 风物：河柳、电线杆、燕子、路灯、放学回家的孩子。它们按全年进度连续变化。 */
(() => {
  'use strict';
  const V = window.Valley;
  const { clamp, lerp, hash, hex, css, mix } = V;
  const yearAt = S => (S.season + (S.auto ? Math.min(S.dayClock, 0.999) : (S.tod + 0.66) % 1)) / 4;
  const at = (t, p) => {
    let i = 1;
    while (i < t.length - 1 && p > t[i][0]) i++;
    const [a, x] = t[i - 1], [b, y] = t[i];
    return lerp(x, y, clamp((p - a) / (b - a), 0, 1));
  };
  /* 柳树的一年：抽芽、浓绿、转黄、落尽 */
  const LENGTH = [[0, 0.6], [0.25, 1], [0.75, 0.95], [1, 0.6]];
  const LEAF = [[0, 0.05], [0.08, 0.4], [0.2, 0.85], [0.55, 0.85], [0.68, 0.5], [0.76, 0.03], [1, 0.05]];
  const TINT = [[0, '#c9d977'], [0.1, '#a8cf62'], [0.3, '#3f8a4a'], [0.5, '#5d9447'], [0.62, '#d6b042'], [0.72, '#b9822f'], [1, '#c9d977']].map(([p, c]) => [p, hex(c)]);
  const tintAt = p => {
    let i = 1;
    while (i < TINT.length - 1 && p > TINT[i][0]) i++;
    const [a, x] = TINT[i - 1], [b, y] = TINT[i];
    return mix(x, y, clamp((p - a) / (b - a), 0, 1));
  };

  const WILLOWS = [230, 465, 720, 1000, 1290];
  const POLE0 = 90, SPAN = 265, POLES = [0, 1, 2, 3, 4, 5].map(i => POLE0 + i * SPAN);
  const ground = (S, wx) => S.waterY - Math.round(V.ridges.front[clamp(Math.round(wx), 0, V.WW - 1)]) + 2;
  const wireY = (S, wx, off) => {
    const t = ((((wx - POLE0) % SPAN) + SPAN) % SPAN) / SPAN;
    return Math.round(S.waterY - 118 + off + 36 * t * (1 - t));
  };
  const painter = ctx => (x, y, c, w = 1, h = 1) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
  const stroke = (dot, x0, y0, x1, y1, c) => {
    const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))) || 1;
    for (let i = 0; i <= n; i++) dot(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, c);
  };

  function willow(dot, S, wx, p) {
    const x = wx - S.camX;
    if (x < -50 || x > S.W + 50) return;
    const base = ground(S, wx), top = base - 42;
    for (let i = 0; i <= 42; i++) {
      const t = i / 42, w = 6 - Math.floor(t * 3), tx = x + t * t * 8 - w / 2;
      dot(tx, base - i, '#4f3d2c', w, 1);
      dot(tx, base - i, '#71593e');
    }
    const cx = x + 8;
    for (let n = 0; n < 7; n++) {
      const ex = cx - 27 + n * 9, ey = top - 8 - Math.sin(n / 6 * Math.PI) * 12;
      stroke(dot, cx, top, (cx + ex) / 2, ey - 3, '#4f3d2c');
      stroke(dot, (cx + ex) / 2, ey - 3, ex, ey, '#4f3d2c');
      if (S.season === 3) dot(ex - 2, ey - 1, '#f4f8ff', 4, 1);
    }
    const col = tintAt(p), shades = [css(col), css(mix(col, [20, 40, 30], 0.28)), css(mix(col, [255, 255, 220], 0.25))];
    const len = at(LENGTH, p), leaf = at(LEAF, p);
    for (let n = 0; n < 40; n++) {
      const u = hash(n, wx, 5);
      const x0 = cx + (u - 0.5) * 58, y0 = top - 20 + Math.abs(u - 0.5) * 22 + hash(n, wx, 9) * 10;
      const L = Math.min((18 + hash(n, wx, 7) * 32) * len, base - y0 + 6);
      for (let j = 0; j < L; j++) {
        const q = j / L;
        const sx = x0 + q * q * (Math.sin(S.time * 1.2 - j * 0.09 + n) * (1.5 + S.wind * 6) + S.wind * 7);
        dot(sx, y0 + j, '#8a7a4c');
        if (hash(n, j, wx) < leaf) dot(sx + (j & 1 ? 1 : -1), y0 + j, shades[n % 3], 1, 2);
      }
    }
  }

  function poles(dot, S, p) {
    const winter = S.season === 3;
    for (const wx of POLES) {
      const x = Math.round(wx - S.camX);
      if (x < -20 || x > S.W + 20) continue;
      const top = S.waterY - 122, base = ground(S, wx);
      dot(x - 1, top, '#4a4038', 3, base - top);
      dot(x - 1, top, '#75665a', 1, base - top);
      for (const y of [top + 4, top + 12]) {
        dot(x - 9, y, '#3a322c', 19, 2);
        dot(x - 8, y - 2, '#cfdcdc', 2, 2);
        dot(x + 7, y - 2, '#cfdcdc', 2, 2);
        if (winter) dot(x - 9, y - 1, '#f4f8ff', 19, 1);
      }
      dot(x + 2, top + 44, '#3a322c', 8, 1);
      dot(x + 7, top + 45, '#3a322c', 5, 2);
    }
    for (let x = 0; x < S.W; x++) {
      const wx = Math.round(x + S.camX);
      for (const [k, off] of [[0, 0], [1, 8]]) {
        const y = wireY(S, wx, off);
        dot(x, y, '#2b2a32');
        if (winter && hash(wx, k, 3) > 0.4) dot(x, y - 1, '#f4f8ff');
      }
    }
    /* 燕子：春天陆续回来，秋天排满电线，然后某一刻一起飞走 */
    const count = Math.round(at([[0, 0], [0.05, 1], [0.16, 6], [0.45, 8], [0.56, 15], [0.68, 15], [0.681, 0], [1, 0]], p));
    const gone = clamp((p - 0.655) / 0.025, 0, 1);
    for (let i = 0; i < count; i++) {
      const wx = 540 + i * 13 + Math.floor(hash(i, 2, 41) * 6);
      const x = wx - S.camX - gone * gone * (240 + i * 6);
      const y = wireY(S, wx, 0) - 4 - gone * (50 + hash(i, 5, 43) * 70);
      dot(x, y, '#1f2538', 3, 3);
      dot(x - 1, y - 1, '#1f2538', 2, 2);
      dot(x, y + 1, '#f2ecdf', 2, 1);
      dot(x - 1, y, '#b5432f');
      if (gone > 0) dot(x, y + (Math.sin(S.time * 16 + i) > 0 ? -2 : 3), '#1f2538', 4, 1);
      else { dot(x + 3, y + 3, '#1f2538'); dot(x + 2, y + 4, '#1f2538'); }
    }
    if (winter) for (const wx of [604, 613, 668]) {
      const x = wx - S.camX, y = wireY(S, wx, 0) - 4;
      dot(x, y, '#8a6a4c', 5, 4); dot(x - 1, y - 1, '#6a4a34', 3, 3); dot(x + 1, y + 2, '#d9c8ae', 3, 2);
    }
  }

  /* 放学回家：黄昏时沿河岸走过，下雨撑红伞 */
  function child(dot, S) {
    if (S.tod < 0.66 || S.tod > 0.86) return;
    const x = -12 + (S.tod - 0.66) / 0.2 * (S.W + 24);
    const y = ground(S, x + S.camX) - 1, step = Math.floor(S.time * 4) % 2;
    dot(x + step, y - 3, '#2f3444', 1, 3); dot(x + 3 - step, y - 3, '#2f3444', 1, 3);
    dot(x, y - 8, '#3f6f9a', 4, 5); dot(x - 2, y - 8, '#c8402a', 2, 4);
    dot(x, y - 11, '#e8bc96', 4, 3); dot(x, y - 12, '#f4c430', 4, 2); dot(x + 3, y - 11, '#f4c430', 2, 1);
    if (S.w.rain > 0.3) {
      dot(x + 3, y - 16, '#5a3f2e', 1, 9);
      dot(x - 1, y - 18, '#d8483a', 9, 1); dot(x - 3, y - 17, '#d8483a', 13, 2);
    }
  }

  /* 路灯随天色一盏一盏亮起 */
  const lamps = S => POLES.map((wx, i) => ({
    x: wx - S.camX + 9, y: S.waterY - 74,
    on: V.skyState.night > 0.22 + (i % 4) * 0.09,
  })).filter(l => l.on && l.x > -30 && l.x < S.W + 30);

  const life = V.life;
  const base = { terrain: life.drawTerrain, glow: life.drawEmissive, lights: life.lights, front: life.drawFront, update: life.update };
  life.drawTerrain = function (S, ctx) {
    base.terrain.call(this, S, ctx);
    const dot = painter(ctx), p = yearAt(S);
    poles(dot, S, p);
    for (const wx of WILLOWS) willow(dot, S, wx, p);
    child(dot, S);
  };
  life.lights = function (S) {
    const out = base.lights.call(this, S);
    for (const l of lamps(S)) out.push({ x: l.x, y: l.y, r: 30, c: [255, 196, 112], a: 0.85 });
    return out;
  };
  life.drawEmissive = function (S, ctx) {
    base.glow.call(this, S, ctx);
    const dot = painter(ctx);
    for (const l of lamps(S)) {
      dot(l.x - 2, l.y - 1, '#ffe2a0', 4, 2);
      if (S.season === 1) for (let i = 0; i < 4; i++) dot(l.x + Math.sin(S.time * (3 + i) + i) * 6, l.y + 2 + Math.cos(S.time * (4 + i)) * 4, '#fff6d8');
    }
  };
  life.drawFront = function (S, ctx) {
    base.front.call(this, S, ctx);
    const p = yearAt(S);
    if (p < 0.55 || p > 0.8) return;
    const dot = painter(ctx), col = css(tintAt(p), 0.9);
    for (const wx of WILLOWS) for (let i = 0; i < 12; i++) {
      dot(wx - S.camX - 30 + (hash(i, wx, 7) * 70 + S.time * (2 + i % 3)) % 80, S.waterY + 5 + hash(i, wx, 8) * 28, col, 2, 1);
    }
  };
  /* 1× 时放慢时间；自动换季时用二十多秒慢慢过渡 */
  life.update = function (S, dt) {
    base.update.call(this, S, dt);
    if (S.speed === 1 && Math.abs(S.tod - 0.74) > 0.01) {
      const back = dt * 0.45 / 100;
      S.tod = (S.tod - back + 1) % 1;
      if (S.auto) S.dayClock = Math.max(0, S.dayClock - back);
    }
    if (S.auto && S.dayClock < 0.2 && V.world.fade < 1) V.world.fade = Math.max(0, V.world.fade - dt / 1.6 + dt / 24);
  };
})();
