/* 山谷一年 · 世界：四层地形、季节调色板、树 / 房屋 / 风车 / 芦苇等精灵。
 * 地形按季节预渲染成四张离屏画布；换季时后台重建并交叉淡入，画面不会卡。 */
(() => {
  'use strict';
  const V = window.Valley;
  const { clamp, lerp, hash, fbm1, noise2, hex, css, mix, bayer, dpick, canvas, rng } = V;

  const WW = (V.WW = 1600);
  const WATER_H = (V.WATER_H = 64);

  /* ---------------- 四季调色板 ---------------- */
  V.SEASON_IDS = ['spring', 'summer', 'autumn', 'winter'];
  V.SEASONS = [
    { id: 'spring', zh: '春', en: 'Spring', ja: '春',
      leaf: ['#2c6a4c', '#4a9a5c', '#84c96e', '#cdeea2'], accent: '#f4b6cf', accent2: '#fde6ef',
      grass: ['#28583b', '#3b7a49', '#60a65b'], earth: ['#33291f', '#4c3f31'],
      far: ['#667fb4', '#8ea5d2'], mid: ['#3c6870', '#52857f'], snowLine: 150, snow: 0.5,
      bark: '#4a382b', petals: 1, fireflies: 0.2, blossom: 1 },
    { id: 'summer', zh: '夏', en: 'Summer', ja: '夏',
      leaf: ['#1d563a', '#2d7a48', '#52a558', '#98d478'], accent: '#ffd75e', accent2: '#fff3b0',
      grass: ['#214d32', '#326e3e', '#4e944f'], earth: ['#2f271d', '#473a2c'],
      far: ['#5f7cb8', '#86a0d0'], mid: ['#33655d', '#47806f'], snowLine: 168, snow: 0.25,
      bark: '#473628', petals: 0, fireflies: 1, blossom: 0 },
    { id: 'autumn', zh: '秋', en: 'Autumn', ja: '秋',
      leaf: ['#7a341c', '#b5522a', '#df8a2e', '#f4c04a'], accent: '#c8402a', accent2: '#f0a23c',
      grass: ['#584726', '#7c6833', '#a18b45'], earth: ['#33281c', '#4b3b2b'],
      far: ['#737cae', '#989dc4'], mid: ['#565a68', '#77705f'], snowLine: 152, snow: 0.35,
      bark: '#3f2f24', petals: 0, fireflies: 0.35, blossom: 0 },
    { id: 'winter', zh: '冬', en: 'Winter', ja: '冬',
      leaf: ['#3b3542', '#4f4855', '#6b6472', '#8a8391'], accent: '#e8eef8', accent2: '#ffffff',
      grass: ['#9aa6b8', '#c0cad8', '#e3eaf3'], earth: ['#5a5f6b', '#7b818e'],
      far: ['#8794bb', '#a9b4d3'], mid: ['#566478', '#76849a'], snowLine: 118, snow: 1,
      bark: '#3a3338', petals: 0, fireflies: 0, blossom: 0 },
  ];
  for (const s of V.SEASONS) {
    s.leafRgb = s.leaf.map(hex);
    s.grassRgb = s.grass.map(hex);
    s.earthRgb = s.earth.map(hex);
    s.farRgb = s.far.map(hex);
    s.midRgb = s.mid.map(hex);
    s.accentRgb = hex(s.accent);
    s.accent2Rgb = hex(s.accent2);
    s.barkRgb = hex(s.bark);
  }

  /* ---------------- 山脊高度图（高度 = 离水面多少像素） ---------------- */
  const ridge = (seed, base, amp, freq, pow) => {
    const h = new Float32Array(WW);
    for (let x = 0; x < WW; x++) h[x] = base + amp * Math.pow(fbm1(x / freq, seed, 5), pow);
    return h;
  };
  const ridges = (V.ridges = {
    far: ridge(11, 92, 108, 230, 1.35),
    mid: ridge(23, 56, 74, 170, 1.2),
    near: ridge(37, 28, 48, 200, 1.1),
    front: ridge(53, 7, 11, 80, 1.0),
  });
  const maxOf = a => { let m = 0; for (let i = 0; i < a.length; i++) if (a[i] > m) m = a[i]; return Math.ceil(m); };
  V.LAYERS = [
    { id: 'far', parallax: 0.16, maxH: maxOf(ridges.far) + 2 },
    { id: 'mid', parallax: 0.32, maxH: maxOf(ridges.mid) + 8 },
    { id: 'near', parallax: 0.55, maxH: maxOf(ridges.near) + 30 },
    { id: 'front', parallax: 1, maxH: maxOf(ridges.front) + 14 },
  ];

  /* ---------------- 场景里的固定物 ---------------- */
  const R = rng(20261224);
  const features = (V.features = {
    houses: [],
    trees: [],      // near / mid 层上预置的树
    reeds: [],
    rocks: [],
    windmill: null,
    pier: null,
  });

  /* ---------------- 精灵：树 ---------------- */
  function broadleaf(rnd, s, size) {
    const w = Math.round(size * 0.95) + 4, h = size + 4;
    const [cv, cx] = canvas(w, h);
    const trunkH = Math.max(2, Math.round(size * 0.3));
    const tw = size > 15 ? 2 : 1;
    const trunkX = Math.round(w / 2) - (tw >> 1);
    cx.fillStyle = css(s.barkRgb);
    cx.fillRect(trunkX, h - 1 - trunkH, tw, trunkH);
    const rx = size * 0.44, ry = size * 0.36;
    const ccx = w / 2, ccy = h - 1 - trunkH - ry + 1;
    const img = cx.getImageData(0, 0, w, h), d = img.data;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = (x + 0.5 - ccx) / rx, dy = (y + 0.5 - ccy) / ry;
      const edge = 1 + (hash(x, y, 91) - 0.5) * 0.42;
      if (dx * dx + dy * dy > edge) continue;
      const lit = clamp(0.55 - dx * 0.42 - dy * 0.62 + (hash(x, y, 17) - 0.5) * 0.34, 0, 0.999);
      const c = s.leafRgb[Math.floor(lit * 4)];
      const i = (y * w + x) * 4;
      d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
    }
    cx.putImageData(img, 0, 0);
    /* 花 / 果 / 雪点 */
    const dots = s.blossom ? 0.2 : (s.id === 'autumn' ? 0.1 : (s.id === 'winter' ? 0.16 : 0.04));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (hash(x, y, 53) > dots) continue;
      const i = (y * w + x) * 4;
      if (d[i + 3] === 0) continue;
      const c = hash(x, y, 7) > 0.5 ? s.accentRgb : s.accent2Rgb;
      d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2];
    }
    cx.putImageData(img, 0, 0);
    return { cv, w, h, base: h - 1, kind: 'broadleaf', size };
  }

  function conifer(rnd, s, size) {
    const w = Math.round(size * 0.62) + 4, h = size + 3;
    const [cv, cx] = canvas(w, h);
    const img = cx.createImageData(w, h), d = img.data;
    const tiers = 3, tierH = Math.max(3, Math.round((size - 2) / tiers));
    const cxm = w / 2;
    const put = (x, y, c) => { if (x < 0 || y < 0 || x >= w || y >= h) return; const i = (y * w + x) * 4; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255; };
    const trunkH = 2;
    for (let y = h - 1 - trunkH; y < h; y++) for (let x = Math.round(cxm) - 1; x <= Math.round(cxm); x++) put(x, y, s.barkRgb);
    for (let t = 0; t < tiers; t++) {
      const top = 1 + t * tierH, bot = Math.min(h - 1 - trunkH, top + tierH + 1);
      const maxHalf = (w / 2 - 1) * (0.55 + 0.45 * (t + 1) / tiers);
      for (let y = top; y < bot; y++) {
        const k = (y - top) / Math.max(1, bot - top);
        const half = Math.max(0.6, maxHalf * k);
        for (let x = Math.floor(cxm - half); x <= Math.ceil(cxm + half); x++) {
          if (Math.abs(x + 0.5 - cxm) > half) continue;
          const lit = clamp(0.62 - (x + 0.5 - cxm) / Math.max(1, half) * 0.42 - k * 0.28 + (hash(x, y, 29) - 0.5) * 0.3, 0, 0.999);
          let c = s.leafRgb[Math.floor(lit * 4)];
          if (s.id === 'winter' && k > 0.72 && hash(x, y, 3) > 0.35) c = s.accentRgb;
          put(x, y, c);
        }
      }
    }
    cx.putImageData(img, 0, 0);
    return { cv, w, h, base: h - 1, kind: 'conifer', size };
  }

  function bareTree(rnd, s, size) {
    const w = Math.round(size * 0.8) + 4, h = size + 3;
    const [cv, cx] = canvas(w, h);
    cx.fillStyle = css(s.barkRgb);
    const tx = Math.round(w / 2);
    cx.fillRect(tx, Math.round(h * 0.45), 1, h - Math.round(h * 0.45));
    const branch = (x0, y0, dx, dy, len) => {
      let x = x0, y = y0;
      for (let i = 0; i < len; i++) {
        cx.fillRect(Math.round(x), Math.round(y), 1, 1);
        x += dx; y += dy;
        if (i % 3 === 2) { dx *= 0.86; dy *= 0.86; }
      }
    };
    branch(tx, Math.round(h * 0.5), -0.55, -0.75, size * 0.5);
    branch(tx, Math.round(h * 0.55), 0.6, -0.7, size * 0.45);
    branch(tx, Math.round(h * 0.42), -0.2, -0.95, size * 0.4);
    if (s.id === 'winter') {
      cx.fillStyle = css(s.accentRgb);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (hash(x, y, 71) > 0.2) continue;
        if (cx.getImageData(x, y, 1, 1).data[3] === 0) continue;
        cx.fillRect(x, y, 1, 1);
      }
    }
    return { cv, w, h, base: h - 1, kind: 'bare', size };
  }

  V.makeTree = (rnd, seasonIdx, size, kind) => {
    const s = V.SEASONS[seasonIdx];
    if (kind === 'conifer') return conifer(rnd, s, size);
    if (s.id === 'winter') return bareTree(rnd, s, size);
    return broadleaf(rnd, s, size);
  };

  /* ---------------- 精灵：房屋 ---------------- */
  const WALLS = ['#e8dcc4', '#d3c0a2', '#c3cad1', '#e0cfae'];
  const ROOFS = ['#8c4b3a', '#5b606d', '#6e5039', '#7c3f36'];
  function houseSprite(rnd, s, w, h) {
    const pad = 3, roofH = Math.round(h * 0.55) + 2;
    const cvw = w + pad * 2, cvh = h + roofH + 2;
    const [cv, cx] = canvas(cvw, cvh);
    const wall = hex(WALLS[Math.floor(rnd() * WALLS.length)]);
    const roof = hex(ROOFS[Math.floor(rnd() * ROOFS.length)]);
    const wallLo = mix(wall, [40, 36, 40], 0.28);
    const roofLo = mix(roof, [20, 16, 24], 0.35);
    const baseY = cvh - 1;
    /* 墙 */
    for (let y = baseY - h + 1; y <= baseY; y++) for (let x = pad; x < pad + w; x++) {
      cx.fillStyle = css(x > pad + w * 0.62 ? wallLo : wall);
      cx.fillRect(x, y, 1, 1);
    }
    /* 屋顶（人字形，带一点出檐） */
    for (let y = 0; y < roofH; y++) {
      const k = y / (roofH - 1);
      const half = Math.round((w / 2 + 2) * (0.18 + 0.82 * k));
      for (let x = pad + Math.round(w / 2) - half; x <= pad + Math.round(w / 2) + half; x++) {
        const lit = x < pad + w / 2 ? 0 : 1;
        cx.fillStyle = css(lit ? roofLo : roof);
        cx.fillRect(x, baseY - h - roofH + 1 + y, 1, 1);
      }
    }
    if (s.id === 'winter') {
      cx.fillStyle = css(s.accentRgb);
      for (let y = 0; y < Math.max(2, Math.round(roofH * 0.42)); y++) {
        const k = y / (roofH - 1);
        const half = Math.round((w / 2 + 2) * (0.18 + 0.82 * k));
        for (let x = pad + Math.round(w / 2) - half; x <= pad + Math.round(w / 2) + half; x++) {
          if (hash(x, y, 13) > 0.18) cx.fillRect(x, baseY - h - roofH + 1 + y, 1, 1);
        }
      }
    }
    /* 窗与门 */
    const windows = [];
    const cols = w > 26 ? 3 : 2;
    for (let c = 0; c < cols; c++) {
      const wx = pad + Math.round((c + 0.5) * w / cols) - 1;
      const wy = baseY - h + 3;
      cx.fillStyle = '#20242e';
      cx.fillRect(wx, wy, 3, 3);
      cx.fillStyle = '#3a4152';
      cx.fillRect(wx, wy + 3, 3, 1);
      windows.push({ x: wx, y: wy, w: 3, h: 3 });
    }
    const doorX = pad + Math.round(w / 2) - 1;
    cx.fillStyle = '#3b2a22';
    cx.fillRect(doorX, baseY - 4, 3, 5);
    /* 烟囱 */
    const chX = pad + Math.round(w * 0.7);
    const chY = baseY - h - roofH + 1;
    cx.fillStyle = css(roofLo);
    cx.fillRect(chX, chY, 2, 4);
    return { cv, w: cvw, h: cvh, base: baseY, windows, chimney: { x: chX + 1, y: chY }, wWall: w, hWall: h };
  }

  /* ---------------- 预渲染一层地形 ---------------- */
  /* 把连续值量化成 bands 级色带，只在每级末尾 40% 的范围里做有序抖动：
   * 块面是干净的纯色，交界处才是像素画的颗粒感。 */
  const shade = (x, y, t, bands) => {
    const q = clamp(t, 0, 0.9999) * bands;
    const b = Math.floor(q), f = q - b;
    return Math.min(bands - 1, b + (f > 0.6 && dpick(x, y, (f - 0.6) / 0.4) ? 1 : 0));
  };

  function buildLayer(def, seasonIdx) {
    const s = V.SEASONS[seasonIdx];
    const [cv, cx] = canvas(WW, def.maxH);
    const img = cx.createImageData(WW, def.maxH), d = img.data;
    const h = ridges[def.id];
    const snowRgb = hex('#f4f8ff');

    for (let x = 0; x < WW; x++) {
      let top = h[x];
      if (def.id === 'mid') top += (hash(x >> 1, 3, 23) > 0.42 ? 1 + Math.floor(hash(x >> 1, 4, 23) * 4) : 0);
      const y0 = Math.max(0, Math.floor(def.maxH - 1 - top));
      for (let y = y0; y < def.maxH; y++) {
        const wy = def.maxH - 1 - y;
        const depth = top - wy;
        let c = null;
        if (def.id === 'far') {
          const t = clamp(depth / 74, 0, 1);
          c = mix(s.farRgb[0], s.farRgb[1], shade(x, y, t, 4) / 3);
          const snowEdge = s.snowLine - depth * 0.55 + (noise2(x / 9, wy / 9, 5) - 0.5) * 22;
          if (wy > snowEdge) {
            const lit = noise2(x / 16, wy / 11, 21);
            c = dpick(x, y, clamp((lit - 0.32) * 2.2, 0, 1)) ? snowRgb : mix(snowRgb, s.farRgb[1], 0.3);
          }
        } else if (def.id === 'mid') {
          const n = noise2(x / 5, wy / 4, 7);
          const t = clamp(0.5 + (n - 0.5) * 1.15 - depth / 150, 0, 1);
          c = mix(s.midRgb[0], s.midRgb[1], shade(x, y, t, 4) / 3);
        } else if (def.id === 'near') {
          const n = noise2(x / 9, wy / 7, 9);
          const t = clamp(0.2 + (1 - depth / 64) * 0.5 + (n - 0.5) * 0.55, 0, 0.999);
          c = s.grassRgb[shade(x, y, t, 3)];
        } else {
          /* front：河岸 */
          if (depth < 2) c = s.grassRgb[2];
          else if (depth < 4) c = dpick(x, y, 0.5) ? s.grassRgb[1] : s.grassRgb[2];
          else if (depth < 8) c = dpick(x, y, 0.55) ? s.grassRgb[0] : s.grassRgb[1];
          else if (depth < 12) c = dpick(x, y, 0.5 + (noise2(x / 4, wy / 4, 3) - 0.5) * 0.7) ? s.earthRgb[1] : s.earthRgb[0];
          else c = mix(s.earthRgb[0], [16, 22, 30], 0.45);
        }
        const i = (y * WW + x) * 4;
        d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
      }
    }
    cx.putImageData(img, 0, 0);

    /* 精灵：先画在层上（会被光照一起照亮） */
    const rnd = rng(1000 + seasonIdx * 97 + def.id.length);
    const put = (spr, x, baseWy) => {
      const px = Math.round(x - spr.w / 2);
      const py = def.maxH - 1 - Math.round(baseWy) - spr.base;
      cx.drawImage(spr.cv, px, py);
    };
    if (def.id === 'near') {
      const list = [];
      let x = 14;
      while (x < WW - 10) {
        const big = rnd() > 0.55;
        const size = big ? 13 + Math.floor(rnd() * 8) : 8 + Math.floor(rnd() * 5);
        const kind = rnd() > 0.45 ? 'conifer' : 'broadleaf';
        const spr = V.makeTree(rnd, seasonIdx, size, kind);
        put(spr, x, ridges.near[Math.min(WW - 1, Math.round(x))] - 1);
        list.push({ x, spr });
        x += size * (0.75 + rnd() * 1.5);
      }
      /* 村舍与风车 */
      for (const hs of features.houses) put(hs.spr[seasonIdx], hs.x, hs.baseWy);
      if (features.windmill) {
        const wm = features.windmill;
        const baseWy = wm.baseWy;
        const [bcv, bcx] = canvas(13, 24);
        bcx.fillStyle = '#d9cdb4';
        for (let y = 0; y < 20; y++) {
          const half = 3 + Math.round((y / 19) * 2);
          bcx.fillStyle = y % 5 === 4 ? '#b9ab90' : '#d9cdb4';
          bcx.fillRect(6 - half, 3 + y, half * 2 + 1, 1);
        }
        bcx.fillStyle = '#6e5039';
        bcx.fillRect(4, 1, 5, 2);
        bcx.fillRect(5, 0, 3, 1);
        put({ cv: bcv, w: 13, h: 24, base: 23 }, wm.x, baseWy);
      }
    }
    if (def.id === 'front') {
      for (const r of features.rocks) {
        const [rcv, rcx] = canvas(r.w, r.h);
        for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) {
          const dx = (x + 0.5 - r.w / 2) / (r.w / 2), dy = (y + 0.5 - r.h) / r.h;
          if (dx * dx + dy * dy > 1 + (hash(x, y, 5) - 0.5) * 0.3) continue;
          const shade = dy < -0.45 ? hex('#8b8f9a') : (dpick(x, y, 0.5) ? hex('#5c606b') : hex('#6d727e'));
          rcx.fillStyle = css(shade);
          rcx.fillRect(x, y, 1, 1);
        }
        put({ cv: rcv, w: r.w, h: r.h, base: r.h - 1 }, r.x, ridges.front[Math.min(WW - 1, Math.round(r.x))] - 1);
      }
      for (const rd of features.reeds) {
        const spr = reedSprite(rd.h, s);
        put(spr, rd.x, 0);
      }
      if (features.pier) {
        const p = features.pier;
        const [pcv, pcx] = canvas(p.w, 12);
        pcx.fillStyle = '#5b4636';
        pcx.fillRect(0, 3, p.w, 2);
        pcx.fillStyle = '#3f3026';
        for (let x = 2; x < p.w; x += 7) pcx.fillRect(x, 5, 1, 7);
        put({ cv: pcv, w: p.w, h: 12, base: 11 }, p.x, 2);
      }
    }
    return cv;
  }

  function reedSprite(h, s) {
    const [cv, cx] = canvas(5, h);
    for (let i = 0; i < 3; i++) {
      const x = 1 + i * 1.4, hh = Math.round(h * (0.7 + 0.3 * hash(i, 2, 5)));
      cx.fillStyle = css(mix(s.grassRgb[0], s.barkRgb, 0.35));
      for (let y = 0; y < hh; y++) cx.fillRect(Math.round(x + Math.sin(y * 0.5) * 0.6), h - 1 - y, 1, 1);
      cx.fillStyle = css(s.id === 'winter' ? s.accentRgb : mix(s.barkRgb, [200, 170, 110], 0.4));
      cx.fillRect(Math.round(x), h - 1 - hh, 1, 2);
    }
    return { cv, w: 5, h, base: h - 1 };
  }

  /* ---------------- 固定物布局（只算一次） ---------------- */
  function layout() {
    const rnd = rng(4242);
    const spots = [180, 430, 520, 760, 1010, 1180, 1390];
    const nearDef = V.LAYERS.find(l => l.id === 'near');
    const nearWy = x => Math.round(ridges.near[Math.min(WW - 1, Math.round(x))] - 1);
    for (const x of spots) {
      const w = 16 + Math.floor(rnd() * 12), h = 9 + Math.floor(rnd() * 6);
      const spr = V.SEASONS.map((_, i) => houseSprite(rng(77 + i * 13 + x), V.SEASONS[i], w, h));
      const baseWy = nearWy(x);
      features.houses.push({
        x, spr, baseWy,
        windows: spr[0].windows, chimney: spr[0].chimney,
        w: spr[0].w, h: spr[0].h, base: spr[0].base,
        px: Math.round(x - spr[0].w / 2), py: nearDef.maxH - 1 - baseWy - spr[0].base,
      });
    }
    features.windmill = { x: 640, baseWy: nearWy(640), hubWy: nearWy(640) + 20 };
    features.pier = { x: 300, w: 46 };
    for (let x = 20; x < WW - 20; x += 9 + Math.floor(rnd() * 26)) {
      if (rnd() > 0.45) continue;
      features.reeds.push({ x, h: 5 + Math.floor(rnd() * 6) });
    }
    for (let x = 30; x < WW - 30; x += 60 + Math.floor(rnd() * 90)) {
      features.rocks.push({ x, w: 5 + Math.floor(rnd() * 7), h: 3 + Math.floor(rnd() * 4) });
    }
  }
  layout();

  /* ---------------- 季节图层缓存与后台重建 ---------------- */
  const cache = (V.layerCache = {});
  for (const def of V.LAYERS) cache[def.id] = [null, null, null, null];
  let queue = [];
  V.world = {
    season: 0,
    fade: 1,            // 0 → 旧图层，1 → 新图层
    from: 0,
    ensure(seasonIdx) {
      for (const def of V.LAYERS) if (!cache[def.id][seasonIdx]) cache[def.id][seasonIdx] = buildLayer(def, seasonIdx);
    },
    setSeason(seasonIdx) {
      if (seasonIdx === this.season) return;
      this.from = this.season;
      this.season = seasonIdx;
      this.fade = 0;
      this.ensure(seasonIdx);
    },
    prebuild(seasonIdx) {
      for (const def of V.LAYERS) if (!cache[def.id][seasonIdx]) queue.push({ def, seasonIdx });
    },
    tick() {            // 每帧最多重建一层，避免换季卡顿
      const job = queue.shift();
      if (!job) return;
      if (!cache[job.def.id][job.seasonIdx]) cache[job.def.id][job.seasonIdx] = buildLayer(job.def, job.seasonIdx);
    },
    layer(def) { return cache[def.id][this.season]; },
    prevLayer(def) { return cache[def.id][this.from]; },
  };
  V.buildLayer = buildLayer;
})();
