/* 冷焰 · util.js — 4x4 矩阵、四元数、随机数、噪声、CPU 侧燃烧场（与 GLSL 逐字镜像） */
window.CF = window.CF || {};
(function (CF) {
  'use strict';

  /* ---------------- 4x4 矩阵（列主序） ---------------- */
  var M4 = (function () {
    function ident() { return new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]); }
    function mul(a, b) {
      var o = new Float32Array(16);
      for (var c = 0; c < 4; c++) {
        var b0 = b[c*4], b1 = b[c*4+1], b2 = b[c*4+2], b3 = b[c*4+3];
        for (var r = 0; r < 4; r++) o[c*4+r] = a[r]*b0 + a[4+r]*b1 + a[8+r]*b2 + a[12+r]*b3;
      }
      return o;
    }
    function perspective(fovy, aspect, near, far) {
      var f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
      return new Float32Array([f/aspect,0,0,0, 0,f,0,0, 0,0,(far+near)*nf,-1, 0,0,2*far*near*nf,0]);
    }
    function lookAt(e, t, u) {
      var zx = e[0]-t[0], zy = e[1]-t[1], zz = e[2]-t[2];
      var l = Math.hypot(zx, zy, zz) || 1; zx /= l; zy /= l; zz /= l;
      var xx = u[1]*zz - u[2]*zy, xy = u[2]*zx - u[0]*zz, xz = u[0]*zy - u[1]*zx;
      l = Math.hypot(xx, xy, xz) || 1; xx /= l; xy /= l; xz /= l;
      var yx = zy*xz - zz*xy, yy = zz*xx - zx*xz, yz = zx*xy - zy*xx;
      return new Float32Array([
        xx,yx,zx,0,
        xy,yy,zy,0,
        xz,yz,zz,0,
        -(xx*e[0]+xy*e[1]+xz*e[2]), -(yx*e[0]+yy*e[1]+yz*e[2]), -(zx*e[0]+zy*e[1]+zz*e[2]), 1
      ]);
    }
    function translate(x, y, z) { var m = ident(); m[12] = x; m[13] = y; m[14] = z; return m; }
    function scale(s) { var m = ident(); m[0] = m[5] = m[10] = s; return m; }
    function rotX(a) { var c = Math.cos(a), s = Math.sin(a); return new Float32Array([1,0,0,0, 0,c,s,0, 0,-s,c,0, 0,0,0,1]); }
    function rotY(a) { var c = Math.cos(a), s = Math.sin(a); return new Float32Array([c,0,-s,0, 0,1,0,0, s,0,c,0, 0,0,0,1]); }
    function rotZ(a) { var c = Math.cos(a), s = Math.sin(a); return new Float32Array([c,s,0,0, -s,c,0,0, 0,0,1,0, 0,0,0,1]); }
    function axisAngle(ax, ay, az, a) {
      var c = Math.cos(a), s = Math.sin(a), t = 1 - c;
      return new Float32Array([
        t*ax*ax + c,   t*ax*ay + s*az, t*ax*az - s*ay, 0,
        t*ax*ay - s*az, t*ay*ay + c,    t*ay*az + s*ax, 0,
        t*ax*az + s*ay, t*ay*az - s*ax, t*az*az + c,    0,
        0, 0, 0, 1
      ]);
    }
    function rot3(m) { var o = new Float32Array(m); o[12] = 0; o[13] = 0; o[14] = 0; return o; }
    /* 由三个基向量（列）拼出旋转矩阵：x,y,z 为列 */
    function fromBasis(x, y, z) {
      return new Float32Array([x[0],x[1],x[2],0, y[0],y[1],y[2],0, z[0],z[1],z[2],0, 0,0,0,1]);
    }
    /* 只取旋转部分的逆（转置） */
    function transpose3(m) {
      return new Float32Array([m[0],m[4],m[8],0, m[1],m[5],m[9],0, m[2],m[6],m[10],0, 0,0,0,1]);
    }
    return { ident: ident, mul: mul, perspective: perspective, lookAt: lookAt, translate: translate,
      scale: scale, rotX: rotX, rotY: rotY, rotZ: rotZ, axisAngle: axisAngle, rot3: rot3,
      fromBasis: fromBasis, transpose3: transpose3 };
  })();

  /* ---------------- 四元数（只用于大跨度的姿态插值） ---------------- */
  function quatFromM4(m) {
    var m00 = m[0], m01 = m[4], m02 = m[8];
    var m10 = m[1], m11 = m[5], m12 = m[9];
    var m20 = m[2], m21 = m[6], m22 = m[10];
    var tr = m00 + m11 + m22, s, qx, qy, qz, qw;
    if (tr > 0) {
      s = Math.sqrt(tr + 1) * 2; qw = 0.25 * s;
      qx = (m21 - m12) / s; qy = (m02 - m20) / s; qz = (m10 - m01) / s;
    } else if (m00 > m11 && m00 > m22) {
      s = Math.sqrt(1 + m00 - m11 - m22) * 2; qw = (m21 - m12) / s;
      qx = 0.25 * s; qy = (m01 + m10) / s; qz = (m02 + m20) / s;
    } else if (m11 > m22) {
      s = Math.sqrt(1 + m11 - m00 - m22) * 2; qw = (m02 - m20) / s;
      qx = (m01 + m10) / s; qy = 0.25 * s; qz = (m12 + m21) / s;
    } else {
      s = Math.sqrt(1 + m22 - m00 - m11) * 2; qw = (m10 - m01) / s;
      qx = (m02 + m20) / s; qy = (m12 + m21) / s; qz = 0.25 * s;
    }
    var l = Math.hypot(qx, qy, qz, qw) || 1;
    return [qx / l, qy / l, qz / l, qw / l];
  }
  function quatToM4(q) {
    var x = q[0], y = q[1], z = q[2], w = q[3];
    var xx = x*x, yy = y*y, zz = z*z, xy = x*y, xz = x*z, yz = y*z, wx = w*x, wy = w*y, wz = w*z;
    return new Float32Array([
      1 - 2*(yy + zz), 2*(xy + wz),     2*(xz - wy),     0,
      2*(xy - wz),     1 - 2*(xx + zz), 2*(yz + wx),     0,
      2*(xz + wy),     2*(yz - wx),     1 - 2*(xx + yy), 0,
      0, 0, 0, 1
    ]);
  }
  function quatSlerp(a, b, t) {
    var ax = a[0], ay = a[1], az = a[2], aw = a[3];
    var bx = b[0], by = b[1], bz = b[2], bw = b[3];
    var cos = ax*bx + ay*by + az*bz + aw*bw;
    if (cos < 0) { bx = -bx; by = -by; bz = -bz; bw = -bw; cos = -cos; }
    if (cos > 0.9995) {
      var rx = ax + (bx - ax)*t, ry = ay + (by - ay)*t, rz = az + (bz - az)*t, rw = aw + (bw - aw)*t;
      var l = Math.hypot(rx, ry, rz, rw) || 1;
      return [rx / l, ry / l, rz / l, rw / l];
    }
    var th = Math.acos(cos), s = Math.sin(th), s0 = Math.sin((1 - t)*th) / s, s1 = Math.sin(t*th) / s;
    return [ax*s0 + bx*s1, ay*s0 + by*s1, az*s0 + bz*s1, aw*s0 + bw*s1];
  }

  /* ---------------- 向量小工具 ---------------- */
  function xf(m, x, y, z, out) {
    out[0] = m[0]*x + m[4]*y + m[8]*z + m[12];
    out[1] = m[1]*x + m[5]*y + m[9]*z + m[13];
    out[2] = m[2]*x + m[6]*y + m[10]*z + m[14];
    return out;
  }
  function xfDir(m, x, y, z, out) {
    out[0] = m[0]*x + m[4]*y + m[8]*z;
    out[1] = m[1]*x + m[5]*y + m[9]*z;
    out[2] = m[2]*x + m[6]*y + m[10]*z;
    return out;
  }
  function vnorm(v) { var l = Math.hypot(v[0], v[1], v[2]) || 1; v[0] /= l; v[1] /= l; v[2] /= l; return v; }
  function vcross(a, b) { return [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]]; }
  function vdot(a, b) { return a[0]*b[0] + a[1]*b[1] + a[2]*b[2]; }
  function clamp(x, a, b) { return x < a ? a : (x > b ? b : x); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth01(x) { x = clamp(x, 0, 1); return x*x*(3 - 2*x); }
  function easeOutCubic(x) { x = clamp(x, 0, 1); return 1 - Math.pow(1 - x, 3); }
  function easeInCubic(x) { x = clamp(x, 0, 1); return x*x*x; }
  function easeInOutCubic(x) { x = clamp(x, 0, 1); return x < 0.5 ? 4*x*x*x : 1 - Math.pow(-2*x + 2, 3)/2; }
  function easeOutQuad(x) { x = clamp(x, 0, 1); return 1 - (1 - x)*(1 - x); }

  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  /* ---------------- 哈希 / 值噪声 / fbm（GLSL 同构） ---------------- */
  function fr(x) { return x - Math.floor(x); }
  function hash21(x, y) {
    var px = fr(x * 123.34), py = fr(y * 456.21);
    var d = px * (px + 45.32) + py * (py + 45.32);
    px += d; py += d;
    return fr(px * py);
  }
  function vn2(x, y) {
    var ix = Math.floor(x), iy = Math.floor(y);
    var fx = x - ix, fy = y - iy;
    fx = fx*fx*(3 - 2*fx); fy = fy*fy*(3 - 2*fy);
    var a = hash21(ix, iy), b = hash21(ix + 1, iy), c = hash21(ix, iy + 1), d = hash21(ix + 1, iy + 1);
    return (a*(1 - fx) + b*fx)*(1 - fy) + (c*(1 - fx) + d*fx)*fy;
  }
  function fbm2(x, y) {
    var s = 0, a = 0.5;
    for (var i = 0; i < 3; i++) { s += a * vn2(x, y); x = x*2.03 + 13.1; y = y*2.03 + 7.7; a *= 0.5; }
    return s;
  }

  /* 燃烧场（与 shaders.js 里 burnField / spotField 同一套公式） */
  function burnField(u, v, seed) {
    var sgn = fr(seed * 7.31) * 2 - 1;
    var sd = sgn > 0 ? (1.0 - v) : (1.0 + v);
    var dEdge = Math.min(1.0 - u, sd * 0.56);
    var n1 = fbm2(u*2.7 + seed*9.0, v*1.35 + seed*9.0);
    var n2 = fbm2(u*6.8 + seed*5.0 + 0.31, v*4.2 + seed*3.0 + 1.7);
    var n3 = vn2(u*21.0 + seed*11.0, v*13.0 + seed*11.0);
    return dEdge + 0.30*(n1 - 0.5) + 0.14*(n2 - 0.5) + 0.045*(n3 - 0.5);
  }
  function spotField(u, v, su, sv, sr) {
    var dx = u - su, dy = (v - sv) * 0.42;
    return Math.sqrt(dx*dx + dy*dy) - sr + 0.10*(fbm2(u*7.0 + su*13.0, v*7.0 + sv*13.0) - 0.44) + 0.05*(vn2(u*19.0, v*19.0) - 0.5);
  }

  CF.M4 = M4;
  CF.U = {
    quatFromM4: quatFromM4, quatToM4: quatToM4, quatSlerp: quatSlerp,
    xf: xf, xfDir: xfDir, vnorm: vnorm, vcross: vcross, vdot: vdot,
    clamp: clamp, lerp: lerp, smooth01: smooth01, easeOutCubic: easeOutCubic,
    easeInCubic: easeInCubic, easeInOutCubic: easeInOutCubic, easeOutQuad: easeOutQuad,
    mulberry32: mulberry32, fr: fr, hash21: hash21, vn2: vn2, fbm2: fbm2,
    burnField: burnField, spotField: spotField
  };
})(window.CF);
