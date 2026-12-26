/* ===========================================================================
   Cloud Ridge Descent — core: math, noise, terrain field
   The noise + height field below is mirrored 1:1 in GLSL (see shaders.js).
   A GPU read-back test (see tools/verify-height.html) compares both so the
   physics surface and the rendered surface can never drift apart.
   =========================================================================== */
(function () {
  'use strict';
  var CR = (window.CR = window.CR || {});

  /* ---------------------------------------------------------------- math -- */
  var clamp = (CR.clamp = function (x, a, b) { return x < a ? a : x > b ? b : x; });
  var lerp = (CR.lerp = function (a, b, t) { return a + (b - a) * t; });
  CR.smoothstep = function (e0, e1, x) {
    var t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  };
  CR.damp = function (a, b, l, dt) { return lerp(a, b, 1 - Math.exp(-l * dt)); };
  CR.TAU = Math.PI * 2;

  /* ------------------------------------------------------- integer hash -- */
  function uhash(x) {
    x ^= x >>> 16; x = Math.imul(x, 0x7feb352d);
    x ^= x >>> 15; x = Math.imul(x, 0x846ca68b);
    x ^= x >>> 16; return x >>> 0;
  }
  function hash2i(ix, iy) {
    var h = (uhash(Math.imul(ix | 0, 1597334677) >>> 0) ^
             uhash(Math.imul(iy | 0, 3812015801) >>> 0)) >>> 0;
    return (h & 0x00ffffff) / 16777216;
  }
  CR.hash2i = hash2i;

  /* ------------------------------------------------------- perlin noise -- */
  var GRAD = [[1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]];
  function pnoise(x, y) {
    var px = Math.floor(x), py = Math.floor(y);
    var fx = x - px, fy = y - py;
    var ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
    var uy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
    var ix = px | 0, iy = py | 0;
    var g00 = GRAD[(hash2i(ix, iy) * 8) | 0];
    var g10 = GRAD[(hash2i(ix + 1, iy) * 8) | 0];
    var g01 = GRAD[(hash2i(ix, iy + 1) * 8) | 0];
    var g11 = GRAD[(hash2i(ix + 1, iy + 1) * 8) | 0];
    var n00 = g00[0] * fx + g00[1] * fy;
    var n10 = g10[0] * (fx - 1) + g10[1] * fy;
    var n01 = g01[0] * fx + g01[1] * (fy - 1);
    var n11 = g11[0] * (fx - 1) + g11[1] * (fy - 1);
    var a = n00 + ux * (n10 - n00);
    var b = n01 + ux * (n11 - n01);
    return (a + uy * (b - a)) * 1.4142135;
  }
  function fbm(x, y, oct) {
    var a = 0.5, s = 0, norm = 0;
    for (var i = 0; i < oct; i++) {
      s += a * pnoise(x, y); norm += a;
      x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; a *= 0.5;
    }
    return s / norm;
  }
  function ridged(x, y, oct) {
    var a = 0.5, s = 0, norm = 0;
    for (var i = 0; i < oct; i++) {
      var n = 1 - Math.abs(pnoise(x, y)); n *= n;
      s += a * n; norm += a;
      x = x * 2.07 + 3.7; y = y * 2.07 + 11.3; a *= 0.5;
    }
    return s / norm;
  }
  CR.pnoise = pnoise; CR.fbm = fbm; CR.ridged = ridged;

  /* ---------------------------------------------------------- parameters -- */
  var P = (CR.P = {
    BASE: 0.120,        // constant downhill gradient (m per m)
    C0: 150.0,          // first cliff distance
    CS: 340.0,          // mean cliff spacing
    CD: 60.0,           // cliff drop unit
    CB: 6.0,            // cliff face half width (m)
    VW0: 300.0,         // shoulder half-width
    VWV: 70.0,          // shoulder width variation
    DROP: 0.62,         // how fast the ground falls away beyond the shoulder
    BOWL: 15.0,         // shallow bowl that keeps the line near the spine
    FR: 30.0,           // flank ridge amplitude
    FAR: 1800.0,        // distant range amplitude
    LIP: 3.6,           // roller (lip) amplitude on the course
    DET: 0.25,          // fine geometric detail (kept gentle so the line never traps)
    CLOUD_Y: -520.0     // cloud deck altitude
  });

  /* --------------------------------------------------------- cliff field -- */
  function cliffCentre(i) {
    return P.C0 + i * P.CS + (hash2i(i | 0, 991) - 0.5) * 0.6 * P.CS;
  }
  function cliffDrop(z) {
    var i0 = Math.floor((z - P.C0) / P.CS);
    var zc = cliffCentre(i0);
    var t = CR.smoothstep(zc - P.CB, zc + P.CB, z);
    var before = P.CD * (i0 - 1 + hash2i((i0 - 1) | 0, 5501));
    var after = P.CD * (i0 + hash2i(i0 | 0, 5501));
    return before + (after - before) * t;
  }
  CR.cliffCentre = cliffCentre;
  CR.cliffDrop = cliffDrop;

  /* -------------------------------------------------------- height field -- */
  function valleyCentre(z) {
    return 150 * Math.sin(z / 430) + 70 * Math.sin(z / 150 + 1.7) + 40 * Math.sin(z / 880 + 0.4);
  }
  CR.valleyCentre = valleyCentre;

  function valleyWidth(z) {
    return P.VW0 + P.VWV * (0.5 + 0.5 * pnoise(z * 0.0016, 17.3));
  }
  CR.valleyWidth = valleyWidth;
  CR.courseHeight = function (z) { return -P.BASE * z - cliffDrop(z); };

  function height(x, z) {
    var h = -P.BASE * z - cliffDrop(z);
    var dx = x - valleyCentre(z);
    var W = valleyWidth(z);
    var t = Math.abs(dx) / W;
    /* the shoulder ends and the ground falls away into the void */
    h -= P.DROP * W * CR.smoothstep(0.75, 2.4, t);
    /* a shallow bowl keeps the natural line near the spine */
    h += P.BOWL * t * t * (1.0 - CR.smoothstep(0.75, 1.4, t));
    /* broken ridges on the flanks */
    var flank = CR.smoothstep(0.9, 1.9, t);
    h += flank * (P.FR * ridged(x * 0.0035, z * 0.0035, 4) - 7);
    /* the distant range */
    var far = CR.smoothstep(3.4, 11.0, t);
    h += far * P.FAR * ridged(x * 0.00045, z * 0.00045, 5);
    h += P.LIP * CR.smoothstep(0.28, 0.82, pnoise(z * 0.0062, 41.7));
    h += P.DET * fbm(x * 0.028, z * 0.028, 3);
    return h;
  }
  CR.height = height;

  /* surface normal by central difference */
  function normal(x, z, out) {
    var e = 0.6;
    var hx = height(x + e, z) - height(x - e, z);
    var hz = height(x, z + e) - height(x, z - e);
    var nx = -hx, ny = 2 * e, nz = -hz;
    var l = Math.sqrt(nx * nx + ny * ny + nz * nz);
    out = out || { x: 0, y: 1, z: 0 };
    out.x = nx / l; out.y = ny / l; out.z = nz / l;
    return out;
  }
  CR.normal = normal;

  /* downhill slope angle (radians) for a heading direction (dx,dz) */
  function slopeAngle(x, z, dx, dz) {
    var e = 1.2;
    var gx = (height(x + dx * e, z + dz * e) - height(x - dx * e, z - dz * e)) / (2 * e);
    var gz = (height(x, z + dz * e) - height(x, z - dz * e)) / (2 * e);
    var g = gx * dx + gz * dz;         // gradient along heading
    return Math.atan(g);                // >0 means uphill
  }
  CR.slopeAngle = slopeAngle;

  /* local downhill direction (unit, xz) — steepest descent */
  function downhill(x, z, out) {
    var e = 2.0;
    var gx = (height(x + e, z) - height(x - e, z)) / (2 * e);
    var gz = (height(x, z + e) - height(x, z - e)) / (2 * e);
    var l = Math.sqrt(gx * gx + gz * gz) + 1e-6;
    out = out || { x: 0, z: 0 };
    out.x = -gx / l; out.z = -gz / l;
    return out;
  }
  CR.downhill = downhill;

  /* how far the ground falls away under the skier (used for air time) */
  CR.groundBelow = function (x, z, y) { return y - height(x, z); };
})();
