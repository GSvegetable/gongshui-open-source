/* 冷焰 · engine.js — 时间线、花瓣脱离/飞行/碰撞规避、主控花瓣（飞向观众后中心烧穿）、燃烧场推进、粒子发射 */
window.CF = window.CF || {};
(function (CF) {
  'use strict';
  var U = CF.U, M4 = CF.M4, clamp = U.clamp, smooth01 = U.smooth01, lerp = U.lerp;

  /* ================= 常量（调参都在这） ================= */
  var CYCLE = 22.6;
  var T0 = 3.4;                 /* 打开页面时：花已开好，马上开始第一片脱离 */
  var BLOOM_DUR = 1.45;
  var DET0 = 4.30, DET_STEP = 0.60;
  var ST_BASE = 15.45, ST_STEP = 0.028;
  var CORE_T0 = 18.70, CORE_CHAR_DUR = 1.60, CORE_SHRINK_DUR = 0.95;
  var SEPAL_OUT_T = CORE_T0 - 0.35, SEPAL_OUT_DUR = 1.35;
  var HERO_DIST = 2.35;          /* 主控花瓣停在离眼睛多远处 */
  var HERO_APPROACH = 0.80, HERO_PEEL = 0.08;
  var HERO_BURN_T = 0.78, HERO_BURN_DUR = 0.92;
  var HERO_EXIT_T = 1.55, HERO_END_T = 2.15;
  var HERO_R_TH = 0.420;         /* 洞的最大半径（uv 单位） */

  /* 花瓣编号：外轮 0-4（0 号正对镜头），中轮 5-9，内轮 10-14，最内 15-17 */
  var SCHEDULE = [
    { i: 0,  type: 'hero' },
    { i: 12, type: 'fly' },
    { i: 2,  type: 'fly' },
    { i: 6,  type: 'near' },
    { i: 10, type: 'fly' },
    { i: 4,  type: 'near' },
    { i: 16, type: 'fly' },
    { i: 8,  type: 'fly' },
    { i: 13, type: 'near' },
    { i: 3,  type: 'fly' },
    { i: 5,  type: 'fly' },
    { i: 14, type: 'fly' },
    { i: 15, type: 'fly' },
    { i: 7,  type: 'fly' },
    { i: 11, type: 'near' },
    { i: 1,  type: 'fly' },
    { i: 17, type: 'fly' },
    { i: 9,  type: 'fly' }
  ];

  /* 光照 / 相机常量 */
  var EYE_DIR = U.vnorm([0, 0.52, 0.86]);
  var EXIT_DIR = U.vnorm([0.82, 0.56, 0.10]);
  var BASE_ORIENT = M4.mul(M4.rotX(0.22), M4.mul(M4.rotZ(-0.05), M4.rotY(0.0)));

  /* ================= 状态 ================= */
  var gl = null, progs = null, cam = null, fx = null;
  var petals = [], sepals = [], stamens = [], core = null;
  var time = T0, lastCt = T0 % CYCLE;
  var flowerM = M4.ident();
  var coreM = M4.ident(), coreChar = 0;
  var stScale = 1, coreScale = 1, sepalScale = 1;
  var pointer = { x: 0, y: 0, vx: 0, vy: 0, has: false, lt: 0 };
  var rnd = U.mulberry32(20261230);

  var tmpP = [0, 0, 0], tmpN = [0, 0, 0], tmpW = [0, 0, 0], tmpD = [0, 0, 0], tmpC = [0, 0, 0], tmpS = [0, 0];

  /* ================= 工具 ================= */
  function bloomE(ct, gs) {
    var b = (ct - gs) / BLOOM_DUR;
    if (b <= 0) return 0;
    if (b >= 1) return 1;
    return Math.min(1.06, 1 - Math.pow(1 - b, 3) + 0.05 * Math.sin(Math.PI * b));
  }
  function attachedM(p, e) {
    var pitch = (1 - e) * 1.05, sc = 0.34 + 0.66 * e;
    return M4.mul(flowerM, M4.mul(M4.rotY(p.az), M4.mul(M4.translate(p.r0, p.y0, 0),
      M4.mul(M4.rotZ(pitch), M4.mul(M4.rotX(p.roll), M4.scale(sc))))));
  }
  function heroTarget() {
    /* 桌面机位（eye 到花心 5.10）下 HERO_DIST=2.35；竖屏/远机位按比例拉远，
       让主控花瓣在各屏幕上的角尺寸一致，不会在手机上糊满整屏 */
    var d0 = Math.hypot(cam.eye[0], cam.eye[1] - 0.5, cam.eye[2]);
    var hd = HERO_DIST * d0 / 5.10;
    return [cam.eye[0] - EYE_DIR[0] * hd, cam.eye[1] - EYE_DIR[1] * hd, cam.eye[2] - EYE_DIR[2] * hd];
  }
  function project(wp, out) {
    var m = cam.viewProj;
    var w = m[3] * wp[0] + m[7] * wp[1] + m[11] * wp[2] + m[15];
    if (w <= 0.02) return false;
    var x = (m[0] * wp[0] + m[4] * wp[1] + m[8] * wp[2] + m[12]) / w;
    var y = (m[1] * wp[0] + m[5] * wp[1] + m[9] * wp[2] + m[13]) / w;
    out[0] = (x * 0.5 + 0.5) * cam.W; out[1] = (0.5 - y * 0.5) * cam.H;
    return true;
  }
  function fieldAt(p, u, v) {
    var s = p.spot;
    if (p.spotOnly) return U.spotField(u, v, s[0], s[1], s[2]);
    return Math.min(U.burnField(u, v, p.seed), U.spotField(u, v, s[0], s[1], s[2]));
  }

  /* ================= 初始化 ================= */
  function init(opts) {
    gl = opts.gl; progs = opts.programs; cam = opts.cam; fx = opts.fx;
    rnd = U.mulberry32(20261230);
    var F = CF.Flower.build(gl);
    petals = F.petals; sepals = F.sepals; stamens = F.stamens; core = F.core;

    /* 几何完成后插入外轮 0 号的下沉一点，让主控花瓣在正前方恰好被看到 */
    for (var k = 0; k < petals.length; k++) {
      var p = petals[k];
      p.state = 0; p.age = 0; p.burn = 0; p.th = -9; p.spot = [0, 0, -1]; p.spotOnly = 0;
      p.type = 'stay'; p.detachAt = 1e9;
      p.m = null; p.pos = [0, 0, 0]; p.pos0 = [0, 0, 0]; p.vel = [0, 0, 0];
      p.R = null; p.q0 = null; p.heroQf = null; p.peel = 0.5; p.burnStart = 1e9; p.burnDur = 2; p.spotOn = false;
      p.accE = 0; p.accG = 0; p.accS = 0; p.accF = 0; p.burstA = false; p.burstB = false;
      p.angAxis = [0, 1, 0]; p.angVel = 0; p.spinAngle = 0; p.spinRate = 0;
      p.flutterAxis = [1, 0, 0]; p.flutterPhase = 0; p.flutterAmp = 0; p.flutterRate = 0;
      p.airPhase = rnd() * 6.283; p.peelDone = false; p.Rflight = null; p.peelR0 = null;
      p.bobPh = rnd() * 6.283; p.nearT = 0;
    }
    /* 脱落按花朵真实层次由外向内推进；每一轮内部仍随机，避免全花同时散开。 */
    var typeById = {};
    for (var ti = 0; ti < SCHEDULE.length; ti++) typeById[SCHEDULE[ti].i] = SCHEDULE[ti].type;
    var releaseGroups = [[1, 2, 3, 4], [5, 6, 7, 8, 9], [10, 11, 12, 13, 14], [15, 16, 17]];
    var schedule = [SCHEDULE[0]], nextDetach = DET0;
    for (var gi = 0; gi < releaseGroups.length; gi++) {
      var group = releaseGroups[gi].slice();
      for (var oi = group.length - 1; oi > 0; oi--) {
        var oj = Math.floor(rnd() * (oi + 1)), swap = group[oi];
        group[oi] = group[oj]; group[oj] = swap;
      }
      for (var gj = 0; gj < group.length; gj++) schedule.push({ i: group[gj], type: typeById[group[gj]] || 'fly' });
    }
    for (var s = 0; s < schedule.length; s++) {
      var e = schedule[s], pp = petals[e.i];
      pp.type = e.type; pp.detachAt = nextDetach;
      if (s > 0) {
        var gap = DET_STEP * (0.64 + rnd() * 0.90);
        if (s === 5 || s === 10 || s === 15) gap += 0.16 + rnd() * 0.22;
        nextDetach += gap;
      }
    }
    for (var j = 0; j < stamens.length; j++) {
      stamens[j].relAt = ST_BASE + j * ST_STEP + (rnd() - 0.5) * 0.05;
      stamens[j].state = 0; stamens[j].age = 0; stamens[j].sc = 1; stamens[j].m = null; stamens[j].acc = 0;
    }
    time = T0; lastCt = T0 % CYCLE;
    resetCycle();
  }

  function resetCycle() {
    rnd = U.mulberry32(20261230);
    coreAcc = 0; coreAccS = 0;
    for (var i = 0; i < petals.length; i++) {
      var p = petals[i];
      p.state = 0; p.age = 0; p.burn = 0; p.th = -9; p.spot[2] = -1; p.spotOnly = 0;
      p.burstA = false; p.burstB = false; p.accE = p.accG = p.accS = p.accF = 0;
      p.peelDone = false; p.Rflight = null; p.peelR0 = null; p.spinAngle = 0;
      p.burnStart = 1e9;
    }
    for (var j = 0; j < stamens.length; j++) { stamens[j].state = 0; stamens[j].age = 0; stamens[j].sc = 1; }
    if (fx) fx.clear();
  }

  /* ================= 粒子发射 ================= */
  function emitEmber(wp, vx, vy, vz, life, size, r, g, b, a, buoy, drag) {
    fx.spawn({ x: wp[0], y: wp[1], z: wp[2], vx: vx, vy: vy, vz: vz, life: life, size: size,
      r: r, g: g, b: b, a: a, buoy: buoy, drag: drag, turb: 1 });
  }

  /* 从一片花瓣的燃烧前沿上采样并喷出火星 / 冷焰 / 烟 / 灰片 */
  function emitFromPetal(p, dt) {
    if (p.th < -0.5) return;
    var hero = p.type === 'hero';
    var rate = hero ? 300 : (p.type === 'near' ? 190 : 250);
    p.accE += rate * dt;
    var guard = 0;
    while (p.accE >= 1 && guard++ < 24) {
      p.accE -= 1;
      var u = 0, v = 0, bd = 0, bestE = 1e9, bu = 0, bv = 0;
      for (var k = 0; k < 22; k++) {
        var tu = 0.03 + rnd() * 0.94, tv = (rnd() * 2 - 1) * 0.95;
        var tbd = p.th - fieldAt(p, tu, tv);
        var e = Math.abs(tbd - 0.008);
        if (e < bestE) { bestE = e; bu = tu; bv = tv; bd = tbd; }
        if (tbd > -0.010 && tbd < 0.024) break;
      }
      u = bu; v = bv;
      if (bestE > 0.06) continue;
      CF.Flower.geoPoint(p.geo, u, v, tmpP);
      U.xf(p.m, tmpP[0], tmpP[1], tmpP[2], tmpW);
      CF.Flower.geoNorm(p.geo, u, v, tmpN);
      U.xfDir(p.m, tmpN[0], tmpN[1], tmpN[2], tmpD);
      U.vnorm(tmpD);
      /* 初速：花瓣自身的速度（尾迹跟随）+ 法线 + 上扬 + 抖动 */
      var follow = hero ? 0.25 : (p.type === 'near' ? 0.15 : 0.88);
      var upk = 0.18 + rnd() * 0.30;
      var jx = (rnd() - 0.5) * 0.07, jy = (rnd() - 0.5) * 0.08, jz = (rnd() - 0.5) * 0.07;
      var nk = 0.04 + rnd() * 0.08;
      var vx = p.vel[0] * follow + tmpD[0] * nk + jx;
      var vy = p.vel[1] * follow + tmpD[1] * nk + upk + jy;
      var vz = p.vel[2] * follow + tmpD[2] * nk + jz;
      var hotMix = rnd();
      var life = 3.0 + rnd() * 2.6;
      var size = 0.013 + rnd() * 0.014;
      /* 亮度压低：冷蓝而不是白；粒子更大但更淡，边缘才柔 */
      emitEmber(tmpW,
        vx, vy, vz, life, size,
        lerp(0.20, 0.45, hotMix), lerp(0.42, 0.70, hotMix), lerp(0.88, 1.15, hotMix),
        0.20 + rnd() * 0.30, 0.20 + rnd() * 0.20, 0.16 + rnd() * 0.24);
    }

    /* 冷焰（柔和大光斑，更暗） */
    p.accG += (hero ? 26 : 20) * dt;
    while (p.accG >= 1) {
      p.accG -= 1;
      var ug = 0, vg = 0, bestG = 1e9;
      for (var k2 = 0; k2 < 10; k2++) {
        var tu2 = 0.03 + rnd() * 0.94, tv2 = (rnd() * 2 - 1) * 0.95;
        var tb2 = p.th - fieldAt(p, tu2, tv2);
        if (Math.abs(tb2 - 0.01) < bestG) { bestG = Math.abs(tb2 - 0.01); ug = tu2; vg = tv2; }
      }
      CF.Flower.geoPoint(p.geo, ug, vg, tmpP);
      U.xf(p.m, tmpP[0], tmpP[1], tmpP[2], tmpW);
      fx.spawn({ x: tmpW[0], y: tmpW[1], z: tmpW[2],
        vx: p.vel[0] * 0.3 + (rnd() - 0.5) * 0.08, vy: 0.30 + rnd() * 0.35, vz: p.vel[2] * 0.3 + (rnd() - 0.5) * 0.08,
        life: 0.35 + rnd() * 0.5, size: 0.055 + rnd() * 0.085,
        r: 0.11, g: 0.24, b: 0.58, a: 0.16 + rnd() * 0.10, buoy: 0.65, drag: 1.3, turb: 0.5 });
    }

    /* 烟（2D） */
    p.accS += (hero ? 9 : 6) * dt;
    while (p.accS >= 1) {
      p.accS -= 1;
      var us = 0, vs = 0, bds = 0, bestS = 1e9;
      for (var k3 = 0; k3 < 10; k3++) {
        var tu3 = 0.04 + rnd() * 0.92, tv3 = (rnd() * 2 - 1) * 0.9;
        var tb3 = p.th - fieldAt(p, tu3, tv3);
        if (Math.abs(tb3 - 0.02) < bestS) { bestS = Math.abs(tb3 - 0.02); us = tu3; vs = tv3; }
      }
      CF.Flower.geoPoint(p.geo, us, vs, tmpP);
      U.xf(p.m, tmpP[0], tmpP[1], tmpP[2], tmpW);
      if (project(tmpW, tmpS)) {
        fx.spawnSmoke(tmpS[0], tmpS[1], (15 + rnd() * 14) * cam.S, 1.8 + rnd() * 1.6, 0.045 + rnd() * 0.055,
          (rnd() - 0.5) * 14, -(10 + rnd() * 16));
      }
    }
    /* 灰片（2D） */
    p.accF += (hero ? 8 : 5) * dt;
    while (p.accF >= 1) {
      p.accF -= 1;
      var uf = 0, vf = 0, bestF = 1e9;
      for (var k4 = 0; k4 < 8; k4++) {
        var tu4 = 0.04 + rnd() * 0.92, tv4 = (rnd() * 2 - 1) * 0.9;
        var tb4 = p.th - fieldAt(p, tu4, tv4);
        if (Math.abs(tb4 - 0.035) < bestF) { bestF = Math.abs(tb4 - 0.035); uf = tu4; vf = tv4; }
      }
      CF.Flower.geoPoint(p.geo, uf, vf, tmpP);
      U.xf(p.m, tmpP[0], tmpP[1], tmpP[2], tmpW);
      if (project(tmpW, tmpS)) {
        fx.spawnFleck(tmpS[0], tmpS[1], p.vel[0] * 34 + (rnd() - 0.5) * 30, -16 - rnd() * 26,
          (3.4 + rnd() * 4.2) * cam.S, 1.2 + rnd() * 1.6, rnd() * 6.283, (rnd() - 0.5) * 5);
      }
    }
  }

  /* 一次小爆发 */
  function burst(p, n, speed) {
    for (var i = 0; i < n; i++) {
      var u = 0.05 + rnd() * 0.9, v = (rnd() * 2 - 1) * 0.9;
      CF.Flower.geoPoint(p.geo, u, v, tmpP);
      U.xf(p.m, tmpP[0], tmpP[1], tmpP[2], tmpW);
      CF.Flower.geoNorm(p.geo, u, v, tmpN);
      U.xfDir(p.m, tmpN[0], tmpN[1], tmpN[2], tmpD);
      U.vnorm(tmpD);
      var a = rnd() * 6.283, r = rnd() * 0.6 * speed;
      emitEmber(tmpW,
        p.vel[0] * 0.6 + Math.cos(a) * r + tmpD[0] * 0.25 * speed,
        p.vel[1] * 0.6 + 0.25 + rnd() * 0.55 * speed + tmpD[1] * 0.2 * speed,
        p.vel[2] * 0.6 + Math.sin(a) * r + tmpD[2] * 0.25 * speed,
        1.8 + rnd() * 2.4, 0.007 + rnd() * 0.010,
        0.32 + rnd() * 0.26, 0.60 + rnd() * 0.26, 1.00 + rnd() * 0.24,
        0.36 + rnd() * 0.34, 0.20 + rnd() * 0.18, 0.5 + rnd() * 0.35);
    }
  }

  /* ================= 花瓣：脱离与飞行 ================= */
  function release(p, ct) {
    xfPetal(p);
    p.pos0[0] = p.pos[0]; p.pos0[1] = p.pos[1]; p.pos0[2] = p.pos[2];
    p.q0 = U.quatFromM4(p.R);
    U.xf(flowerM, 0, 0.10, 0, tmpC);
    var rx = p.pos0[0] - tmpC[0], ry = 0.0, rz = p.pos0[2] - tmpC[2];
    var hl = Math.hypot(rx, rz) || 1;
    p.radH = [rx / hl, 0, rz / hl];
    p.tang = [p.radH[2], 0, -p.radH[0]];
    p.peelAxis = U.vnorm(U.vcross([0, 1, 0], p.radH));
    if (p.type === 'hero') {
      /* 目标姿态：瓣面法线朝向眼睛，瓣长方向略斜向上 */
      var tg = heroTarget();
      var n = U.vnorm([cam.eye[0] - tg[0], cam.eye[1] - tg[1], cam.eye[2] - tg[2]]);
      var upj = [0.16, 1.0, 0.0];
      var d = U.vdot(upj, n);
      var xa = U.vnorm([upj[0] - n[0] * d, upj[1] - n[1] * d, upj[2] - n[2] * d]);
      var za = U.vcross(xa, n);
      p.heroQf = U.quatFromM4(M4.fromBasis(xa, n, za));
      p.peel = HERO_PEEL;
      p.burnStart = HERO_BURN_T; p.burnDur = HERO_BURN_DUR;
      p.spot = [0.56, 0.02, 0]; p.spotOnly = 1;
    } else {
      if (p.type === 'fly') {
        var sp = 0.34 + rnd() * 0.24, up = 0.105 + rnd() * 0.105, tg2 = (rnd() - 0.5) * 0.16;
        p.vel = [p.radH[0] * sp + p.tang[0] * tg2, up, p.radH[2] * sp + p.tang[2] * tg2];
        p.peel = 0.28 + rnd() * 0.10;
        p.burnStart = 0.42 + rnd() * 1.10;
        p.burnDur = 1.65 + rnd() * 0.75;
      } else {
        var nearSp = 0.14 + rnd() * 0.10, nearTan = (rnd() - 0.5) * 0.08;
        p.vel = [p.radH[0] * nearSp + p.tang[0] * nearTan, 0.045 + rnd() * 0.045, p.radH[2] * nearSp + p.tang[2] * nearTan];
        p.peel = 0.30 + rnd() * 0.10;
        p.burnStart = 0.50 + rnd() * 0.55;
        p.burnDur = 1.8 + rnd() * 0.55;
      }
      var ax = [rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1];
      p.angAxis = U.vnorm(ax);
      p.angVel = 0;
      p.spinRate = (0.30 + rnd() * 0.55) * (rnd() < 0.5 ? -1 : 1);
      p.spinAngle = 0;
      p.flutterAxis = U.vnorm([rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1]);
      p.flutterPhase = rnd() * 6.283;
      p.flutterAmp = 0.10 + rnd() * 0.16;
      p.flutterRate = 2.0 + rnd() * 2.2;
      p.airPhase = rnd() * 6.283;
      p.peelDone = false;
      p.Rflight = null;
      p.peelR0 = M4.rot3(p.R);
      p.spotOn = (p.ring === 'outer' && p.type === 'fly');
      if (p.spotOn) {
        var su = 0.45 + rnd() * 0.22, sv = (rnd() * 2 - 1) * 0.35;
        p.spot = [su, sv, -1];
      } else {
        p.spot = [0, 0, -1];
      }
      p.spotOnly = 0;
    }
    p.age = 0; p.burn = 0; p.burstA = false; p.burstB = false;
    p.accE = p.accG = p.accS = p.accF = 0;
    p.state = 1;
  }

  /* 当前（附着或自由）姿态算出 model；附着时顺手存下 R 与 pos */
  function xfPetal(p) {
    var e = p.state === 0 ? bloomE(lastCt, p.gs) : 1;
    if (p.state === 0) {
      var M = attachedM(p, e);
      p.m = M;
      p.R = M4.rot3(M);
      U.xf(M, p.cent[0], p.cent[1], p.cent[2], p.pos);
    }
  }

  function stepPetal(p, dt, ct) {
    if (p.type === 'hero') { stepHero(p, dt); return; }
    p.age += dt;
    var peel = p.peel;
    if (p.age < peel) {
      var k = p.age / peel, e = k * k * (3 - 2 * k);
      var radOut = p.type === 'near' ? 0.075 : 0.095, upOut = p.type === 'near' ? 0.045 : 0.065;
      p.pos[0] = p.pos0[0] + p.radH[0] * radOut * e;
      p.pos[1] = p.pos0[1] + upOut * e;
      p.pos[2] = p.pos0[2] + p.radH[2] * radOut * e;
      p.R = M4.mul(M4.axisAngle(p.peelAxis[0], p.peelAxis[1], p.peelAxis[2], -0.18 * e), p.peelR0);
    } else {
      /* 薄花瓣的低惯性飞行：弱风持续改变方向，阻力让速度逐渐收敛，重力最终接管。 */
      if (!p.peelDone) { p.Rflight = M4.rot3(p.R); p.peelDone = true; }
      var freeAge = Math.max(0, p.age - peel);
      var liftFade = Math.exp(-freeAge * 1.05);
      var sharedGust = Math.sin(time * 0.34 + 0.7) * 0.62 + Math.sin(time * 0.13 + 2.1) * 0.28;\n      var windX = 0.013 * sharedGust + 0.006 * Math.sin(p.pos[1] * 2.4 + p.airPhase);
      var windZ = 0.010 * Math.cos(time * 0.26 + 0.9) + 0.006 * Math.sin(p.pos[0] * 2.1 - p.airPhase);
      var gravity = p.type === 'fly' ? 0.43 : 0.40;
      var buoyancy = (p.type === 'fly' ? 0.105 : 0.065) * liftFade;
      var flutterLift = Math.max(0, Math.sin(freeAge * p.flutterRate + p.flutterPhase)) * p.flutterAmp * 0.10;
      p.vel[0] += windX * dt;
      p.vel[1] += (buoyancy + flutterLift - gravity) * dt;
      p.vel[2] += windZ * dt;
      var speed = Math.hypot(p.vel[0], p.vel[1], p.vel[2]);
      var drag = Math.exp(-(0.62 + Math.min(0.72, speed * 0.42)) * dt);
      p.vel[0] *= drag; p.vel[1] *= drag; p.vel[2] *= drag;
      p.pos[0] += p.vel[0] * dt; p.pos[1] += p.vel[1] * dt; p.pos[2] += p.vel[2] * dt;
      /* 不是持续自旋：一次缓慢翻面叠加不规则的轻微扑动。 */
      p.spinRate *= Math.exp(-0.72 * dt);
      p.spinAngle += p.spinRate * dt;
      var spin = M4.axisAngle(p.angAxis[0], p.angAxis[1], p.angAxis[2], p.spinAngle);
      var flutterAngle = Math.sin(freeAge * p.flutterRate + p.flutterPhase) * p.flutterAmp * Math.exp(-freeAge * 0.10);
      var flutter = M4.axisAngle(p.flutterAxis[0], p.flutterAxis[1], p.flutterAxis[2], flutterAngle);
      p.R = M4.mul(flutter, M4.mul(spin, p.Rflight));
    }
    p.m = M4.mul(M4.translate(p.pos[0], p.pos[1], p.pos[2]), M4.mul(p.R, M4.translate(-p.cent[0], -p.cent[1], -p.cent[2])));
  }

  function stepHero(p, dt) {
    p.age += dt;
    var t = p.age;
    var tg = heroTarget();
    var kApp = U.easeInOutCubic(clamp((t - HERO_PEEL) / HERO_APPROACH, 0, 1));
    var arc = Math.sin(Math.PI * kApp) * 0.16;
    var px = lerp(p.pos0[0], tg[0], kApp);
    var py = lerp(p.pos0[1], tg[1], kApp) + arc;
    var pz = lerp(p.pos0[2], tg[2], kApp);
    var kHold = U.smooth01(clamp((t - 0.85) / 0.70, 0, 1));
    px -= EYE_DIR[0] * 0.09 * kHold; py -= EYE_DIR[1] * 0.09 * kHold; pz -= EYE_DIR[2] * 0.09 * kHold;
    var te = t - HERO_EXIT_T;
    if (te > 0) {
      var e2 = 1.25 * te * te + 0.40 * te;
      px += EXIT_DIR[0] * e2; py += EXIT_DIR[1] * e2; pz += EXIT_DIR[2] * e2;
    }
    p.pos[0] = px; p.pos[1] = py; p.pos[2] = pz;
    p.vel[0] = 0; p.vel[1] = 0; p.vel[2] = 0;
    if (te > 0) {
      var vx = EXIT_DIR[0] * (0.40 + 2.5 * te), vy = EXIT_DIR[1] * (0.40 + 2.5 * te), vz = EXIT_DIR[2] * (0.40 + 2.5 * te);
      p.vel[0] = vx; p.vel[1] = vy; p.vel[2] = vz;
    }
    var kq = U.easeInOutCubic(clamp((t - 0.04) / 0.95, 0, 1));
    var q = p.heroQf ? U.quatSlerp(p.q0, p.heroQf, kq) : p.q0;
    var R = U.quatToM4(q);
    var roll = 0.10 * Math.sin(t * 2.1 + p.seed * 6.0) * kq;
    if (Math.abs(roll) > 1e-4) R = M4.mul(R, M4.rotY(roll));
    p.R = R;
    p.m = M4.mul(M4.translate(px, py, pz), M4.mul(R, M4.translate(-p.cent[0], -p.cent[1], -p.cent[2])));
    /* 烧穿：中心圆形前沿 */
    if (t < HERO_BURN_T) { p.th = -0.03; p.burn = 0; }
    else {
      p.burn = clamp((t - HERO_BURN_T) / HERO_BURN_DUR, 0, 1);
      p.th = -0.02 + HERO_R_TH * Math.pow(p.burn, 0.92);
    }
    if (t >= HERO_END_T) p.state = 2;
  }

  function burnStep(p, dt) {
    if (p.type === 'hero') return;
    if (p.age < p.burnStart) { p.th = -9; p.burn = 0; return; }
    p.burn = clamp((p.age - p.burnStart) / p.burnDur, 0, 1);
    p.th = -0.45 + 1.92 * Math.pow(p.burn, 1.10);
    if (p.spotOn) p.spot[2] = p.burn > 0.40 ? 0.145 * smooth01((p.burn - 0.40) / 0.60) : -1;
    if (p.burn >= 1) p.state = 2;
  }

  /* 飞行中的花瓣互相让位，也不许穿过花身 */
  function syncFreePetalModel(p) {
    p.m = M4.mul(M4.translate(p.pos[0], p.pos[1], p.pos[2]),
      M4.mul(p.R, M4.translate(-p.cent[0], -p.cent[1], -p.cent[2])));
  }

  function resolveCollisions(dt) {
    var i, j;
    U.xf(flowerM, 0, 0.20, 0, tmpC);
    for (i = 0; i < petals.length; i++) {
      var p = petals[i];
      if (p.state !== 1 || p.age < p.peel * 0.9) continue;
      var dx = p.pos[0] - tmpC[0], dy = p.pos[1] - tmpC[1], dz = p.pos[2] - tmpC[2];
      var hr = Math.hypot(dx, dz);
      if (dy < 0.50 && hr < 1.20) {
        var push = (1.20 - hr) * (1 - Math.exp(-8 * dt));
        if (hr > 1e-4) {
          p.pos[0] += dx / hr * push; p.pos[2] += dz / hr * push;
          var vn = p.vel[0] * dx / hr + p.vel[2] * dz / hr;
          if (vn < 0) { p.vel[0] -= vn * dx / hr; p.vel[2] -= vn * dz / hr; }
        } else { p.pos[0] += 0.05; }
      }
    }
    var minD = 0.98, segD = 0.46;
    var SA = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], SB = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    var US = [0.24, 0.58, 0.90];
    for (i = 0; i < petals.length; i++) {
      var a = petals[i];
      if (a.state !== 1 || a.age < 0.45 || a.type === 'hero') continue;
      for (j = i + 1; j < petals.length; j++) {
        var b = petals[j];
        if (b.state !== 1 || b.age < 0.45 || b.type === 'hero') continue;
        var ex = b.pos[0] - a.pos[0], ey = b.pos[1] - a.pos[1], ez = b.pos[2] - a.pos[2];
        var d = Math.hypot(ex, ey, ez);
        if (d < minD && d > 1e-4) {
          var f = (minD - d) * 0.5, ux = ex / d, uy = ey / d, uz = ez / d;
          a.pos[0] -= ux * f; a.pos[1] -= uy * f; a.pos[2] -= uz * f;
          b.pos[0] += ux * f; b.pos[1] += uy * f; b.pos[2] += uz * f;
          var rel = (b.vel[0] - a.vel[0]) * ux + (b.vel[1] - a.vel[1]) * uy + (b.vel[2] - a.vel[2]) * uz;
          if (rel < 0) {
            a.vel[0] += ux * rel * 0.5; a.vel[1] += uy * rel * 0.5; a.vel[2] += uz * rel * 0.5;
            b.vel[0] -= ux * rel * 0.5; b.vel[1] -= uy * rel * 0.5; b.vel[2] -= uz * rel * 0.5;
          }
        }
        syncFreePetalModel(a); syncFreePetalModel(b);
        /* 沿瓣长取三个点，抓「两片交叉穿过」式的穿插 */
        var qa, qb, md = 1e9, bi = 0, bj = 0;
        for (qa = 0; qa < 3; qa++) {
          CF.Flower.geoPoint(a.geo, US[qa], 0, tmpP);
          U.xf(a.m, tmpP[0], tmpP[1], tmpP[2], SA[qa]);
        }
        for (qb = 0; qb < 3; qb++) {
          CF.Flower.geoPoint(b.geo, US[qb], 0, tmpP);
          U.xf(b.m, tmpP[0], tmpP[1], tmpP[2], SB[qb]);
        }
        for (qa = 0; qa < 3; qa++) for (qb = 0; qb < 3; qb++) {
          var sx = SA[qa][0] - SB[qb][0], sy = SA[qa][1] - SB[qb][1], sz = SA[qa][2] - SB[qb][2];
          var sd2 = sx * sx + sy * sy + sz * sz;
          if (sd2 < md) { md = sd2; bi = qa; bj = qb; }
        }
        if (md < segD * segD && md > 1e-8) {
          var sd = Math.sqrt(md), f2 = (segD - sd) * 0.35;
          var gx = (SA[bi][0] - SB[bj][0]) / sd, gy = (SA[bi][1] - SB[bj][1]) / sd, gz = (SA[bi][2] - SB[bj][2]) / sd;
          a.pos[0] += gx * f2; a.pos[1] += gy * f2; a.pos[2] += gz * f2;
          b.pos[0] -= gx * f2; b.pos[1] -= gy * f2; b.pos[2] -= gz * f2;
          syncFreePetalModel(a); syncFreePetalModel(b);
          var vr = (b.vel[0] - a.vel[0]) * gx + (b.vel[1] - a.vel[1]) * gy + (b.vel[2] - a.vel[2]) * gz;
          if (vr < 0) {
            a.vel[0] += gx * vr * 0.5; a.vel[1] += gy * vr * 0.5; a.vel[2] += gz * vr * 0.5;
            b.vel[0] -= gx * vr * 0.5; b.vel[1] -= gy * vr * 0.5; b.vel[2] -= gz * vr * 0.5;
          }
        }
      }
    }
    for (i = 0; i < petals.length; i++) if (petals[i].state === 1 && petals[i].type !== 'hero') syncFreePetalModel(petals[i]);
  }

  /* ================= 雄蕊 ================= */
  function stepStamens(dt, ct) {
    stScale = U.easeOutCubic(clamp((ct - 0.55) / 1.0, 0, 1));
    for (var j = 0; j < stamens.length; j++) {
      var s = stamens[j];
      if (s.state === 2) continue;
      if (s.state === 0) {
        if (ct >= s.relAt) {
          s.state = 1; s.age = 0;
          U.xf(flowerM, s.base[0], s.base[1], s.base[2], s.pos0);
          s.rot0 = M4.rot3(flowerM);
          U.xf(flowerM, 0, 0.14, 0, tmpC);
          var rx = s.pos0[0] - tmpC[0], ry = s.pos0[1] - tmpC[1], rz = s.pos0[2] - tmpC[2];
          var rl = Math.hypot(rx, ry, rz) || 1; rx /= rl; ry /= rl; rz /= rl;
          s.vel = [rx * 0.06 + (rnd() - 0.5) * 0.05, -0.05 - rnd() * 0.05, rz * 0.06 + (rnd() - 0.5) * 0.05];
          s.axis = U.vnorm([rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1]);
          s.w = 0.45 + rnd() * 0.75;
          s.rotAngle = 0;
          s.fallT = 0.35 + rnd() * 0.45;
          s.acc = 0;
        } else {
          s.m = M4.mul(flowerM, M4.mul(M4.translate(s.base[0], s.base[1], s.base[2]),
            M4.mul(M4.scale(Math.max(stScale, 0.001)), M4.translate(-s.base[0], -s.base[1], -s.base[2]))));
        }
      }
      if (s.state === 1) {
        s.age += dt;
        var t = s.age;
        s.pos0[0] += s.vel[0] * dt; s.pos0[1] += s.vel[1] * dt; s.pos0[2] += s.vel[2] * dt;
        s.vel[1] -= 0.42 * dt;
        var k = clamp((s.age - s.fallT) / 0.72, 0, 1);
        s.sc = 1 - smooth01(k);
        s.rotAngle += s.w * dt;
        s.w *= Math.exp(-1.35 * dt);
        var Rm = M4.mul(M4.axisAngle(s.axis[0], s.axis[1], s.axis[2], s.rotAngle), s.rot0);
        s.m = M4.mul(M4.translate(s.pos0[0], s.pos0[1], s.pos0[2]),
          M4.mul(Rm, M4.mul(M4.scale(Math.max(s.sc, 0.001)), M4.translate(-s.base[0], -s.base[1], -s.base[2]))));
        if (k > 0.1) {
          s.acc += 22 * dt;
          while (s.acc >= 1) {
            s.acc -= 1;
            tmpW[0] = s.pos0[0] + (rnd() - 0.5) * 0.08; tmpW[1] = s.pos0[1] + (rnd() - 0.5) * 0.08; tmpW[2] = s.pos0[2] + (rnd() - 0.5) * 0.08;
            emitEmber(tmpW, (rnd() - 0.5) * 0.25 + s.vel[0], 0.15 + rnd() * 0.35, (rnd() - 0.5) * 0.25 + s.vel[2],
              1.1 + rnd() * 1.3, 0.0045 + rnd() * 0.004,
              0.30 + rnd() * 0.2, 0.52 + rnd() * 0.2, 0.95 + rnd() * 0.2, 0.38 + rnd() * 0.3, 0.18, 0.7);
          }
        }
        if (k >= 1) s.state = 2;
      }
    }
  }

  /* ================= 花心 & 萼片 ================= */
  function stepCore(dt, ct) {
    var e = U.easeOutCubic(clamp((ct - 0.10) / 0.9, 0, 1));
    var out = smooth01(clamp((ct - (CORE_T0 + CORE_CHAR_DUR - 0.2)) / CORE_SHRINK_DUR, 0, 1));
    coreScale = Math.max(0.0001, e * (1 - out));
    coreM = M4.mul(flowerM, M4.scale(coreScale));
    coreChar = smooth01(clamp((ct - CORE_T0) / CORE_CHAR_DUR, 0, 1));
    /* 烧花心时的火星 */
    if (coreChar > 0.02 && coreScale > 0.02) {
      coreAcc += 130 * dt;
      var g = 0;
      while (coreAcc >= 1 && g++ < 10) {
        coreAcc -= 1;
        var a = rnd() * 6.283, r = 0.02 + rnd() * 0.13;
        tmpP[0] = Math.cos(a) * r; tmpP[1] = 0.10 + rnd() * 0.18; tmpP[2] = Math.sin(a) * r;
        U.xf(flowerM, tmpP[0], tmpP[1], tmpP[2], tmpW);
        emitEmber(tmpW, Math.cos(a) * (0.05 + rnd() * 0.12), 0.28 + rnd() * 0.5, Math.sin(a) * (0.05 + rnd() * 0.12),
          1.4 + rnd() * 1.6, 0.0045 + rnd() * 0.006,
          0.32 + rnd() * 0.25, 0.55 + rnd() * 0.25, 0.95 + rnd() * 0.3, 0.42 + rnd() * 0.35, 0.22, 0.65);
      }
      coreAccS += 10 * dt;
      while (coreAccS >= 1) {
        coreAccS -= 1;
        var a2 = rnd() * 6.283, r2 = 0.03 + rnd() * 0.10;
        tmpP[0] = Math.cos(a2) * r2; tmpP[1] = 0.14 + rnd() * 0.1; tmpP[2] = Math.sin(a2) * r2;
        U.xf(flowerM, tmpP[0], tmpP[1], tmpP[2], tmpW);
        if (project(tmpW, tmpS)) fx.spawnSmoke(tmpS[0], tmpS[1], (14 + rnd() * 14) * cam.S, 1.6 + rnd() * 1.4, 0.04 + rnd() * 0.05, (rnd() - 0.5) * 12, -(8 + rnd() * 14));
      }
    }
    sepalScale = Math.max(0.0001, e * (1 - smooth01(clamp((ct - SEPAL_OUT_T) / SEPAL_OUT_DUR, 0, 1))));
  }
  var coreAcc = 0, coreAccS = 0;

  /* ================= 主循环的一步 ================= */
  function sim(dt) {
    time += dt;
    var ct = time % CYCLE;
    if (ct < lastCt - 0.001) { resetCycle(); }
    lastCt = ct;

    /* 花整体的轻微摆动 */
    var sx = Math.sin(time * 0.31) * 0.020, sy = Math.sin(time * 0.19 + 1.3) * 0.045, sz = Math.sin(time * 0.23 + 0.7) * 0.016;
    flowerM = M4.mul(BASE_ORIENT, M4.mul(M4.rotX(sx), M4.mul(M4.rotY(sy), M4.rotZ(sz))));

    stepCore(dt, ct);
    stepStamens(dt, ct);

    for (var i = 0; i < petals.length; i++) {
      var p = petals[i];
      if (p.state === 2) continue;
      if (p.state === 0) {
        xfPetal(p);
        if (ct >= p.detachAt) release(p, ct);
      }
      if (p.state === 1) {
        stepPetal(p, dt, ct);
        burnStep(p, dt);
        /* 爆发 */
        if (p.style !== 'x') { }
        if (!p.burstA && p.burn > 0.03) { p.burstA = true; burst(p, p.type === 'hero' ? 26 : 16, 1.0); }
        if (!p.burstB && p.burn > 0.58) { p.burstB = true; burst(p, p.type === 'hero' ? 32 : 14, 1.15); }
        emitFromPetal(p, dt);
      }
    }
    resolveCollisions(dt);
    fx.step(dt, time, cam, pointer);
  }

  /* ================= 绘制 ================= */
  function bindPetal(mesh) {
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buf);
    gl.enableVertexAttribArray(progs.petal.aPos); gl.vertexAttribPointer(progs.petal.aPos, 3, gl.FLOAT, false, 36, 0);
    gl.enableVertexAttribArray(progs.petal.aNor); gl.vertexAttribPointer(progs.petal.aNor, 3, gl.FLOAT, false, 36, 12);
    gl.enableVertexAttribArray(progs.petal.aUv); gl.vertexAttribPointer(progs.petal.aUv, 2, gl.FLOAT, false, 36, 24);
    gl.enableVertexAttribArray(progs.petal.aAO); gl.vertexAttribPointer(progs.petal.aAO, 1, gl.FLOAT, false, 36, 32);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.ib);
    gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
  }
  function bindSolid(mesh) {
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buf);
    gl.enableVertexAttribArray(progs.solid.aPos); gl.vertexAttribPointer(progs.solid.aPos, 3, gl.FLOAT, false, 36, 0);
    gl.enableVertexAttribArray(progs.solid.aNor); gl.vertexAttribPointer(progs.solid.aNor, 3, gl.FLOAT, false, 36, 12);
    gl.enableVertexAttribArray(progs.solid.aCol); gl.vertexAttribPointer(progs.solid.aCol, 3, gl.FLOAT, false, 36, 24);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.ib);
    gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
  }
  function drawPetal(p, th, spotOnly, spot, tint) {
    gl.uniformMatrix4fv(progs.petal.u.uModel, false, p.m);
    gl.uniform1f(progs.petal.u.uSeed, p.seed);
    gl.uniform1f(progs.petal.u.uTh, th);
    gl.uniform1f(progs.petal.u.uSpotOnly, spotOnly);
    gl.uniform3f(progs.petal.u.uSpot, spot[0], spot[1], spot[2]);
    gl.uniform3f(progs.petal.u.uTint, tint[0], tint[1], tint[2]);
    /* 背壳先画、正面后画；深度测试自动保留朝向相机的那一层。 */
    if (p.geo.backMesh) bindPetal(p.geo.backMesh);
    bindPetal(p.geo.mesh);
    /* 两层薄壳由细侧壁闭合；燃烧场同步切穿三者。 */
    if (p.geo.sideMesh) bindPetal(p.geo.sideMesh);
    void p;
  }

  function draw() {
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.disable(gl.CULL_FACE);
    gl.clearColor(0.008, 0.012, 0.024, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    /* 背景 */
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.disable(gl.BLEND);
    gl.useProgram(progs.bg.p);
    gl.bindBuffer(gl.ARRAY_BUFFER, progs.bg.buf);
    gl.enableVertexAttribArray(progs.bg.aPos);
    gl.vertexAttribPointer(progs.bg.aPos, 2, gl.FLOAT, false, 0, 0);
    gl.uniform1f(progs.bg.u.uAspect, cam.W / cam.H);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    /* 不透明：花心 / 雄蕊 / 花瓣 / 萼片 */
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND);
    gl.depthFunc(gl.LEQUAL);

    gl.useProgram(progs.solid.p);
    gl.uniformMatrix4fv(progs.solid.u.uViewProj, false, cam.viewProj);
    gl.uniform3f(progs.solid.u.uEye, cam.eye[0], cam.eye[1], cam.eye[2]);
    gl.uniform1f(progs.solid.u.uTime, time);
    if (coreScale > 0.002) {
      gl.uniform1f(progs.solid.u.uChar, coreChar);
      gl.uniformMatrix4fv(progs.solid.u.uModel, false, coreM);
      bindSolid(core.mesh);
    }
    gl.uniform1f(progs.solid.u.uChar, 0);
    for (var j = 0; j < stamens.length; j++) {
      var s = stamens[j];
      if (s.state === 2 || !s.m) continue;
      gl.uniformMatrix4fv(progs.solid.u.uModel, false, s.m);
      bindSolid(s.mesh);
    }

    gl.useProgram(progs.petal.p);
    gl.uniformMatrix4fv(progs.petal.u.uViewProj, false, cam.viewProj);
    gl.uniform3f(progs.petal.u.uEye, cam.eye[0], cam.eye[1], cam.eye[2]);
    gl.uniform1f(progs.petal.u.uTime, time);
    /* 萼片 */
    if (sepalScale > 0.004) {
      for (var q = 0; q < sepals.length; q++) {
        var sp = sepals[q];
        var sm = M4.mul(flowerM, M4.mul(M4.rotY(sp.az), M4.mul(M4.translate(sp.r0, sp.y0, 0),
          M4.mul(M4.rotX(sp.roll), M4.scale(sepalScale)))));
        gl.uniformMatrix4fv(progs.petal.u.uModel, false, sm);
        gl.uniform1f(progs.petal.u.uSeed, sp.seed);
        gl.uniform1f(progs.petal.u.uTh, -9);
        gl.uniform1f(progs.petal.u.uSpotOnly, 0);
        gl.uniform3f(progs.petal.u.uSpot, 0, 0, -1);
        gl.uniform3f(progs.petal.u.uTint, sp.tint[0], sp.tint[1], sp.tint[2]);
        bindPetal(sp.geo.mesh);
      }
    }
    /* 花瓣 */
    for (var i = 0; i < petals.length; i++) {
      var p = petals[i];
      if (p.state === 2 || !p.m) continue;
      drawPetal(p, p.th, p.spotOnly, p.spot, p.tint);
    }

    /* 发光粒子 */
    fx.drawPoints(progs.point, cam);
  }

  /* ================= 交互 ================= */
  function onPointerMove(e) {
    var now = (typeof performance !== 'undefined' ? performance.now() : Date.now());
    var x = e.clientX, y = e.clientY;
    if (pointer.has) {
      var dtm = Math.max((now - pointer.lt) / 1000, 0.002);
      var ivx = (x - pointer.x) / dtm, ivy = (y - pointer.y) / dtm;
      pointer.vx = clamp(pointer.vx * 0.55 + ivx * 0.45, -2600, 2600);
      pointer.vy = clamp(pointer.vy * 0.55 + ivy * 0.45, -2600, 2600);
    }
    pointer.x = x; pointer.y = y; pointer.has = true; pointer.lt = now;
  }
  function onPointerDown(e) {
    pointer.x = e.clientX; pointer.y = e.clientY; pointer.has = true; pointer.lt = (typeof performance !== 'undefined' ? performance.now() : Date.now());
    /* 点亮离手指最近的、还没着火的附着花瓣 */
    var best = null, bd = 1e9;
    for (var i = 0; i < petals.length; i++) {
      var p = petals[i];
      if (p.state !== 0) continue;
      if (project(p.pos, tmpS)) {
        var d = Math.hypot(tmpS[0] - pointer.x, tmpS[1] - pointer.y);
        if (d < bd) { bd = d; best = p; }
      }
    }
    if (best && bd < 150 * cam.S && lastCt < best.detachAt) {
      best.detachAt = lastCt;     /* 立刻开始脱离 */
    } else {
      /* 没点中花瓣：在指尖撒一把火星 */
      var wpp = 2 * cam.tanHalf * 4.4 / cam.H;
      var wx = (pointer.x - cam.W * 0.5) * wpp, wy = (cam.H * 0.5 - pointer.y) * wpp + 0.45;
      for (var k = 0; k < 18; k++) {
        var a = rnd() * 6.283, sp = 0.05 + rnd() * 0.22;
        emitEmber([wx + (rnd() - 0.5) * 0.1, wy + (rnd() - 0.5) * 0.1, 0.5], Math.cos(a) * sp, Math.sin(a) * sp * 0.6 + 0.15, (rnd() - 0.5) * 0.1,
          1.0 + rnd() * 1.4, 0.005 + rnd() * 0.006, 0.35, 0.6, 1.05, 0.5 + rnd() * 0.3, 0.2, 0.7);
      }
    }
  }
  function onKey(e) {
    if (e.key === 'r' || e.key === 'R') { time = 0; lastCt = 0; resetCycle(); }
  }
  function attach() {
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('keydown', onKey);
  }

  CF.Engine = {
    init: init, sim: sim, draw: draw, attach: attach,
    CYCLE: CYCLE,
    state: function () { return { time: time, ct: lastCt, petals: petals, stamens: stamens, fx: fx }; }
  };
})(window.CF);
