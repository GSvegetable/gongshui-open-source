/* 细节层：雪山明暗面、团簇树冠、屋瓦木梁、中景森林、水面灯影。去掉本文件的引用即回到原版。 */
(() => {
  'use strict';
  const V = window.Valley;
  const { clamp, hash, noise2, hex, css, mix, canvas } = V;
  const WW = V.WW;
  const WHITE = hex('#f4f8ff');

  /* ---------- 雪山：山脊加碎石起伏，按山峰分受光面与背光面 ---------- */
  const far = V.ridges.far;
  const farMax = V.LAYERS.find(l => l.id === 'far').maxH - 2;
  for (let x = 0; x < WW; x++) {
    far[x] = Math.min(farMax, far[x] + (noise2(x / 7, 1, 31) - 0.5) * 7 + (noise2(x / 23, 2, 33) - 0.5) * 11);
  }
  const peaks = [];
  for (let x = 0; x < WW; x++) {
    let top = true;
    for (let k = Math.max(0, x - 30); k <= Math.min(WW - 1, x + 30) && top; k++) if (far[k] > far[x]) top = false;
    if (top) peaks.push({ x, h: far[x] });
  }

  function paintFar(cv, si) {
    const s = V.SEASONS[si], c = cv.getContext('2d'), H = cv.height;
    const img = c.createImageData(WW, H), d = img.data;
    const shadowSnow = mix(WHITE, s.farRgb[0], 0.5);
    for (let x = 0; x < WW; x++) {
      const near = peaks.filter(p => Math.abs(p.x - x) < 240);
      const top = far[x];
      for (let y = Math.max(0, Math.floor(H - 1 - top)); y < H; y++) {
        const wy = H - 1 - y;
        let pk = null, best = -1e9;
        for (const p of near) {
          const v = p.h - Math.abs(x - p.x) * 0.75;
          if (v > best) { best = v; pk = p; }
        }
        const spine = pk ? pk.x + (pk.h - wy) * 0.22 + (noise2(wy / 9, pk.x, 41) - 0.5) * 18 : x;
        const sunny = x < spine;
        const rib = noise2((x + (sunny ? wy : -wy) * 0.8) / 5, wy / 26, 43);
        const face = sunny ? rib > 0.32 : rib > 0.74;
        const line = s.snowLine - 16 + (noise2(x / 11, wy / 30, 45) - 0.5) * 16 - (rib - 0.5) * 46;
        let col = wy > line ? (face ? WHITE : shadowSnow) : (face ? s.farRgb[1] : s.farRgb[0]);
        if (top - wy < 1.2 && sunny) col = mix(col, WHITE, 0.4);
        if (wy < 70) col = mix(col, s.farRgb[1], clamp((70 - wy) / 55, 0, 1) * 0.8);
        const i = (y * WW + x) * 4;
        d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255;
      }
    }
    c.putImageData(img, 0, 0);
  }

  /* ---------- 中景：一排排小杉树 ---------- */
  function paintForest(cv, si) {
    const s = V.SEASONS[si], c = cv.getContext('2d'), H = cv.height;
    const dark = css(mix(s.midRgb[0], [14, 28, 36], 0.34));
    const light = css(mix(s.midRgb[1], s.leafRgb[2], 0.22));
    for (let row = 0; row < 4; row++) {
      for (let x = 2 + row * 2; x < WW - 2; x += 3 + Math.floor(hash(x, row, 81) * 5)) {
        const base = V.ridges.mid[x] - 1 - row * 12 - hash(x, row, 83) * 6;
        if (base < 8) continue;
        const th = 4 + Math.floor(hash(x, row, 85) * 6);
        const y0 = Math.round(H - 1 - base) - th;
        for (let k = 0; k < th; k++) {
          const half = Math.floor((k + 1) / 3);
          c.fillStyle = dark;
          c.fillRect(x - half, y0 + k, half * 2 + 1, 1);
          c.fillStyle = si === 3 && k < 2 ? css(WHITE) : light;
          c.fillRect(x - half, y0 + k, Math.max(1, half), 1);
        }
      }
    }
  }

  const done = new WeakSet();
  function enhance() {
    for (const [id, paint] of [['far', paintFar], ['mid', paintForest]]) {
      V.layerCache[id].forEach((cv, si) => {
        if (cv && !done.has(cv)) { paint(cv, si); done.add(cv); }
      });
    }
  }
  for (const name of ['ensure', 'tick']) {
    const orig = V.world[name];
    V.world[name] = function (...args) { orig.apply(this, args); enhance(); };
  }

  /* ---------- 树：阔叶树由多团树冠叠成，杉树分层带锯齿 ---------- */
  const CLUMPS = [[0, -0.28, 0.29], [-0.25, -0.06, 0.26], [0.26, -0.09, 0.25], [0.07, -0.1, 0.27], [-0.07, 0.08, 0.28]];
  const original = V.makeTree;
  V.makeTree = (rnd, si, size, kind) => {
    const s = V.SEASONS[si], winter = s.id === 'winter';
    if (kind !== 'conifer' && winter) return original(rnd, si, size, kind);
    const conifer = kind === 'conifer';
    const w = Math.round(size * (conifer ? 0.68 : 1.05)) + 5, h = size + 5;
    const [cv, c] = canvas(w, h);
    const dot = (x, y, col) => { c.fillStyle = css(col); c.fillRect(x, y, 1, 1); };
    const mid = Math.floor(w / 2), trunkH = conifer ? 3 : Math.max(3, Math.round(size * 0.34));
    c.fillStyle = css(s.barkRgb);
    c.fillRect(mid - (size > 14 ? 1 : 0), h - trunkH, size > 14 ? 2 : 1, trunkH);
    if (conifer) {
      for (let y = 1; y < h - 2; y++) {
        const k = y / (h - 3), saw = ((y % 4) + 1) / 4;
        const half = Math.round((w / 2 - 1) * (0.12 + 0.88 * k) * (0.45 + 0.55 * saw));
        for (let dx = -half; dx <= half; dx++) {
          let lv = dx < 0 ? 2 : 1;
          if (y % 4 === 0) lv = 0;
          else if (dx <= -half + 1) lv = 3;
          const snow = winter && y % 4 < 3 && y % 4 > 0 && hash(dx + 40, y, 3) > 0.45;
          dot(mid + dx, y, snow ? (dx < 0 ? s.accent2Rgb : s.accentRgb) : s.leafRgb[lv]);
        }
      }
    } else {
      const cy = h - 1 - trunkH - size * 0.28;
      CLUMPS.forEach(([ox, oy, or], n) => {
        const x0 = mid + ox * size, y0 = cy + oy * size, r = or * size;
        for (let y = Math.floor(y0 - r - 1); y <= y0 + r + 1; y++) for (let x = Math.floor(x0 - r - 1); x <= x0 + r + 1; x++) {
          const dx = (x - x0) / r, dy = (y - y0) / r;
          if (dx * dx + dy * dy > 1 + (hash(x, y, 91 + n) - 0.5) * 0.5) continue;
          const lit = clamp(0.5 - dx * 0.34 - dy * 0.52 + (hash(x, y, 17 + n) - 0.5) * 0.26, 0, 0.999);
          const bloom = lit > 0.55 && hash(x, y, 53) < (s.blossom ? 0.3 : 0.07);
          dot(x, y, bloom ? (hash(x, y, 7) > 0.5 ? s.accentRgb : s.accent2Rgb) : s.leafRgb[Math.floor(lit * 4)]);
        }
      });
    }
    return { cv, w, h, base: h - 1, kind: conifer ? 'conifer' : 'broadleaf', size };
  };

  /* ---------- 房屋：瓦片、檐下阴影、木梁、石基、窗框 ---------- */
  for (const house of V.features.houses) {
    for (const sp of house.spr) {
      const c = sp.cv.getContext('2d');
      const wallTop = sp.base - sp.hWall + 1;
      const roofTop = wallTop - (sp.h - sp.hWall - 2);
      const fill = (col, x, y, w, h) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
      c.globalCompositeOperation = 'source-atop';
      for (let y = roofTop + 3; y < wallTop; y += 2) {
        fill('rgba(24,12,26,0.28)', 0, y, sp.w, 1);
        for (let x = y % 4; x < sp.w; x += 4) fill('rgba(24,12,26,0.22)', x, y - 1, 1, 1);
      }
      fill('rgba(255,238,205,0.4)', 0, roofTop, sp.w, 2);
      fill('rgba(20,14,28,0.48)', 0, wallTop, sp.w, 2);
      fill('rgba(72,44,30,0.7)', 3, wallTop, 1, sp.hWall);
      fill('rgba(72,44,30,0.7)', 2 + sp.wWall, wallTop, 1, sp.hWall);
      for (let x = 3; x < 3 + sp.wWall; x++) fill(hash(x, sp.base, 9) > 0.5 ? '#7d7a7c' : '#5f5d66', x, sp.base - 1, 1, 2);
      c.globalCompositeOperation = 'source-over';
      for (const w of sp.windows) {
        fill('#5a3f2e', w.x - 1, w.y - 1, w.w + 2, 1);
        fill('#5a3f2e', w.x - 1, w.y, 1, w.h);
        fill('#5a3f2e', w.x + w.w, w.y, 1, w.h);
        fill('#d8cbb0', w.x - 1, w.y + w.h + 1, w.w + 2, 1);
      }
    }
  }

  /* ---------- 水面：岸影、灯光拖影、风纹 ---------- */
  function water(S, ctx) {
    const { W, H, waterY } = S;
    const g = ctx.createLinearGradient(0, waterY, 0, waterY + 14);
    g.addColorStop(0, 'rgba(4,12,22,0.4)');
    g.addColorStop(1, 'rgba(4,12,22,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, waterY + 1, W, 13);
    for (const L of V.life.lights(S)) {
      if (L.y >= waterY || L.a < 0.08 || L.x < -4 || L.x > W + 4) continue;
      const y0 = waterY + 2 + (waterY - L.y) * 0.3;
      const len = Math.min(H - y0, 8 + L.r * 0.8);
      for (let i = 0; i < len; i += 2) {
        const width = 1 + Math.round((Math.sin(i * 1.3 + S.time * 3 + L.x) + 1) * Math.min(2.5, L.r / 14));
        const off = Math.sin(i * 0.5 + S.time * 2.2 + L.x) * (1 + i * 0.07);
        ctx.fillStyle = css(L.c, clamp(L.a, 0, 1) * (1 - i / len) * 0.75);
        ctx.fillRect(Math.round(L.x + off - width / 2), Math.round(y0 + i), width, 1);
      }
    }
    const amb = V.skyState.ambient, span = W + 60;
    const tone = [amb[0] * 0.82, amb[1] * 0.92, amb[2]].map(Math.round);
    for (let i = 0; i < 28; i++) {
      const y = waterY + 3 + Math.floor(hash(i, 11, 61) * (H - waterY - 5));
      const x = (((hash(i, 13, 67) * span + S.time * (3 + (i % 5)) - S.camX) % span) + span) % span - 30;
      ctx.fillStyle = css(tone, 0.14 + 0.08 * Math.sin(S.time * 1.4 + i));
      ctx.fillRect(Math.round(x), y, 6 + Math.floor(hash(i, 15, 71) * 18), 1);
    }
  }
  document.addEventListener('DOMContentLoaded', () => {
    const orig = V.life.drawFront;
    V.life.drawFront = function (S, ctx) {
      water(S, ctx);
      return orig.call(this, S, ctx);
    };
  });
})();
