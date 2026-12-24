/* 山谷一年 · 天空：抖动色带渐变、太阳 / 月亮、星星、极光、云、雾。
 * 天空自己按时间取色，不走地形那套环境光相乘，所以夜里它不会被再压暗一次。 */
(() => {
  'use strict';
  const V = window.Valley;
  const { clamp, lerp, smooth, hash, fbm1, noise2, hex, css, mix, mul, dpick, canvas, key, rng } = V;

  /* 时间关键帧：tod ∈ [0,1)，0 = 午夜，0.25 = 6:00，0.5 = 正午，0.75 = 18:00 */
  const SKY = [
    [0.00, ['#070b24', '#101a44', '#1f2b5c']],
    [0.20, ['#0b1136', '#272c66', '#5b4576']],
    [0.26, ['#27376f', '#7a6b9c', '#f3a678']],
    [0.32, ['#3a74c4', '#7bb0e6', '#cfe5f6']],
    [0.50, ['#2e78d4', '#6caeee', '#d8effc']],
    [0.66, ['#3a72c6', '#88b3e4', '#f1e3c2']],
    [0.74, ['#2b2e76', '#8b5b9a', '#f78b58']],
    [0.81, ['#11144a', '#322f6c', '#754a7a']],
  ].map(([t, c]) => [t, c.map(hex)]);
  const AMBIENT = [
    [0.00, '#566aa8'], [0.20, '#5f629c'], [0.26, '#f2b48e'], [0.32, '#fff3e4'],
    [0.50, '#ffffff'], [0.66, '#fff1d9'], [0.74, '#f2a273'], [0.81, '#7d6aa2'],
  ].map(([t, c]) => [t, hex(c)]);
  const SUN = [
    [0.00, '#ffb070'], [0.26, '#ff9a5c'], [0.32, '#fff0c4'], [0.50, '#ffffff'],
    [0.66, '#fff2c8'], [0.74, '#ff8a4c'], [1.00, '#ffb070'],
  ].map(([t, c]) => [t, hex(c)]);

  V.ambient = tod => key(AMBIENT, tod, (a, b, k) => mix(a, b, k));
  const skyColors = tod => key(SKY, tod, (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)]);

  const BANDS = 10;
  const state = (V.skyState = {
    night: 0, day: 1, sunX: 0, sunY: 0, sunAlt: 0, moonX: 0, moonY: 0, moonAlt: 0,
    top: [0, 0, 0], mid: [0, 0, 0], hor: [0, 0, 0], ambient: [255, 255, 255], sunColor: [255, 255, 255],
  });

  /* ---------------- 云 ---------------- */
  const clouds = [];
  const cloudRnd = rng(808);
  for (let i = 0; i < 15; i++) {
    const w = 30 + Math.floor(cloudRnd() * 46), h = 11 + Math.floor(cloudRnd() * 9);
    const [cv, cx] = canvas(w, h);
    const mask = new Uint8Array(w * h);
    const blobs = 3 + Math.floor(cloudRnd() * 3);
    const centres = [];
    for (let b = 0; b < blobs; b++) {
      const rx = w * (0.13 + 0.1 * cloudRnd());
      const ry = h * (0.34 + 0.26 * cloudRnd());
      centres.push([w * (0.16 + 0.68 * (b + cloudRnd() * 0.6) / blobs), h * 0.72 - ry * 0.55, rx, ry]);
    }
    const bottom = h * 0.72;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (y > bottom) continue;
      let inside = false;
      for (const [bx, by, rx, ry] of centres) {
        const dx = (x + 0.5 - bx) / rx, dy = (y + 0.5 - by) / ry;
        if (dx * dx + dy * dy < 1) { inside = true; break; }
      }
      if (!inside) continue;
      mask[y * w + x] = y < h * 0.3 ? 1 : (y < h * 0.54 ? 2 : 3);
    }
    clouds.push({ x: cloudRnd() * 2400, y: 0.05 + cloudRnd() * 0.52, w, h, cv, cx, mask, speed: 0.4 + cloudRnd() * 0.8 });
  }

  /* ---------------- 星星 ---------------- */
  const stars = [];
  const starRnd = rng(5150);
  for (let i = 0; i < 150; i++) stars.push({ x: starRnd(), y: starRnd() * 0.78, b: 0.35 + starRnd() * 0.65, p: starRnd() * 6.28, big: starRnd() > 0.92 });

  let lastKey = '';
  let bandColors = [];

  function cloudTint(S) {
    const base = mix(state.hor, [255, 255, 255], 0.72);
    const amb = mix(state.ambient, [255, 255, 255], 0.22).map(v => v / 255);
    const k = mul(base, amb);
    const over = clamp(S.w.cloud * 0.8 + S.w.rain * 0.3 + S.w.storm * 0.4, 0, 1);
    const grey = (k[0] + k[1] + k[2]) / 3;
    const dull = mix(k, [grey * 0.82, grey * 0.86, grey * 0.94], over);
    return [dull, mul(dull, [0.86, 0.88, 0.93]), mul(dull, [0.7, 0.73, 0.8])];
  }

  function renderClouds(S) {
    const keyNow = [S.tod.toFixed(3), S.w.cloud.toFixed(2), S.w.rain.toFixed(2), S.w.storm.toFixed(2), S.W, S.H].join('|');
    if (keyNow !== lastKey) {
      lastKey = keyNow;
      const tint = cloudTint(S);
      for (const c of clouds) {
        const img = c.cx.createImageData(c.w, c.h), d = img.data;
        for (let i = 0; i < c.mask.length; i++) {
          const s = c.mask[i];
          if (!s) continue;
          const col = tint[Math.min(2, s - 1)];
          const o = i * 4;
          d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 235;
        }
        c.cx.putImageData(img, 0, 0);
      }
    }
    const span = 2400;
    for (const c of clouds) {
      const px = ((c.x + S.time * c.speed * (0.6 + S.wind * 1.4) - S.camX * 0.08) % span + span) % span - 120;
      const py = Math.round(c.y * (S.horizonY - 20));
      if (px > S.W || px + c.w < 0) continue;
      S.skyCtx.drawImage(c.cv, Math.round(px), py);
    }
  }

  function disc(ctx, cx, cy, r, col, colLo) {
    const r0 = Math.ceil(r);
    for (let y = -r0; y <= r0; y++) for (let x = -r0; x <= r0; x++) {
      const d = Math.sqrt(x * x + y * y);
      if (d > r + 0.3) continue;
      const shade = d > r - 1.2 && dpick(cx + x, cy + y, 0.5);
      ctx.fillStyle = css(shade ? colLo : col);
      ctx.fillRect(Math.round(cx) + x, Math.round(cy) + y, 1, 1);
    }
  }

  function aurora(ctx, S) {
    const strength = state.night * (S.season === 3 ? 1 : (S.season === 2 ? 0.7 : 0.3)) * (1 - S.w.cloud * 0.75);
    if (strength < 0.08) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const top = Math.round(S.horizonY * 0.02), bot = Math.round(S.horizonY * 0.8);
    for (let x = 0; x < S.W; x++) {
      const wx = x + S.camX * 0.1;
      const n = fbm1(wx / 46 + S.time * 0.035, 301, 3);
      const curtain = clamp((n - 0.4) * 3.4, 0, 1);
      if (curtain < 0.03) continue;
      const len = Math.round((bot - top) * (0.4 + 0.6 * curtain));
      for (let k = 0; k < 6; k++) {
        const y = top + Math.round(len * k / 6);
        const a = strength * curtain * (1 - k / 6) * 0.85;
        ctx.fillStyle = 'rgba(' + (k < 2 ? '92,240,168' : (k < 4 ? '112,176,244' : '176,124,232')) + ',' + a.toFixed(3) + ')';
        ctx.fillRect(x, y, 1, Math.ceil(len / 6));
      }
    }
    ctx.restore();
  }

  /* ---------------- 主渲染 ---------------- */
  V.sky = {
    clouds,
    render(S) {
      const W = S.W, H = S.H, tod = S.tod, waterY = S.waterY, ctx = S.skyCtx;
      const horizonY = (S.horizonY = Math.max(40, waterY - 58));

      /* 太阳与月亮的位置 */
      const sunT = (tod - 0.25) / 0.5;
      const sunAlt = sunT > 0 && sunT < 1 ? Math.sin(sunT * Math.PI) : -Math.sin(((sunT + 1) % 1) * Math.PI) * 0.6;
      state.sunAlt = sunAlt;
      state.sunX = W * (0.05 + 0.9 * clamp(sunT, -0.15, 1.15)) - S.camX * 0.03;
      state.sunY = horizonY - sunAlt * (horizonY * 0.84);
      const moonT = (((tod + 0.5) % 1) - 0.25) / 0.5;
      const moonAlt = moonT > 0 && moonT < 1 ? Math.sin(moonT * Math.PI) : -0.4;
      state.moonAlt = moonAlt;
      state.moonX = W * (0.07 + 0.86 * clamp(moonT, -0.15, 1.15)) - S.camX * 0.03;
      state.moonY = horizonY - moonAlt * (horizonY * 0.8);
      state.day = clamp(sunAlt * 2.4, 0, 1);
      state.night = 1 - smooth(clamp((sunAlt + 0.1) / 0.34, 0, 1));

      let [top, mid, hor] = skyColors(tod);
      const over = clamp(S.w.cloud * 0.62 + S.w.rain * 0.34 + S.w.storm * 0.42, 0, 1);
      const stormDark = clamp(S.w.storm * 0.6 + S.w.rain * 0.18, 0, 1);
      const grey = c => { const g = (c[0] + c[1] + c[2]) / 3, k = 1 - 0.5 * stormDark; return [g * 0.5 * k, g * 0.54 * k, g * 0.63 * k]; };
      top = mix(top, grey(top), over); mid = mix(mid, grey(mid), over); hor = mix(hor, grey(hor), over);
      state.top = top; state.mid = mid; state.hor = hor;
      state.ambient = V.ambient(tod);
      state.sunColor = key(SUN, tod, (a, b, k) => mix(a, b, k));

      /* 色带：把渐变量化成 BANDS 级，相邻两级之间用 Bayer 抖动过渡 */
      bandColors = [];
      for (let i = 0; i <= BANDS; i++) {
        const t = i / BANDS;
        bandColors.push(t < 0.55 ? mix(top, mid, t / 0.55) : mix(mid, hor, (t - 0.55) / 0.45));
      }
      const img = S.skyImg;
      const d = img.data;
      const glow = sunAlt > -0.15 ? clamp(0.35 + sunAlt * 0.5, 0, 0.9) * (1 - over * 0.8) * (1 - stormDark * 0.85) : 0;
      const gx = state.sunX, gy = state.sunY, gr = 74;
      for (let y = 0; y < H; y++) {
        const ty = clamp(y / horizonY, 0, 1);
        const q = ty * BANDS;
        const base = Math.floor(q);
        const frac = q - base;
        const row = y * W;
        for (let x = 0; x < W; x++) {
          let bi = base + (frac > V.bayer(x, y) ? 1 : 0);
          if (bi > BANDS) bi = BANDS;
          let c = bandColors[bi];
          if (glow > 0.02) {
            const dx = x - gx, dy = (y - gy) * 1.15;
            const dist2 = dx * dx + dy * dy;
            if (dist2 < gr * gr) {
              const g = 1 - Math.sqrt(dist2) / gr;
              const g2 = g * g * glow * 4;
              const lvl = Math.floor(g2);
              const m = (lvl + (g2 - lvl > V.bayer(x + 1, y + 2) ? 1 : 0)) / 4;
              c = mix(c, state.sunColor, m * 0.72);
            }
          }
          const i = (row + x) * 4;
          d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);

      /* 星星 */
      if (state.night > 0.04) {
        for (const s of stars) {
          const a = state.night * s.b * (0.62 + 0.38 * Math.sin(S.time * 1.7 + s.p)) * (1 - over * 0.9);
          if (a < 0.05) continue;
          const sx = Math.round(((s.x * 1.4 - S.camX * 0.02) % 1 + 1) % 1 * W);
          const sy = Math.round(s.y * horizonY);
          ctx.fillStyle = 'rgba(235,240,255,' + a.toFixed(3) + ')';
          ctx.fillRect(sx, sy, s.big ? 2 : 1, 1);
          if (s.big) ctx.fillRect(sx, sy + 1, 1, 1);
        }
      }

      aurora(ctx, S);

      /* 流星：夜里每隔一阵划过一次 */
      if (state.night > 0.6) {
        const slot = Math.floor(S.time / 7);
        if (hash(slot, 1, 3) > 0.5) {
          const k = (S.time % 7) / 0.9;
          if (k < 1) {
            const mx = hash(slot, 2, 3) * W, my = hash(slot, 3, 3) * horizonY * 0.45;
            for (let i = 0; i < 11; i++) {
              const a = (1 - k) * (1 - i / 11);
              ctx.fillStyle = 'rgba(242,246,255,' + a.toFixed(3) + ')';
              ctx.fillRect(Math.round(mx + 28 * k - i * 1.7), Math.round(my + 11 * k - i * 0.65), 1, 1);
            }
          }
        }
      }

      /* 太阳 / 月亮：阴天时太阳被云吃掉，只剩一点轮廓 */
      if (sunAlt > -0.12) {
        ctx.save();
        ctx.globalAlpha = 1 - over * 0.72;
        disc(ctx, state.sunX, state.sunY, 6.4, state.sunColor, mix(state.sunColor, [255, 190, 120], 0.5));
        ctx.restore();
      }
      if (moonAlt > -0.1) {
        const mc = mix([236, 240, 252], state.ambient, 0.25);
        disc(ctx, state.moonX, state.moonY, 5.6, mc, mul(mc, [0.82, 0.85, 0.92]));
        ctx.fillStyle = css(mul(mc, [0.78, 0.8, 0.88]));
        ctx.fillRect(Math.round(state.moonX) - 2, Math.round(state.moonY) - 1, 2, 1);
        ctx.fillRect(Math.round(state.moonX) + 1, Math.round(state.moonY) + 2, 2, 1);
      }

      renderClouds(S);
    },

    /* 雾：画在地形层之间，由 main 在叠层时调用 */
    fog(ctx, S, strength) {
      if (strength < 0.03) return;
      const hw = Math.ceil(S.W / 2), hh = 76;
      if (!this._fog || this._fog.w !== hw) {
        const [cv, cx] = canvas(hw, hh);
        this._fog = { cv, cx, w: hw, h: hh, img: cx.createImageData(hw, hh), key: '' };
      }
      const f = this._fog;
      const keyNow = strength.toFixed(2) + '|' + S.tod.toFixed(3);
      if (keyNow !== f.key && (S.frame % 2 === 0 || f.key === '')) {
        f.key = keyNow;
        const d = f.img.data;
        const base = mix(state.hor, [255, 255, 255], 0.35);
        const col = mul(base, mix(state.ambient, [255, 255, 255], 0.45).map(v => v / 255));
        for (let y = 0; y < hh; y++) {
          const band = y / 19, bi = Math.floor(band), bf = band - bi;
          const env = Math.sin(bf * Math.PI);
          for (let x = 0; x < hw; x++) {
            const n = noise2((x * 2 + S.camX * (0.2 + bi * 0.15) + S.time * 3) / 34, y / 4.5 + bi * 7, 41);
            const a = strength * 0.6 * env * (0.3 + n * 1.15);
            const i = (y * hw + x) * 4;
            d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = Math.min(205, a * 255);
          }
        }
        f.cx.putImageData(f.img, 0, 0);
      }
      ctx.drawImage(f.cv, 0, S.waterY - 152, hw * 2, hh * 2);
    },
  };
})();
