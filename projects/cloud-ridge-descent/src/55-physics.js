/* ===========================================================================
   Cloud Ridge Descent — physics (pure, headless-testable)
   The Game module feeds this function; it owns no DOM and no three.js state.
   =========================================================================== */
(function () {
  'use strict';
  var CR = (window.CR = window.CR || {});
  var G_ACC = 9.81;
  var MAX_RATE = 4.4;     // rad/s of body rotation while airborne
  var LAND_TOL = 0.42;    // rad — how close to flat the landing must be

  function wrapPi(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }
  CR.wrapPi = wrapPi;

  /* state: { pos, vel, heading, airborne, airRot, takeoffPitch, pitch, roll,
              crouch, airHeight, maxAir, airTime, stick, steer, dist }        */
  CR.Physics = {
    MAX_RATE: MAX_RATE,
    LAND_TOL: LAND_TOL,
    G: G_ACC,

    step: function (S, dt, events) {
      events = events || {};
      var pos = S.pos, vel = S.vel;

      /* --- steering: the valley axis blended with the steepest descent --- */
      var e = 1.5;
      var cx0 = CR.valleyCentre(pos.z - e), cx1 = CR.valleyCentre(pos.z + e);
      var ax = (cx1 - cx0) / (2 * e), az = 1;
      var al = Math.sqrt(ax * ax + az * az);
      ax /= al; az /= al;
      var want = Math.atan2(ax, az);
      /* self-centring: drifting off the spine pulls the line back */
      var W = CR.valleyWidth(pos.z);
      var off = Math.abs(pos.x - CR.valleyCentre(pos.z)) / W;
      if (off > 0.28) want -= Math.sign(pos.x - CR.valleyCentre(pos.z)) * Math.min(1.15, (off - 0.28) * 2.0);
      var turn = CR.clamp(S.steer, -1, 1) * 0.85;
      want += turn;
      S.heading += wrapPi(want - S.heading) * Math.min(1, dt * 2.6);
      S.turn = turn;

      var fx = Math.sin(S.heading), fz = Math.cos(S.heading);
      var rx = fz, rz = -fx;

      var nrm = CR.normal(pos.x, pos.z, {});
      var slopePitch = Math.atan(-(nrm.x * fx + nrm.z * fz) / nrm.y);

      if (S.airborne) {
        vel.y -= G_ACC * dt;
        vel.x -= vel.x * 0.02 * dt; vel.z -= vel.z * 0.02 * dt;
        S.airTime += dt;
        S.airRot += S.stick * MAX_RATE * dt;
        var h2 = CR.height(pos.x, pos.z);
        S.airHeight = pos.y - h2;
        if (S.airHeight > S.maxAir) S.maxAir = S.airHeight;
        pos.x += vel.x * dt; pos.y += vel.y * dt; pos.z += vel.z * dt;
        var h3 = CR.height(pos.x, pos.z);
        if (pos.y <= h3 + 0.06) {
          /* landing */
          pos.y = h3 + 0.02;
          var nn = CR.normal(pos.x, pos.z, {});
          var vn = vel.x * nn.x + vel.y * nn.y + vel.z * nn.z;
          if (vn < 0) { vel.x -= nn.x * vn; vel.y -= nn.y * vn; vel.z -= nn.z * vn; }
          var err = wrapPi(S.airRot);
          var impact = Math.max(0, -S.vel.y);
          if (Math.abs(err) < LAND_TOL && impact < 66) {
            events.land = { clean: true, err: err, maxAir: S.maxAir, flips: Math.abs(S.airRot) / (Math.PI * 2), airTime: S.airTime, impact: impact };
          } else {
            events.land = { clean: false, err: err, maxAir: S.maxAir, flips: Math.abs(S.airRot) / (Math.PI * 2), airTime: S.airTime, impact: impact };
          }
          S.airborne = false;
          S.airRot = 0; S.airTime = 0; S.maxAir = 0; S.airHeight = 0;
        } else {
          S.pitch = S.takeoffPitch + S.airRot;
          S.roll = CR.damp(S.roll, 0, 4, dt);
        }
      } else {
        /* gravity projected onto the slope */
        var gdotn = -G_ACC * nrm.y;
        var ax2 = -gdotn * nrm.x;
        var ay2 = -G_ACC - gdotn * nrm.y;
        var az2 = -gdotn * nrm.z;
        vel.x += ax2 * dt; vel.y += ay2 * dt; vel.z += az2 * dt;

        var lean = S.stick;
        var tuck = Math.max(0, -lean);
        var stand = Math.max(0, lean);
        S.crouch = CR.damp(S.crouch, tuck * 0.92 + 0.08, 8, dt);
        var kDrag = 0.00215 * (1 - 0.20 * tuck) * (1 + 1.35 * stand);
        var sp = Math.sqrt(vel.x * vel.x + vel.z * vel.z);
        vel.x -= vel.x * kDrag * sp * dt; vel.z -= vel.z * kDrag * sp * dt;
        vel.x -= vel.x * 0.055 * dt; vel.z -= vel.z * 0.055 * dt;
        vel.x += fx * tuck * 0.9 * dt; vel.z += fz * tuck * 0.9 * dt;
        vel.x -= rx * stand * 2.6 * dt; vel.z -= rz * stand * 2.6 * dt;

        var spd = Math.sqrt(vel.x * vel.x + vel.z * vel.z);
        if (spd > 0.4) {
          var grip = Math.min(1, dt * 3.2);
          vel.x += (fx * spd - vel.x) * grip;
          vel.z += (fz * spd - vel.z) * grip;
        }

        vel.y -= G_ACC * dt;
        pos.x += vel.x * dt; pos.y += vel.y * dt; pos.z += vel.z * dt;

        var hh = CR.height(pos.x, pos.z);
        if (pos.y > hh + 0.10) {
          S.airborne = true;
          S.airTime = 0; S.maxAir = 0; S.airRot = 0; S.airHeight = 0;
          S.takeoffPitch = slopePitch;
          events.takeoff = true;
        } else {
          pos.y = hh + 0.02;
          var n2 = CR.normal(pos.x, pos.z, {});
          var vn2 = vel.x * n2.x + vel.y * n2.y + vel.z * n2.z;
          if (vn2 < 0) { vel.x -= n2.x * vn2; vel.y -= n2.y * vn2; vel.z -= n2.z * vn2; }
        }
        S.pitch = slopePitch + lean * 0.30;
        S.roll = -turn * 0.30 - S.steer * 0.12;
      }

      var moved = Math.sqrt(vel.x * vel.x + vel.z * vel.z) * dt;
      S.dist += moved;
      S.speed = Math.sqrt(vel.x * vel.x + vel.z * vel.z);
      return events;
    }
  };
})();
