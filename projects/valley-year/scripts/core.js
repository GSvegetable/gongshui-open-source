/* 山谷一年 · A Year in the Valley — 核心工具：随机、噪声、颜色、有序抖动、画布。 */
(() => {
  'use strict';
  const V = (window.Valley = window.Valley || {});

  V.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  V.lerp = (a, b, t) => a + (b - a) * t;
  V.smooth = t => { t = V.clamp(t, 0, 1); return t * t * (3 - 2 * t); };

  /* xorshift32 —— 同一个种子永远长出同一座山谷 */
  V.rng = seed => {
    let s = (seed | 0) || 0x9e3779b9;
    return () => {
      s ^= s << 13; s |= 0;
      s ^= s >>> 17;
      s ^= s << 5; s |= 0;
      return ((s >>> 0) % 1000003) / 1000003;
    };
  };

  /* 整数哈希 → [0,1) */
  V.hash = (x, y, seed) => {
    let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1274126177)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };

  V.noise1 = (x, seed) => {
    const i = Math.floor(x), f = x - i;
    return V.lerp(V.hash(i, 0, seed), V.hash(i + 1, 0, seed), V.smooth(f));
  };
  V.fbm1 = (x, seed, oct) => {
    let sum = 0, amp = 0.5, fr = 1, tot = 0;
    for (let o = 0; o < (oct || 4); o++) {
      sum += V.noise1(x * fr, seed + o * 17) * amp;
      tot += amp; amp *= 0.5; fr *= 2;
    }
    return sum / tot;
  };
  V.noise2 = (x, y, seed) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    const u = V.smooth(x - xi), v = V.smooth(y - yi);
    const a = V.hash(xi, yi, seed), b = V.hash(xi + 1, yi, seed);
    const c = V.hash(xi, yi + 1, seed), d = V.hash(xi + 1, yi + 1, seed);
    return V.lerp(V.lerp(a, b, u), V.lerp(c, d, u), v);
  };

  /* 颜色：全部用 [r,g,b] 数组，方便插值与相乘 */
  V.hex = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  V.css = (c, a) => (a === undefined
    ? 'rgb(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ')'
    : 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + a + ')');
  V.mix = (a, b, t) => [V.lerp(a[0], b[0], t), V.lerp(a[1], b[1], t), V.lerp(a[2], b[2], t)];
  V.mul = (a, k) => [a[0] * k[0], a[1] * k[1], a[2] * k[2]];
  V.scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k];

  /* 4×4 Bayer 有序抖动：像素画的渐变靠它，而不是靠平滑过渡 */
  const B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  V.bayer = (x, y) => (B[((y & 3) << 2) | (x & 3)] + 0.5) / 16;
  V.dpick = (x, y, t) => t > V.bayer(x, y);

  V.canvas = (w, h) => {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    const x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    return [c, x];
  };

  /* 环形关键帧：frames = [[t, value], ...]，t ∈ [0,1)，首帧通常为 0 */
  V.key = (frames, t, mixFn) => {
    t = ((t % 1) + 1) % 1;
    const n = frames.length;
    let i = n - 1;
    for (let k = 0; k < n; k++) if (t >= frames[k][0]) i = k;
    const a = frames[i], b = frames[(i + 1) % n];
    const ta = a[0], tb = i + 1 < n ? b[0] : b[0] + 1;
    const tt = t < ta ? t + 1 : t;
    return mixFn(a[1], b[1], tb > ta ? (tt - ta) / (tb - ta) : 0);
  };

  /* 极简 3×5 像素字（画布内的小标注用） */
  const G = {
    '0': '111101101101111', '1': '010110010010111', '2': '111001111100111', '3': '111001011001111',
    '4': '101101111001001', '5': '111100111001111', '6': '111100111101111', '7': '111001010010010',
    '8': '111101111101111', '9': '111101111001111', 'A': '111101111101101', 'B': '110101110101110',
    'C': '111100100100111', 'D': '110101101101110', 'E': '111100111100111', 'F': '111100111100100',
    'G': '111100101101111', 'H': '101101111101101', 'I': '111010010010111', 'J': '001001001101111',
    'K': '101110110101101', 'L': '100100100100111', 'M': '101111111101101', 'N': '101111111111101',
    'O': '111101101101111', 'P': '111101111100100', 'Q': '111101101111011', 'R': '110101110110101',
    'S': '111100111001111', 'T': '111010010010010', 'U': '101101101101111', 'V': '101101101101010',
    'W': '101101111111101', 'X': '101101010101101', 'Y': '101101010010010', 'Z': '111001010100111',
    '.': '000000000000010', ':': '000010000010000', '-': '000000111000000', '/': '001001010100100',
    '+': '000010111010000', ' ': '000000000000000'
  };
  V.text = (ctx, str, x, y, color) => {
    let px = x;
    ctx.fillStyle = color;
    for (const ch of String(str).toUpperCase()) {
      const g = G[ch];
      if (g) for (let r = 0; r < 5; r++) for (let k = 0; k < 3; k++) {
        if (g[r * 3 + k] === '1') ctx.fillRect(px + k, y + r, 1, 1);
      }
      px += 4;
    }
    return px;
  };
})();
