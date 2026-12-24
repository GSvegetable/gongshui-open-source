/* 山谷一年 · 生灵与粒子：鹿、风车、种下的树、窗灯、渔船、飞鱼、火萤、蝴蝶、鸟群、
 * 雨雪花瓣落叶、炊烟、孔明灯、水面涟漪。所有东西要么画进地形（会被环境光照亮），
 * 要么是自发光（灯、火萤），所以夜里灯会真的亮起来。 */
(() => {
  'use strict';
  const V = window.Valley;
  const { clamp, lerp, hash, noise1, hex, css, mix, mul, canvas, rng } = V;
  const WW = V.WW;

  const st = (V.lifeState = {
    deer: [], birds: [], fireflies: [], butterflies: [], lanterns: [], ripples: [], smokes: [], trees: [],
    rain: [], snow: [], petals: [], leaves: [],
    fish: { active: false, x: 0, t: 0, dir: 1, y0: 0 },
    boat: { x: 520, dir: 1 },
    snowDepth: new Float32Array(WW),
    smokeClock: 0,
    treeSprites: {},
  });

  /* ---------------- 精灵 ---------------- */
  function deerSprite(frame) {
    const [cv, cx] = canvas(13, 9);
    const body = hex('#7d5a3b'), dark = hex('#5b4128'), light = hex('#e8dcc8');
    cx.fillStyle = css(body); cx.fillRect(2, 3, 7, 3);
    cx.fillStyle = css(dark); cx.fillRect(2, 5, 7, 1);
    cx.fillStyle = css(body); cx.fillRect(8, 2, 2, 2);
    cx.fillStyle = css(dark); cx.fillRect(9, 1, 2, 2);
    cx.fillStyle = css(light); cx.fillRect(1, 3, 1, 2);
    cx.fillStyle = css(dark);
    if (frame === 0) { cx.fillRect(3, 6, 1, 3); cx.fillRect(5, 6, 1, 3); cx.fillRect(7, 6, 1, 3); cx.fillRect(8, 6, 1, 2); }
    else { cx.fillRect(2, 6, 1, 3); cx.fillRect(4, 6, 1, 2); cx.fillRect(6, 6, 1, 3); cx.fillRect(9, 6, 1, 3); }
    return cv;
  }
  const deerFrames = [deerSprite(0), deerSprite(1)];

  function treeSet(seasonIdx) {
    if (st.treeSprites[seasonIdx]) return st.treeSprites[seasonIdx];
    const r = rng(900 + seasonIdx);
    const set = { stages: [[], [], []] };
    for (let v = 0; v < 3; v++) {
      set.stages[0].push(V.makeTree(r, seasonIdx, 5, 'broadleaf'));
      set.stages[1].push(V.makeTree(r, seasonIdx, 9, 'broadleaf'));
      set.stages[2].push(V.makeTree(r, seasonIdx, 15 + Math.floor(r() * 4), r() > 0.5 ? 'conifer' : 'broadleaf'));
    }
    st.treeSprites[seasonIdx] = set;
    return set;
  }

  function line(ctx, x0, y0, x1, y1, color) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;
    ctx.fillStyle = color;
    for (let i = 0; i < 64; i++) {
      ctx.fillRect(x0, y0, 1, 1);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x0 += sx; }
      if (e2 < dx) { err += dx; y0 += sy; }
    }
  }

  /* ---------------- 初始化 ---------------- */
  V.life = {
    init() {
      const r = rng(31337);
      st.deer = [
        { x: 240, dir: 1, speed: 5.5, pause: 0, frame: 0, clock: 0 },
        { x: 1040, dir: -1, speed: 4.5, pause: 3, frame: 0, clock: 0.3 },
      ];
      for (let i = 0; i < 11; i++) st.birds.push({ x: r() * 200, y: 30 + r() * 60, vx: 10 + r() * 6, vy: 0, ph: r() * 6 });
      for (let i = 0; i < 26; i++) st.fireflies.push({ x: r() * WW, wy: 8 + r() * 44, ph: r() * 6.28, sp: 0.3 + r() * 0.7 });
      for (let i = 0; i < 7; i++) st.butterflies.push({ x: r() * WW, wy: 10 + r() * 30, ph: r() * 6.28, sp: 0.5 + r() * 0.6 });
      for (let i = 0; i < 240; i++) st.rain.push({ x: r() * 900, y: r() * 500, v: 0.8 + r() * 0.5 });
      for (let i = 0; i < 170; i++) st.snow.push({ x: r() * 900, y: r() * 500, v: 0.6 + r() * 0.7, ph: r() * 6.28 });
      for (let i = 0; i < 18; i++) st.petals.push({ x: r() * 900, y: r() * 500, v: 0.6 + r() * 0.8, ph: r() * 6.28 });
      for (let i = 0; i < 24; i++) st.leaves.push({ x: r() * 900, y: r() * 500, v: 0.7 + r() * 0.8, ph: r() * 6.28 });
    },

    /* 在河岸上种一棵树：先长成幼苗，再长成小树，最后成材 */
    plant(S, wx) {
      wx = clamp(wx, 12, WW - 12);
      if (st.trees.length >= 28) st.trees.shift();
      st.trees.push({ x: wx, born: S.time, v: Math.floor(hash(Math.round(wx), 3, 11) * 3) });
    },

    launchLantern(S, wx, sy) {
      if (st.lanterns.length >= 26) st.lanterns.shift();
      st.lanterns.push({ x: wx, y: sy, vy: 6 + hash(Math.round(wx), 5, 3) * 3, ph: hash(Math.round(wx), 9, 5) * 6.28, life: 1 });
    },

    ripple(S, wx, sy) {
      if (st.ripples.length >= 24) st.ripples.shift();
      st.ripples.push({ x: wx, y: sy, r: 1, a: 1 });
    },

    jumpFish(S, wx) {
      if (st.fish.active) return;
      st.fish = { active: true, x: wx, t: 0, dir: hash(Math.round(wx), 2, 9) > 0.5 ? 1 : -1, y0: S.waterY + 26 };
    },

    /* ---------------- 每帧更新 ---------------- */
    update(S, dt) {
      const season = V.SEASONS[S.season];
      const night = V.skyState.night;

      for (const d of st.deer) {
        if (night > 0.6 || d.pause > 0) {
          d.pause -= dt;
          d.frame = 0;
          if (d.pause <= -6) d.pause = 0;
          continue;
        }
        d.x += d.dir * d.speed * dt;
        if (d.x < 60) { d.x = 60; d.dir = 1; }
        if (d.x > WW - 60) { d.x = WW - 60; d.dir = -1; }
        d.clock += dt;
        if (d.clock > 0.24) { d.clock = 0; d.frame ^= 1; }
        if (hash(Math.floor(S.time * 0.5), Math.round(d.x), 3) > 0.985) d.pause = 1.5 + hash(Math.round(d.x), 1, 2) * 2.5;
      }

      /* 鸟群：白天出门，天黑回巢 */
      const birdsOut = V.skyState.day > 0.35 && S.w.storm < 0.5;
      const cx = ((S.time * 9) % (S.W + 200)) - 100;
      const cy = birdsOut ? 30 + Math.sin(S.time * 0.3) * 14 : -60;
      for (const b of st.birds) {
        const tx = cx + Math.sin(b.ph + S.time * 0.2) * 26;
        const ty = cy + Math.cos(b.ph * 1.7 + S.time * 0.26) * 14;
        b.vx += (tx - b.x) * 0.9 * dt;
        b.vy += (ty - b.y) * 0.9 * dt;
        b.vx *= 0.96; b.vy *= 0.96;
        b.x += b.vx * dt * 4; b.y += b.vy * dt * 4;
      }

      for (const f of st.fireflies) {
        f.x += (noise1(S.time * 0.6 + f.ph, 71) - 0.5) * 26 * dt * f.sp;
        f.wy = clamp(f.wy + (noise1(S.time * 0.5 + f.ph * 2, 72) - 0.5) * 18 * dt, 6, 62);
        if (f.x < 0) f.x += WW; if (f.x > WW) f.x -= WW;
      }
      for (const b of st.butterflies) {
        b.x += (noise1(S.time * 0.8 + b.ph, 81) - 0.42) * 34 * dt * b.sp;
        b.wy = clamp(b.wy + (noise1(S.time * 0.7 + b.ph * 3, 82) - 0.5) * 22 * dt, 8, 46);
        if (b.x < 0) b.x += WW; if (b.x > WW) b.x -= WW;
      }

      /* 雨雪花瓣落叶：屏幕空间循环 */
      const wrapX = x => (x < 0 ? x + S.W : (x > S.W ? x - S.W : x));
      for (const p of st.rain) {
        p.y += 250 * p.v * dt; p.x -= (18 + S.wind * 34) * dt;
        if (p.y > S.H) { p.y = -6; p.x = hash(Math.round(p.x), Math.round(S.time * 60), 5) * S.W; }
        p.x = wrapX(p.x);
      }
      for (const p of st.snow) {
        p.y += 26 * p.v * dt; p.x += (Math.sin(S.time * 1.2 + p.ph) * 7 - S.wind * 10) * dt;
        if (p.y > S.H) { p.y = -4; p.x = hash(Math.round(p.x), Math.round(S.time * 60), 6) * S.W; }
        p.x = wrapX(p.x);
      }
      for (const p of st.petals) {
        p.y += 13 * p.v * dt; p.x += (Math.sin(S.time * 1.1 + p.ph) * 9 + S.wind * 14) * dt;
        if (p.y > S.H) { p.y = -4; p.x = hash(Math.round(p.x), Math.round(S.time * 60), 7) * S.W; }
        p.x = wrapX(p.x);
      }
      for (const p of st.leaves) {
        p.y += 17 * p.v * dt; p.x += (Math.sin(S.time * 0.9 + p.ph) * 12 + S.wind * 20) * dt;
        if (p.y > S.H) { p.y = -4; p.x = hash(Math.round(p.x), Math.round(S.time * 60), 8) * S.W; }
        p.x = wrapX(p.x);
      }

      /* 积雪：下雪时一列一列堆起来，晴了慢慢化 */
      const base = S.season === 3 ? 3 : 0;
      const rate = S.w.snow > 0.05 ? S.w.snow * 1.5 : -(S.w.rain > 0.2 ? 1.2 : 0.35);
      for (let x = 0; x < WW; x++) {
        const target = base + S.w.snow * 3;
        st.snowDepth[x] = clamp(st.snowDepth[x] + rate * dt, 0, 7);
        if (st.snowDepth[x] < target - 0.5) st.snowDepth[x] = Math.min(target, st.snowDepth[x] + 3 * dt);
      }

      /* 炊烟：冬天或夜里才生火 */
      st.smokeClock -= dt;
      if (st.smokeClock <= 0 && (S.season === 3 || night > 0.4)) {
        st.smokeClock = 0.45;
        const hs = V.features.houses[Math.floor(hash(Math.floor(S.time * 2), 4, 6) * V.features.houses.length)];
        st.smokes.push({ x: hs.px + hs.chimney.x, wy: V.LAYERS[2].maxH - 1 - (hs.py + hs.chimney.y), life: 1 });
        if (st.smokes.length > 40) st.smokes.shift();
      }
      for (const s of st.smokes) { s.wy += 7 * dt; s.x += (S.wind * 6 + 1) * dt; s.life -= dt * 0.32; }
      if (st.smokes.length && st.smokes[0].life <= 0) st.smokes.shift();

      /* 孔明灯 */
      for (const l of st.lanterns) {
        l.y -= l.vy * dt;
        l.x += Math.sin(S.time * 0.8 + l.ph) * 4 * dt + S.wind * 5 * dt;
        l.life -= dt * 0.022;
      }
      if (st.lanterns.length && (st.lanterns[0].y < -10 || st.lanterns[0].life <= 0)) st.lanterns.shift();

      /* 涟漪与飞鱼 */
      for (const r of st.ripples) { r.r += 13 * dt; r.a -= dt * 0.75; }
      if (st.ripples.length && st.ripples[0].a <= 0) st.ripples.shift();
      const f = st.fish;
      if (f.active) {
        f.t += dt;
        if (f.t > 1.15) {
          f.active = false;
          V.life.ripple(S, f.x + f.dir * 16, S.waterY + 30);
        }
      } else if (hash(Math.floor(S.time * 3), 1, 4) > 0.996 && V.skyState.day > 0.2) {
        V.life.jumpFish(S, S.camX + Math.random() * S.W);
      }

      /* 渔船慢慢漂 */
      st.boat.x += st.boat.dir * 2.2 * dt;
      if (st.boat.x < 120) st.boat.dir = 1;
      if (st.boat.x > WW - 160) st.boat.dir = -1;
    },

    /* ---------------- 画进地形（会被环境光照亮） ---------------- */
    drawTerrain(S, ctx) {
      /* 鹿 */
      for (const d of st.deer) {
        const x = Math.round(d.x - S.camX * 0.55);
        if (x < -14 || x > S.W + 14) continue;
        const ridge = V.ridges.near[clamp(Math.round(d.x), 0, WW - 1)];
        ctx.drawImage(deerFrames[d.frame], x - 6, Math.round(S.waterY - (ridge - 1) - 8));
      }
      /* 风车叶片 */
      const wm = V.features.windmill;
      const hx = Math.round(wm.x - S.camX * 0.55), hy = Math.round(S.waterY - wm.hubWy);
      if (hx > -20 && hx < S.W + 20) {
        const ang = S.time * 0.9 + 0.4;
        for (let b = 0; b < 4; b++) {
          const a = ang + b * Math.PI / 2;
          line(ctx, hx, hy, hx + Math.cos(a) * 10, hy + Math.sin(a) * 10, '#e6dfcc');
          ctx.fillStyle = '#cbbfa6';
          ctx.fillRect(Math.round(hx + Math.cos(a) * 6), Math.round(hy + Math.sin(a) * 6), 2, 2);
        }
        ctx.fillStyle = '#6e5039';
        ctx.fillRect(hx, hy, 1, 1);
      }
      /* 种下的树 */
      const set = treeSet(S.season);
      for (const t of st.trees) {
        const x = Math.round(t.x - S.camX);
        if (x < -20 || x > S.W + 20) continue;
        const age = S.time - t.born;
        const stage = age < 3 ? 0 : (age < 10 ? 1 : 2);
        const spr = set.stages[stage][t.v % 3];
        const ridge = V.ridges.front[clamp(Math.round(t.x), 0, WW - 1)] - 1;
        ctx.drawImage(spr.cv, x - (spr.w >> 1), Math.round(S.waterY - ridge - spr.base));
      }
      /* 积雪 */
      const snowRgb = hex('#f2f6fc');
      for (let sx = 0; sx < S.W; sx++) {
        const wx = Math.round(sx + S.camX);
        if (wx < 0 || wx >= WW) continue;
        const dep = st.snowDepth[wx];
        if (dep < 0.4) continue;
        const ridge = V.ridges.front[wx] - 1;
        const top = Math.round(dep);
        for (let k = 0; k < top; k++) {
          if (k === top - 1 && dep - top < 0.5 && V.dpick(sx, k, 0.5) === false) continue;
          ctx.fillStyle = css(snowRgb);
          ctx.fillRect(sx, Math.round(S.waterY - ridge - 1 - k), 1, 1);
        }
      }
    },

    /* ---------------- 自发光（画在光照之后、倒影之前） ---------------- */
    drawEmissive(S, ctx) {
      const night = V.skyState.night;
      const nearDef = V.LAYERS[2];
      for (const hs of V.features.houses) {
        const k = clamp((night - 0.16 - hash(hs.x, 1, 7) * 0.22) / 0.1, 0, 1);
        if (k <= 0) continue;
        const ox = Math.round(hs.px - S.camX * 0.55), oy = Math.round(S.waterY - nearDef.maxH + hs.py);
        for (const w of hs.windows) {
          const fl = 0.86 + 0.14 * Math.sin(S.time * 3.1 + hs.x + w.x);
          ctx.fillStyle = 'rgba(255,' + Math.round(198 * fl) + ',' + Math.round(112 * fl) + ',' + (0.96 * k).toFixed(3) + ')';
          ctx.fillRect(ox + w.x, oy + w.y, w.w, w.h);
        }
      }
    },

    /* ---------------- 光源表（给光照贴图用） ---------------- */
    lights(S) {
      const out = [];
      const night = V.skyState.night;
      const nearDef = V.LAYERS[2];
      for (const hs of V.features.houses) {
        const k = clamp((night - 0.16 - hash(hs.x, 1, 7) * 0.22) / 0.1, 0, 1);
        if (k <= 0) continue;
        out.push({
          x: hs.px + hs.w / 2 - S.camX * 0.55,
          y: S.waterY - nearDef.maxH + hs.py + hs.h * 0.62,
          r: 34, c: [255, 186, 104], a: 0.85 * k,
        });
      }
      /* 船灯 */
      const bx = st.boat.x - S.camX;
      out.push({ x: bx + 11, y: S.waterY + 16, r: 26, c: [255, 196, 120], a: 0.35 + 0.6 * night });
      /* 孔明灯 */
      for (const l of st.lanterns) {
        out.push({ x: l.x - S.camX, y: l.y, r: 20, c: [255, 170, 90], a: 0.9 * l.life });
      }
      /* 火萤 */
      const season = V.SEASONS[S.season];
      const amount = season.fireflies * night * (1 - S.w.rain);
      if (amount > 0.05) {
        for (const f of st.fireflies) {
          const blink = 0.5 + 0.5 * Math.sin(S.time * 2.2 + f.ph);
          if (blink * amount < 0.15) continue;
          out.push({ x: f.x - S.camX, y: S.waterY - f.wy, r: 6, c: [186, 255, 140], a: 0.75 * blink * amount });
        }
      }
      return out;
    },

    /* ---------------- 前景（画在倒影之后） ---------------- */
    drawFront(S, ctx) {
      const amb = V.skyState.ambient.map(v => v / 255);
      const tint = c => css(mul(c, amb));
      const night = V.skyState.night;

      /* 渔船 */
      const bx = Math.round(st.boat.x - S.camX);
      const by = Math.round(S.waterY + 22 + Math.sin(S.time * 1.3) * 0.7);
      if (bx > -20 && bx < S.W + 20) {
        ctx.fillStyle = tint(hex('#6b4f38')); ctx.fillRect(bx + 1, by, 12, 1);
        ctx.fillStyle = tint(hex('#4a3626')); ctx.fillRect(bx + 2, by + 1, 10, 1);
        ctx.fillRect(bx + 3, by + 2, 8, 1);
        ctx.fillStyle = tint(hex('#2f3a4a')); ctx.fillRect(bx + 5, by - 3, 2, 3);
        ctx.fillStyle = tint(hex('#d9b08c')); ctx.fillRect(bx + 5, by - 4, 2, 1);
        ctx.fillStyle = tint(hex('#c9a13a')); ctx.fillRect(bx + 4, by - 5, 4, 1);
        ctx.fillStyle = tint(hex('#3a2c22')); ctx.fillRect(bx + 11, by - 3, 1, 3);
        ctx.fillStyle = 'rgba(255,206,120,' + (0.55 + 0.45 * night).toFixed(2) + ')';
        ctx.fillRect(bx + 10, by - 5, 3, 2);
      }

      /* 涟漪 */
      for (const r of st.ripples) {
        const rx = r.x - S.camX;
        ctx.fillStyle = 'rgba(230,244,255,' + clamp(r.a * 0.7, 0, 0.7).toFixed(3) + ')';
        const steps = Math.max(8, Math.round(r.r * 4));
        for (let i = 0; i < steps; i++) {
          const a = (i / steps) * Math.PI * 2;
          ctx.fillRect(Math.round(rx + Math.cos(a) * r.r * 1.9), Math.round(r.y + Math.sin(a) * r.r * 0.42), 1, 1);
        }
      }

      /* 飞鱼 */
      const f = st.fish;
      if (f.active) {
        const p = f.t / 1.15;
        const fx = Math.round(f.x - S.camX + f.dir * 18 * p);
        const fy = Math.round(f.y0 - Math.sin(p * Math.PI) * 20);
        ctx.fillStyle = tint(hex('#3c5560'));
        ctx.fillRect(fx, fy, 4, 2);
        ctx.fillRect(fx + (f.dir > 0 ? -1 : 4), fy - 1, 1, 4);
        ctx.fillStyle = tint(hex('#9fc4cf'));
        ctx.fillRect(fx + 1, fy, 2, 1);
      }

      /* 炊烟 */
      for (const s of st.smokes) {
        const x = Math.round(s.x - S.camX * 0.55), y = Math.round(S.waterY - s.wy);
        ctx.fillStyle = 'rgba(214,214,220,' + clamp(s.life * 0.55, 0, 0.55).toFixed(3) + ')';
        ctx.fillRect(x, y, 2, 2);
      }

      /* 花瓣与落叶 */
      const season = V.SEASONS[S.season];
      if (S.season === 0) {
        for (let i = 0; i < st.petals.length; i++) {
          const p = st.petals[i];
          ctx.fillStyle = css(i % 3 ? season.accentRgb : season.accent2Rgb, 0.95);
          ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 1);
        }
      } else if (S.season === 2) {
        for (let i = 0; i < st.leaves.length; i++) {
          const p = st.leaves[i];
          ctx.fillStyle = css(i % 3 ? season.accentRgb : season.accent2Rgb, 0.92);
          ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 1);
        }
      }

      /* 蝴蝶 */
      if (V.skyState.day > 0.4 && (S.season === 0 || S.season === 1) && S.w.rain < 0.3) {
        for (const b of st.butterflies) {
          const x = Math.round(b.x - S.camX), y = Math.round(S.waterY - b.wy);
          if (x < -4 || x > S.W + 4) continue;
          const flap = Math.sin(S.time * 14 + b.ph) > 0;
          ctx.fillStyle = css(S.season === 0 ? season.accentRgb : hex('#fff3b0'));
          ctx.fillRect(x, y, 1, 1);
          ctx.fillRect(x - 1, y - (flap ? 1 : 0), 1, 1);
          ctx.fillRect(x + 1, y - (flap ? 1 : 0), 1, 1);
        }
      }

      /* 鸟群 */
      if (V.skyState.day > 0.25 && S.w.storm < 0.6) {
        const col = tint(hex('#2c3140'));
        for (const b of st.birds) {
          const x = Math.round(b.x), y = Math.round(b.y);
          if (y < -4 || y > S.waterY) continue;
          const flap = Math.sin(S.time * 9 + b.ph) > 0;
          ctx.fillStyle = col;
          ctx.fillRect(x, y, 1, 1);
          ctx.fillRect(x - 1, y - (flap ? 1 : 0), 1, 1);
          ctx.fillRect(x + 1, y - (flap ? 1 : 0), 1, 1);
          ctx.fillRect(x - 2, y - (flap ? 2 : -1), 1, 1);
          ctx.fillRect(x + 2, y - (flap ? 2 : -1), 1, 1);
        }
      }

      /* 火萤 */
      const amount = season.fireflies * night * (1 - S.w.rain);
      if (amount > 0.05) {
        for (const f of st.fireflies) {
          const blink = 0.5 + 0.5 * Math.sin(S.time * 2.2 + f.ph);
          if (blink * amount < 0.15) continue;
          const x = Math.round(f.x - S.camX), y = Math.round(S.waterY - f.wy);
          ctx.fillStyle = 'rgba(214,255,150,' + clamp(blink * amount, 0, 1).toFixed(3) + ')';
          ctx.fillRect(x, y, 1, 1);
        }
      }

      /* 孔明灯 */
      for (const l of st.lanterns) {
        const x = Math.round(l.x - S.camX), y = Math.round(l.y);
        const a = clamp(l.life * 1.4, 0, 1);
        ctx.fillStyle = 'rgba(255,196,110,' + a.toFixed(3) + ')';
        ctx.fillRect(x - 1, y, 3, 3);
        ctx.fillStyle = 'rgba(236,138,62,' + a.toFixed(3) + ')';
        ctx.fillRect(x - 1, y - 1, 3, 1);
        ctx.fillStyle = 'rgba(255,244,190,' + a.toFixed(3) + ')';
        ctx.fillRect(x, y + 3, 1, 1);
      }

      /* 雨与雪 */
      if (S.w.rain > 0.03) {
        const n = Math.round(st.rain.length * clamp(S.w.rain + S.w.storm * 0.4, 0, 1));
        ctx.fillStyle = 'rgba(206,224,255,0.42)';
        for (let i = 0; i < n; i++) {
          const p = st.rain[i];
          ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 3);
        }
      }
      if (S.w.snow > 0.03) {
        const n = Math.round(st.snow.length * clamp(S.w.snow, 0, 1));
        ctx.fillStyle = 'rgba(246,250,255,0.92)';
        for (let i = 0; i < n; i++) {
          const p = st.snow[i];
          ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
        }
      }
    },
  };
})();
