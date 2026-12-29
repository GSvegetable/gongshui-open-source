/* 冷焰 · flower.js — 花瓣参数化曲面、雄蕊、雌蕊花心、萼片：全部是运行时算出来的网格 */
window.CF = window.CF || {};
(function (CF) {
  'use strict';
  var U = CF.U, M4 = CF.M4;

  /* ================= 花瓣网格 ================= */
  /* 局部坐标：+X 沿瓣长（从基部往外），+Y 为瓣面法线方向，+Z 为瓣宽方向。
     中心线在 XY 平面里按 theta(u) = theta0 - curl * u^curlPow 弯出去；
     横截面用宽度轮廓 w(u) 收出瓣形，再叠杯状 (cup)、褶边 (ruffle)、中脉凹槽 (crease) 与扭转 (twist)。 */
  /* 花瓣轮廓参数：
     ut      最宽处（占瓣长比例，0.6~0.7 像山茶/月季）
     cw      花爪半宽（相对最宽处；小 = 基部收得细）
     tip     瓣尖收束：1=圆钝，>1=更尖
     notch   瓣尖中央缺口深度（u 单位）
     skew    左右不对称（把中轴推斜）
     margin  瓣缘在瓣尖段向后卷
     recurve 瓣尖整体外翻（负值内扣） */
  function buildPetal(o) {
    var SU = o.SU || 48, SV = o.SV || 20;
    var ut = o.ut == null ? 0.68 : o.ut;
    var cw = o.cw == null ? 0.14 : o.cw;
    var notch = o.notch == null ? 0.022 : o.notch;
    var skew = o.skew || 0;
    var margin = o.margin || 0;
    var recurve = o.recurve || 0;
    var tip = o.tip == null ? 1 : o.tip;
    var i, j;

    function thetaAt(u) {
      var s = U.smooth01((u - 0.50) / 0.50);
      return o.theta0 - o.curl * Math.pow(u, o.curlPow) - recurve * Math.pow(s, 1.7);
    }
    function widthAt(u) {
      if (u >= 1) return 0;
      if (u <= 0) return cw;
      if (u < ut) { var x = u / ut; return cw + (1 - cw) * (x * x * (3 - 2 * x)); }
      var k = (u - ut) / (1 - ut);
      return Math.pow(Math.max(0, 1 - k * k), 0.5 * tip);
    }
    /* 中心线积分表：允许按任意 u 取样，好让瓣尖缺口把中线往回拉 */
    var TAB = 256, tx = new Float32Array(TAB + 1), ty = new Float32Array(TAB + 1);
    var px = 0, py = 0;
    for (i = 1; i <= TAB; i++) {
      var um = (i - 0.5) / TAB, tv = thetaAt(um);
      px += Math.cos(tv) * o.L / TAB; py += Math.sin(tv) * o.L / TAB;
      tx[i] = px; ty[i] = py;
    }
    function cxAt(u) {
      var f = U.clamp(u, 0, 1) * TAB, k = Math.min(Math.floor(f), TAB - 1), w = f - k;
      return tx[k] * (1 - w) + tx[k + 1] * w;
    }
    function cyAt(u) {
      var f = U.clamp(u, 0, 1) * TAB, k = Math.min(Math.floor(f), TAB - 1), w = f - k;
      return ty[k] * (1 - w) + ty[k + 1] * w;
    }

    var N = (SU + 1) * (SV + 1);
    var P = new Float32Array(N * 3), NR = new Float32Array(N * 3), AO = new Float32Array(N);
    var UV = new Float32Array(N * 2);
    for (i = 0; i <= SU; i++) {
      var u = i / SU;
      var nf = U.smooth01((u - 0.76) / 0.24) * notch;
      for (j = 0; j <= SV; j++) {
        var v = j / SV * 2 - 1, av = Math.abs(v);
        var ue = u - nf * Math.exp(-v * v / 0.180);
        if (ue < 0) ue = 0; if (ue > 1) ue = 1;
        var hw = o.W * widthAt(ue);
        var th = thetaAt(ue), c = Math.cos(th), s = Math.sin(th);
        var env = U.smooth01((ue - 0.20) / 0.30) * (1 - U.smooth01((ue - 0.94) / 0.06));
        var cup = o.cup * hw * v * v * (0.30 + 0.70 * ue);
        var mrg = -margin * hw * Math.pow(av, 2.3) * U.smooth01((ue - 0.42) / 0.58);
        var ruf = o.ruffle * hw * (Math.sin(ue * o.ruffFreq + o.ruffPhase + v * 1.2) +
          0.45 * Math.sin(ue * o.ruffFreq * 1.9 + o.ruffPhase * 1.7 - v * 0.8)) * Math.pow(av, 1.8) * env;
        var crease = -o.crease * hw * Math.exp(-v * v * 5.2) * (0.35 + 0.65 * U.smooth01(ue / 0.35));
        var d = cup + ruf + crease + mrg;
        var lat = v * hw + skew * hw * Math.pow(ue, 1.3);
        var tw = o.twist * ue, ctw = Math.cos(tw), stw = Math.sin(tw);
        var lat2 = lat * ctw - d * stw;
        var d2 = lat * stw + d * ctw;
        var k = (i * (SV + 1) + j) * 3;
        P[k]     = cxAt(ue) - s * d2;
        P[k + 1] = cyAt(ue) + c * d2;
        P[k + 2] = lat2;
        var q = (i * (SV + 1) + j) * 2;
        UV[q] = u; UV[q + 1] = v;
        AO[i * (SV + 1) + j] = Math.min(1, o.aoBase * (0.42 + 0.58 * U.smooth01(u / 0.42)) * (1 + 0.05 * (1 - av)));
      }
    }
    /* 法线：中心差分；方向取朝 +Y（瓣面外侧）那一面 */
    for (i = 0; i <= SU; i++) {
      var i0 = Math.max(i - 1, 0), i1 = Math.min(i + 1, SU);
      for (j = 0; j <= SV; j++) {
        var j0 = Math.max(j - 1, 0), j1 = Math.min(j + 1, SV);
        var ka = (i1 * (SV + 1) + j) * 3, kb = (i0 * (SV + 1) + j) * 3;
        var kc = (i * (SV + 1) + j1) * 3, kd = (i * (SV + 1) + j0) * 3;
        var ux = P[ka] - P[kb], uy = P[ka + 1] - P[kb + 1], uz = P[ka + 2] - P[kb + 2];
        var vx = P[kc] - P[kd], vy = P[kc + 1] - P[kd + 1], vz = P[kc + 2] - P[kd + 2];
        /* n = dv x du  => +Y */
        var nx = vy * uz - vz * uy, ny = vz * ux - vx * uz, nz = vx * uy - vy * ux;
        var nl = Math.hypot(nx, ny, nz);
        if (nl < 1e-9) { nx = 0; ny = 1; nz = 0; nl = 1; }
        var kk = (i * (SV + 1) + j) * 3;
        NR[kk] = nx / nl; NR[kk + 1] = ny / nl; NR[kk + 2] = nz / nl;
      }
    }
    /* 质心（u≈0.58, v=0），用作飘走后的锚点 */
    var cu = 0.58 * SU, ci = Math.floor(cu), cw2 = cu - ci, cj = Math.round(SV / 2);
    var c0 = (ci * (SV + 1) + cj) * 3, c1 = ((ci + 1) * (SV + 1) + cj) * 3;
    var cent = [P[c0] * (1 - cw2) + P[c1] * cw2, P[c0 + 1] * (1 - cw2) + P[c1 + 1] * cw2, P[c0 + 2] * (1 - cw2) + P[c1 + 2] * cw2];

    return { P: P, NR: NR, AO: AO, UV: UV, SU: SU, SV: SV, cent: cent };
  }

  function uploadPetal(gl, geo) {
    var n = geo.P.length / 3;
    var arr = new Float32Array(n * 9);
    for (var q = 0; q < n; q++) {
      var o = q * 9;
      arr[o] = geo.P[q * 3]; arr[o + 1] = geo.P[q * 3 + 1]; arr[o + 2] = geo.P[q * 3 + 2];
      arr[o + 3] = geo.NR[q * 3]; arr[o + 4] = geo.NR[q * 3 + 1]; arr[o + 5] = geo.NR[q * 3 + 2];
      arr[o + 6] = geo.UV[q * 2]; arr[o + 7] = geo.UV[q * 2 + 1];
      arr[o + 8] = geo.AO[q];
    }
    var idx = [];
    var SV = geo.SV, SU = geo.SU;
    for (var i = 0; i < SU; i++) {
      for (var j = 0; j < SV; j++) {
        var a = i * (SV + 1) + j, b = a + 1, c = a + (SV + 1), d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
    }
    /* 背面不是简单翻转同一张零厚度纸片：复制一层向内偏移的薄壳，
       保持相同 UV / 法线 / 燃烧场，让花瓣从侧面看也有真实厚度。 */
    var backArr = new Float32Array(arr.length), backIdx = idx.slice();
    for (var bi = 0; bi < n; bi++) {
      var bo = bi * 9, bp = bi * 3;
      backArr[bo] = geo.P[bp] - geo.NR[bp] * 0.009;
      backArr[bo + 1] = geo.P[bp + 1] - geo.NR[bp + 1] * 0.009;
      backArr[bo + 2] = geo.P[bp + 2] - geo.NR[bp + 2] * 0.009;
      backArr[bo + 3] = geo.NR[bp]; backArr[bo + 4] = geo.NR[bp + 1]; backArr[bo + 5] = geo.NR[bp + 2];
      backArr[bo + 6] = geo.UV[bi * 2]; backArr[bo + 7] = geo.UV[bi * 2 + 1];
      backArr[bo + 8] = geo.AO[bi];
    }
    var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW);
    var ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    var backBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, backBuf); gl.bufferData(gl.ARRAY_BUFFER, backArr, gl.STATIC_DRAW);
    var backIb = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, backIb); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(backIdx), gl.STATIC_DRAW);

    /* 侧壁连接两层薄壳；边缘厚度随网格法线向内收，不做成硬塑料包边。 */
    var sideArr = [], sideIdx = [];
    function addRim(edge, outward) {
      var base = sideArr.length / 9;
      for (var e = 0; e < edge.length; e++) {
        var vi = edge[e], pk = vi * 3, uk = vi * 2;
        var nx = geo.NR[pk], ny = geo.NR[pk + 1], nz = geo.NR[pk + 2];
        var px = geo.P[pk], py = geo.P[pk + 1], pz = geo.P[pk + 2];
        var ox = outward[0], oy = outward[1], oz = outward[2];
        var ol = Math.hypot(ox, oy, oz) || 1; ox /= ol; oy /= ol; oz /= ol;
        sideArr.push(px, py, pz, ox, oy, oz, geo.UV[uk], geo.UV[uk + 1], geo.AO[vi]);
        sideArr.push(px - nx * 0.009, py - ny * 0.009, pz - nz * 0.009,
          ox, oy, oz, geo.UV[uk], geo.UV[uk + 1], geo.AO[vi]);
        if (e > 0) {
          var a = base + (e - 1) * 2, b = a + 1, c = base + e * 2, d = c + 1;
          sideIdx.push(a, c, b, b, c, d);
        }
      }
    }
    var row = SV + 1, edge = [];
    for (var ei = 0; ei <= SU; ei++) edge.push(ei * row);
    addRim(edge, [0, 0, -1]);
    edge = []; for (var ej = 0; ej <= SU; ej++) edge.push(ej * row + SV);
    addRim(edge, [0, 0, 1]);
    edge = []; for (var ek = 0; ek <= SV; ek++) edge.push(ek);
    addRim(edge, [-1, 0, 0]);
    edge = []; for (var em = 0; em <= SV; em++) edge.push(SU * row + em);
    addRim(edge, [1, 0, 0]);
    var sideBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, sideBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(sideArr), gl.STATIC_DRAW);
    var sideIb = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, sideIb);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(sideIdx), gl.STATIC_DRAW);
    return { buf: buf, ib: ib, count: idx.length,
      backMesh: { buf: backBuf, ib: backIb, count: idx.length },
      sideMesh: { buf: sideBuf, ib: sideIb, count: sideIdx.length } };
  }

  /* 在 uv 网格上双线性取点 / 取法线 */
  function geoPoint(geo, u, v, out) {
    var fu = U.clamp(u, 0, 1) * geo.SU, fv = (U.clamp(v, -1, 1) * 0.5 + 0.5) * geo.SV;
    var i = Math.min(Math.floor(fu), geo.SU - 1), j = Math.min(Math.floor(fv), geo.SV - 1);
    var tx = fu - i, ty = fv - j;
    var a = geo.P, k00 = (i * (geo.SV + 1) + j) * 3, k10 = ((i + 1) * (geo.SV + 1) + j) * 3;
    var k01 = (i * (geo.SV + 1) + j + 1) * 3, k11 = ((i + 1) * (geo.SV + 1) + j + 1) * 3;
    out[0] = (a[k00] * (1 - ty) + a[k01] * ty) * (1 - tx) + (a[k10] * (1 - ty) + a[k11] * ty) * tx;
    out[1] = (a[k00 + 1] * (1 - ty) + a[k01 + 1] * ty) * (1 - tx) + (a[k10 + 1] * (1 - ty) + a[k11 + 1] * ty) * tx;
    out[2] = (a[k00 + 2] * (1 - ty) + a[k01 + 2] * ty) * (1 - tx) + (a[k10 + 2] * (1 - ty) + a[k11 + 2] * ty) * tx;
    return out;
  }
  function geoNorm(geo, u, v, out) {
    var fu = U.clamp(u, 0, 1) * geo.SU, fv = (U.clamp(v, -1, 1) * 0.5 + 0.5) * geo.SV;
    var i = Math.min(Math.floor(fu), geo.SU - 1), j = Math.min(Math.floor(fv), geo.SV - 1);
    var tx = fu - i, ty = fv - j;
    var a = geo.NR, k00 = (i * (geo.SV + 1) + j) * 3, k10 = ((i + 1) * (geo.SV + 1) + j) * 3;
    var k01 = (i * (geo.SV + 1) + j + 1) * 3, k11 = ((i + 1) * (geo.SV + 1) + j + 1) * 3;
    out[0] = (a[k00] * (1 - ty) + a[k01] * ty) * (1 - tx) + (a[k10] * (1 - ty) + a[k11] * ty) * tx;
    out[1] = (a[k00 + 1] * (1 - ty) + a[k01 + 1] * ty) * (1 - tx) + (a[k10 + 1] * (1 - ty) + a[k11 + 1] * ty) * tx;
    out[2] = (a[k00 + 2] * (1 - ty) + a[k01 + 2] * ty) * (1 - tx) + (a[k10 + 2] * (1 - ty) + a[k11 + 2] * ty) * tx;
    return U.vnorm(out);
  }

  /* ================= 实体网格（带顶点色） ================= */
  function MB() { return { pos: [], nor: [], col: [], idx: [] }; }
  function mbVert(mb, x, y, z, nx, ny, nz, c) {
    var i = mb.pos.length / 3;
    mb.pos.push(x, y, z); mb.nor.push(nx, ny, nz); mb.col.push(c[0], c[1], c[2]);
    return i;
  }
  function uploadSolid(gl, mb) {
    var n = mb.pos.length / 3;
    var arr = new Float32Array(n * 9);
    for (var i = 0; i < n; i++) {
      arr[i * 9] = mb.pos[i * 3]; arr[i * 9 + 1] = mb.pos[i * 3 + 1]; arr[i * 9 + 2] = mb.pos[i * 3 + 2];
      arr[i * 9 + 3] = mb.nor[i * 3]; arr[i * 9 + 4] = mb.nor[i * 3 + 1]; arr[i * 9 + 5] = mb.nor[i * 3 + 2];
      arr[i * 9 + 6] = mb.col[i * 3]; arr[i * 9 + 7] = mb.col[i * 3 + 1]; arr[i * 9 + 8] = mb.col[i * 3 + 2];
    }
    var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW);
    var ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(mb.idx), gl.STATIC_DRAW);
    return { buf: buf, ib: ib, count: mb.idx.length };
  }
  function mixc(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }

  /* 椭球（局部 Y 轴为极轴），m4 给定位姿 */
  function addEllipsoid(mb, m4, rad, colTop, colBot, lon, lat) {
    var rows = [], j, i;
    for (j = 0; j <= lat; j++) {
      var theta = j / lat * Math.PI, sy = Math.cos(theta), sr = Math.sin(theta);
      var row = [];
      var c = mixc(colTop, colBot, j / lat);
      for (i = 0; i <= lon; i++) {
        var ph = i / lon * Math.PI * 2;
        var nx = sr * Math.cos(ph), ny = sy, nz = sr * Math.sin(ph);
        var lx = nx * rad[0], ly = ny * rad[1], lz = nz * rad[2];
        var X = m4[0] * lx + m4[4] * ly + m4[8] * lz + m4[12];
        var Y = m4[1] * lx + m4[5] * ly + m4[9] * lz + m4[13];
        var Z = m4[2] * lx + m4[6] * ly + m4[10] * lz + m4[14];
        var mx = nx / rad[0], my = ny / rad[1], mz = nz / rad[2];
        var ml = Math.hypot(mx, my, mz) || 1;
        mx /= ml; my /= ml; mz /= ml;
        var NX = m4[0] * mx + m4[4] * my + m4[8] * mz;
        var NY = m4[1] * mx + m4[5] * my + m4[9] * mz;
        var NZ = m4[2] * mx + m4[6] * my + m4[10] * mz;
        row.push(mbVert(mb, X, Y, Z, NX, NY, NZ, c));
      }
      rows.push(row);
    }
    for (j = 0; j < lat; j++) {
      for (i = 0; i < lon; i++) {
        var a = rows[j][i], b = rows[j][i + 1], c2 = rows[j + 1][i], d = rows[j + 1][i + 1];
        mb.idx.push(a, c2, b, b, c2, d);
      }
    }
  }

  /* 细管（沿折线），法线取径向 */
  function addTube(mb, pts, r0, r1, col0, col1, sides) {
    var rings = [], i, k;
    var n = pts.length;
    for (i = 0; i < n; i++) {
      var pa = pts[Math.max(i - 1, 0)], pb = pts[Math.min(i + 1, n - 1)];
      var tx = pb[0] - pa[0], ty = pb[1] - pa[1], tz = pb[2] - pa[2];
      var tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
      var ref = Math.abs(tx) > 0.85 ? [0, 1, 0] : [1, 0, 0];
      var b1 = U.vnorm([ty * ref[2] - tz * ref[1], tz * ref[0] - tx * ref[2], tx * ref[1] - ty * ref[0]]);
      var b2 = [ty * b1[2] - tz * b1[1], tz * b1[0] - tx * b1[2], tx * b1[1] - ty * b1[0]];
      var r = r0 + (r1 - r0) * (i / (n - 1));
      var c = mixc(col0, col1, i / (n - 1));
      var ring = [];
      for (k = 0; k < sides; k++) {
        var ang = k / sides * Math.PI * 2 + 0.4, cc = Math.cos(ang), ss = Math.sin(ang);
        var nx = b1[0] * cc + b2[0] * ss, ny = b1[1] * cc + b2[1] * ss, nz = b1[2] * cc + b2[2] * ss;
        ring.push(mbVert(mb, pts[i][0] + nx * r, pts[i][1] + ny * r, pts[i][2] + nz * r, nx, ny, nz, c));
      }
      rings.push(ring);
    }
    for (i = 0; i < n - 1; i++) {
      for (k = 0; k < sides; k++) {
        var a = rings[i][k], b = rings[i][(k + 1) % sides], c2 = rings[i + 1][k], d = rings[i + 1][(k + 1) % sides];
        mb.idx.push(a, c2, b, b, c2, d);
      }
    }
  }

  function basisY(y, ref) {
    var x = U.vcross(y, ref);
    if (Math.hypot(x[0], x[1], x[2]) < 1e-5) x = U.vcross(y, [0, 0, 1]);
    U.vnorm(x);
    var z = U.vcross(x, y);
    return M4.fromBasis(x, y, z);
  }
  function place(m4rot, p) {
    var m = new Float32Array(m4rot); m[12] = p[0]; m[13] = p[1]; m[14] = p[2]; return m;
  }

  /* ================= 组装花 ================= */
  function build(gl) {
    var rnd = U.mulberry32(20261229);
    function rr(a, b) { return a + (b - a) * rnd(); }

    var petals = [];
    function addRing(spec) {
      for (var k = 0; k < spec.count; k++) {
        var az = spec.az0 + k * Math.PI * 2 / spec.count + (k === 0 ? 0 : rr(-spec.azJit, spec.azJit));
        var rJit = spec.rJit || 0, yJit = spec.yJit || 0;
        var o = {
          L: rr(spec.L[0], spec.L[1]), W: rr(spec.W[0], spec.W[1]),
          theta0: rr(spec.th[0], spec.th[1]), curl: rr(spec.curl[0], spec.curl[1]), curlPow: spec.curlPow,
          recurve: rr(spec.rec[0], spec.rec[1]), ut: rr(spec.ut[0], spec.ut[1]),
          cw: rr(spec.cw[0], spec.cw[1]), notch: rr(spec.notch[0], spec.notch[1]), tip: spec.tip,
          skew: rr(-spec.skew, spec.skew), margin: rr(spec.margin[0], spec.margin[1]),
          cup: rr(spec.cup[0], spec.cup[1]), ruffle: rr(spec.ruffle[0], spec.ruffle[1]),
          ruffFreq: rr(spec.rf[0], spec.rf[1]), ruffPhase: rr(0, 6.283),
          crease: rr(spec.crease[0], spec.crease[1]), twist: rr(-spec.twist, spec.twist),
          aoBase: spec.ao, SU: 48, SV: 20
        };
        var geo = buildPetal(o);
        geo.mesh = uploadPetal(gl, geo);
        petals.push({
          id: petals.length, ring: spec.id, az: az, r0: spec.r0 + rr(-rJit, rJit), y0: spec.y0 + rr(-yJit, yJit),
          seed: rnd(), ao: spec.ao, roll: rr(-0.12, 0.12), tint: [rr(0.975, 1.018), rr(0.978, 1.014), rr(0.985, 1.025)],
          geo: geo, cent: geo.cent, gs: 0
        });
      }
    }

    /* 外轮 5 片：最大、最平展、尖端略外翻下垂；第 0 片正对镜头（后面要飞向观众） */
    addRing({ id: 'outer', count: 5, az0: -Math.PI / 2, azJit: 0.085, r0: 0.100, rJit: 0.012, y0: 0.095, yJit: 0.012, ao: 1.00,
      L: [1.10, 1.24], W: [0.43, 0.48], th: [0.26, 0.36], curl: [0.78, 0.92], curlPow: 1.12,
      rec: [0.26, 0.42], ut: [0.64, 0.70], cw: [0.10, 0.15], notch: [0.005, 0.010], tip: 0.92,
      skew: 0.10, cup: [0.18, 0.28], ruffle: [0.05, 0.09], rf: [9, 13], crease: [0.10, 0.17],
      margin: [0.14, 0.24], twist: 0.10 });
    /* 中轮 5 片：错开 36°，更立、杯状更深 */
    addRing({ id: 'mid', count: 5, az0: -Math.PI / 2 + Math.PI / 5, azJit: 0.10, r0: 0.086, rJit: 0.010, y0: 0.120, yJit: 0.010, ao: 0.88,
      L: [0.86, 0.96], W: [0.33, 0.38], th: [0.58, 0.70], curl: [0.58, 0.70], curlPow: 1.16,
      rec: [0.18, 0.32], ut: [0.64, 0.70], cw: [0.10, 0.15], notch: [0.005, 0.010], tip: 0.95,
      skew: 0.09, cup: [0.30, 0.42], ruffle: [0.04, 0.07], rf: [8, 12], crease: [0.10, 0.16],
      margin: [0.08, 0.15], twist: 0.11 });
    /* 内轮 5 片：抱心 */
    addRing({ id: 'inner', count: 5, az0: -Math.PI / 2 + Math.PI * 0.15, azJit: 0.11, r0: 0.072, rJit: 0.008, y0: 0.145, yJit: 0.008, ao: 0.78,
      L: [0.66, 0.74], W: [0.235, 0.265], th: [0.88, 1.00], curl: [0.38, 0.50], curlPow: 1.20,
      rec: [0.10, 0.20], ut: [0.62, 0.68], cw: [0.09, 0.14], notch: [0.005, 0.009], tip: 0.96,
      skew: 0.10, cup: [0.34, 0.44], ruffle: [0.03, 0.06], rf: [7, 10], crease: [0.10, 0.16],
      margin: [0.05, 0.10], twist: 0.12 });
    /* 最内 3 片：小、几乎立着，把花心围住 */
    addRing({ id: 'inner2', count: 3, az0: -Math.PI / 2 + 0.9, azJit: 0.15, r0: 0.058, rJit: 0.006, y0: 0.160, yJit: 0.006, ao: 0.68,
      L: [0.46, 0.52], W: [0.17, 0.195], th: [1.02, 1.14], curl: [0.22, 0.32], curlPow: 1.22,
      rec: [0.06, 0.16], ut: [0.58, 0.64], cw: [0.09, 0.14], notch: [0.005, 0.009], tip: 0.96,
      skew: 0.10, cup: [0.32, 0.42], ruffle: [0.02, 0.05], rf: [7, 9], crease: [0.10, 0.16],
      margin: [0.03, 0.07], twist: 0.14 });
    /* 各轮绽放起始时间（内轮稍晚） */
    var ringGs = { outer: [0.00, 0.05], mid: [0.26, 0.05], inner: [0.48, 0.05], inner2: [0.66, 0.05] };
    var ringK = { outer: 0, mid: 0, inner: 0, inner2: 0 };
    for (var pi = 0; pi < petals.length; pi++) {
      var pp = petals[pi], gs = ringGs[pp.ring];
      pp.gs = gs[0] + ringK[pp.ring] * gs[1]; ringK[pp.ring]++;
    }

    /* ---------- 萼片 5 片（在花的最外层底下，花瓣掉光后还在） ---------- */
    var sepals = [];
    for (var si = 0; si < 5; si++) {
      var so = { L: rr(0.58, 0.66), W: rr(0.10, 0.12), theta0: rr(0.08, 0.16), curl: rr(0.60, 0.74), curlPow: 1.25,
        recurve: rr(0.20, 0.34), ut: rr(0.56, 0.62), cw: rr(0.16, 0.22), notch: rr(0.008, 0.014), tip: 1.6,
        skew: rr(-0.06, 0.06), cup: rr(0.35, 0.48), ruffle: rr(0.04, 0.07), ruffFreq: rr(6, 9),
        ruffPhase: rr(0, 6.28), crease: rr(0.10, 0.16), margin: rr(0.04, 0.08), twist: rr(-0.08, 0.08),
        aoBase: 0.72, SU: 28, SV: 12 };
      var sgeo = buildPetal(so);
      sgeo.mesh = uploadPetal(gl, sgeo);
      sepals.push({ az: -Math.PI / 2 + (si + 0.5) * Math.PI * 2 / 5 + rr(-0.06, 0.06), r0: 0.095, y0: 0.040,
        roll: rr(-0.04, 0.04), geo: sgeo, seed: rnd(), tint: [0.30, 0.42, 0.52], ao: 0.72 });
    }

    /* ---------- 雄蕊 88 根：弯曲花丝 + 两瓣花药 ---------- */
    var N_ST = 88;
    var stamens = [];
    for (var k = 0; k < N_ST; k++) {
      var mb = MB();
      var ang = k * 2.39996 + rr(-0.25, 0.25);
      var rad = 0.030 + 0.112 * Math.sqrt((k + 0.5) / N_ST);
      var domeY = 0.045 + 0.105 * Math.sqrt(Math.max(0, 1 - Math.pow(rad / 0.155, 2)));
      var bx = Math.cos(ang) * rad, bz = Math.sin(ang) * rad, by = domeY - 0.004;
      var len = rr(0.16, 0.30) * (1.05 - 0.35 * rad / 0.142);
      var lean0 = rr(0.15, 0.42), bend = rr(0.25, 0.95), dirAz = ang + rr(-0.35, 0.35);
      var seg = 6, pts = [[bx, by, bz]], px = bx, py = by, pz = bz;
      for (var q = 1; q <= seg; q++) {
        var sq = (q - 0.5) / seg, a = lean0 + bend * sq;
        px += Math.sin(a) * Math.cos(dirAz) * len / seg;
        py += Math.cos(a) * len / seg;
        pz += Math.sin(a) * Math.sin(dirAz) * len / seg;
        pts.push([px, py, pz]);
      }
      addTube(mb, pts, 0.0042, 0.0021, [0.58, 0.70, 0.88], [0.80, 0.89, 1.00], 5);
      var tip = pts[seg], pre = pts[seg - 1];
      var ty = U.vnorm([tip[0] - pre[0], tip[1] - pre[1], tip[2] - pre[2]]);
      var B = basisY(ty, [0, 1, 0]);
      var lat = [B[0] * 0.999, B[1], B[2]];
      var offs = 0.0058;
      var cTop = [0.42, 0.32, 0.15], cBot = [0.22, 0.19, 0.12];
      for (var lo = -1; lo <= 1; lo += 2) {
        var cxp = tip[0] + lat[0] * offs * lo + ty[0] * 0.006;
        var cyp = tip[1] + lat[1] * offs * lo + ty[1] * 0.006;
        var czp = tip[2] + lat[2] * offs * lo + ty[2] * 0.006;
        addEllipsoid(mb, place(B, [cxp, cyp, czp]), [0.0050, 0.0135, 0.0044], cTop, cBot, 6, 4);
      }
      stamens.push({ mesh: uploadSolid(gl, mb), base: [bx, by, bz], seed: rnd(), state: 0, age: 0, sc: 1, m: null,
        relAt: 0, pos0: [0, 0, 0], vel: [0, 0, 0], axis: [0, 1, 0], w: 1, rot0: null, acc: 0, fallT: 0.7 });
    }

    /* ---------- 花心：低矮花托 + 单一子房 + 三裂柱头 ---------- */
    var core = (function () {
      var mb = MB();
      var I = M4.ident();
      /* 花托保留圆顶轮廓，但不再铺满 64 粒像松果鳞片的突起。 */
      addEllipsoid(mb, place(I, [0, 0.048, 0]), [0.172, 0.112, 0.172], [0.085, 0.125, 0.145], [0.032, 0.048, 0.064], 20, 11);
      /* 中央子房：贴着花托顶端，形体收敛，避免与雄蕊抢视觉重心。 */
      addEllipsoid(mb, place(I, [0, 0.164, 0]), [0.027, 0.026, 0.027],
        [0.34, 0.39, 0.30], [0.13, 0.20, 0.15], 12, 8);
      /* 三条短柱头从子房顶端分出，略微外张，末端带细小柱头。 */
      for (var st = 0; st < 3; st++) {
        var sa = st * Math.PI * 2 / 3 + 0.28;
        var ca = Math.cos(sa), sn = Math.sin(sa);
        var pts = [
          [ca * 0.008, 0.178, sn * 0.008],
          [ca * 0.010, 0.205, sn * 0.010],
          [ca * 0.016, 0.232, sn * 0.016],
          [ca * 0.021, 0.252, sn * 0.021]
        ];
        addTube(mb, pts, 0.0032, 0.0020, [0.48, 0.58, 0.43], [0.72, 0.73, 0.52], 5);
        addEllipsoid(mb, place(I, [ca * 0.021, 0.254, sn * 0.021]),
          [0.0062, 0.0080, 0.0062], [0.68, 0.72, 0.49], [0.40, 0.48, 0.31], 7, 4);
      }
      return { mesh: uploadSolid(gl, mb) };
    })();

    return { petals: petals, sepals: sepals, stamens: stamens, core: core };
  }

  CF.Flower = { build: build, geoPoint: geoPoint, geoNorm: geoNorm, buildPetal: buildPetal };
})(window.CF);
