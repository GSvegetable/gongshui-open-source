/* ===========================================================================
   Cloud Ridge Descent — gameplay: input, scoring, camera, HUD
   =========================================================================== */
(function () {
  'use strict';
  var CR = (window.CR = window.CR || {});
  var THREE = window.THREE;

  function Game(canvas, hud) {
    this.canvas = canvas;
    this.hud = hud;
    var qs = (location.search.match(/q=(low|high)/) || [])[1];
    var q = qs || 'high';
    this.quality = q;
    var rs = (location.search.match(/rs=([0-9.]+)/) || [])[1];
    this.fixedScale = !!rs;
    this.renderScale = rs ? parseFloat(rs) : undefined;
    this.engine = new CR.Engine(canvas, { quality: q });

    /* --- golden hour sun, low and slightly to the left --- */
    var el = 20.0 * Math.PI / 180, az = -20 * Math.PI / 180;
    this.sun = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).normalize();
    var u = this.engine.shared;
    u.uSunDir.value.copy(this.sun);
    u.uSunColor.value.setRGB(4.20, 3.58, 2.92);
    u.uSkyColor.value.setRGB(0.21, 0.30, 0.52);
    u.uGroundColor.value.setRGB(0.08, 0.10, 0.14);
    u.uFogColor.value.setRGB(0.55, 0.60, 0.74);
    u.uFogDensity.value = 0.00009;
    this.engine.skyMat.uniforms.uCloudLit.value.setRGB(1.78, 1.62, 1.45);
    this.engine.skyMat.uniforms.uCloudDark.value.setRGB(0.17, 0.20, 0.30);
    this.engine.renderSkyLut();

    /* debug overrides for calibration: ?exp= &bloom= &th= &ray= &lut= &fog= &sun= */
    var p = new URLSearchParams(location.search);
    var cu = this.engine.compMat.uniforms;
    if (p.has('exp')) cu.uExposure.value = parseFloat(p.get('exp'));
    if (p.has('bloom')) cu.uBloomAmt.value = parseFloat(p.get('bloom'));
    if (p.has('th')) this.engine.brightMat.uniforms.uThreshold.value = parseFloat(p.get('th'));
    if (p.has('ray')) cu.uRayAmt.value = parseFloat(p.get('ray'));
    if (p.has('lut')) { this.engine.lutMat.uniforms.uIntensity.value = parseFloat(p.get('lut')); this.engine.renderSkyLut(); }
    if (p.has('fog')) u.uFogDensity.value = parseFloat(p.get('fog'));
    if (p.has('sun')) u.uSunColor.value.setRGB(parseFloat(p.get('sun')), parseFloat(p.get('sun')) * 0.78, parseFloat(p.get('sun')) * 0.57);
    if (p.has('sky')) u.uSkyColor.value.setRGB(parseFloat(p.get('sky')), parseFloat(p.get('sky')) * 1.3, parseFloat(p.get('sky')) * 1.85);
    this.dbg = p;

    /* --- state --- */
    var z0 = parseFloat((location.search.match(/z=([0-9.]+)/) || [])[1] || '0');
    var x0 = CR.valleyCentre(z0);
    this.S = {
      pos: new THREE.Vector3(x0, CR.height(x0, z0) + 0.05, z0),
      vel: new THREE.Vector3(0, 0, 0),
      heading: 0, airborne: false, airRot: 0, takeoffPitch: 0,
      pitch: 0, roll: 0, crouch: 0, airHeight: 0, maxAir: 0, airTime: 0,
      stick: 0, steer: 0, dist: 0, speed: 0, turn: 0
    };
    this.score = 0;
    this.combo = 0;
    this.best = 0;
    this.crashT = 0;
    this.flash = 0;
    this.timeScale = 1;
    this.speed01 = 0;
    this.trackAcc = 0;
    this.camPos = new THREE.Vector3();
    this.look = new THREE.Vector3();
    this.camRoll = 0;
    this.shake = 0;
    this.started = false;
    this.crashSpin = 0;
    this.simSteps = parseInt((location.search.match(/sim=([0-9]+)/) || [])[1] || '0', 10);
    /* manual mode: the render loop stops after one frame so a headless
       browser can drive it frame by frame (fast, deterministic captures). */
    this.manual = /(\?|&)manual=1/.test(location.search);
    this.crashReason = '';

    this.engine.camera.position.set(this.S.pos.x, this.S.pos.y + 4, this.S.pos.z - 9.2);
    this.camPos.copy(this.engine.camera.position);
    this.look.copy(this.S.pos);

    this.bindInput();
    this.resize();
    window.addEventListener('resize', function () { this.resize(); }.bind(this));

    var self = this;
    this.frameTimes = [];
    this.lastT = performance.now();
    requestAnimationFrame(function (t) { self.loop(t); });
  }

  /* advance + render exactly one frame (manual mode / headless capture) */
  Game.prototype.renderOnce = function (dt) {
    var now = performance.now();
    if (dt !== undefined) this.lastT = now - dt * 1000;
    this.loop(now);
  };

  Game.prototype.resize = function () {
    var w = window.innerWidth, h = window.innerHeight;
    this.engine.resize(w, h, this.renderScale);
  };

  /* -------------------------------------------------------------- input -- */
  Game.prototype.bindInput = function () {
    var self = this, down = false, originX = 0, originY = 0;
    var c = this.canvas;
    c.style.touchAction = 'none';

    function start(x, y) {
      down = true; originX = x; originY = y;
      self.S.stick = 0; self.S.steer = 0; self.started = true;
    }
    function move(x, y) {
      if (!down) return;
      /* absolute mapping: hold the finger up to keep the nose up */
      self.S.stick = CR.clamp((originY - y) / 78, -1, 1);
      self.S.steer = CR.clamp((x - originX) / 90, -1, 1);
    }
    function end() { down = false; }

    c.addEventListener('pointerdown', function (e) {
      if (c.setPointerCapture) { try { c.setPointerCapture(e.pointerId); } catch (err) {} }
      start(e.clientX, e.clientY); e.preventDefault();
    });
    c.addEventListener('pointermove', function (e) { move(e.clientX, e.clientY); });
    c.addEventListener('pointerup', end);
    c.addEventListener('pointercancel', end);
    c.addEventListener('pointerleave', end);
    c.addEventListener('contextmenu', function (e) { e.preventDefault(); });

    this.keys = {};
    window.addEventListener('keydown', function (e) {
      self.keys[e.code] = true; self.started = true;
      if (e.code === 'Space') e.preventDefault();
    });
    window.addEventListener('keyup', function (e) { self.keys[e.code] = false; });
  };

  /* ------------------------------------------------------------ physics -- */
  Game.prototype.update = function (dt) {
    var k = this.keys || {}, S = this.S;
    if (k['ArrowUp'] || k['KeyW']) S.stick = CR.clamp(S.stick + dt * 2.2, -1, 1);
    if (k['ArrowDown'] || k['KeyS']) S.stick = CR.clamp(S.stick - dt * 2.2, -1, 1);
    if (k['ArrowLeft'] || k['KeyA']) S.steer = CR.clamp(S.steer - dt * 2.4, -1, 1);
    if (k['ArrowRight'] || k['KeyD']) S.steer = CR.clamp(S.steer + dt * 2.4, -1, 1);

    var decay = Math.exp(-dt / 0.55);
    S.stick *= decay;
    S.steer *= decay;

    if (this.crashT > 0) {
      this.crashT -= dt;
      this.timeScale = this.crashT > 0.35 ? 0.42 : 1;
      this.updateCamera(dt);
      this.updateHud();
      return;
    }
    this.timeScale = 1;

    var ev = {};
    CR.Physics.step(S, dt, ev);
    if (ev.takeoff) this.onTakeoff();
    if (ev.land) this.onLand(ev.land);

    /* --- collision with trees --- */
    if (!S.airborne) {
      var tl = this.engine.treeList;
      for (var i = 0; i < tl.length; i += 2) {
        var ddx = tl[i] - S.pos.x, ddz = tl[i + 1] - S.pos.z;
        if (ddx * ddx + ddz * ddz < 3.4) { this.crash('tree'); break; }
      }
    }

    /* --- tracks --- */
    var moved = S.speed * dt;
    this.trackAcc += moved;
    if (this.trackAcc > 0.55 && !S.airborne) {
      this.trackAcc = 0;
      this.engine.addTrack(S.pos.x, S.pos.z, Math.sin(S.heading), Math.cos(S.heading));
    }

    /* --- snow spray off the edges --- */
    if (!S.airborne && S.speed > 6) {
      var rx = Math.cos(S.heading), rz = -Math.sin(S.heading);
      var lateral = Math.abs(S.vel.x * rx + S.vel.z * rz);
      var amount = lateral * 0.12 + Math.max(0, S.stick) * 0.8;
      if (amount > 0.25) {
        this.engine.spawnSpray(S.pos.x - Math.sin(S.heading) * 0.7, S.pos.y + 0.05, S.pos.z - Math.cos(S.heading) * 0.7,
          -S.vel.x * 0.30 + (Math.random() - 0.5) * 2.4, 1.4 + Math.random() * 2.2,
          -S.vel.z * 0.30 + (Math.random() - 0.5) * 2.4, 1, 26, 1.5);
      }
    }

    this.speed01 = CR.clamp((S.speed - 12) / 26, 0, 1);
    this.updateCamera(dt);
    this.updateHud();
  };

  Game.prototype.onTakeoff = function () {
    var S = this.S;
    this.engine.spawnSpray(S.pos.x, S.pos.y, S.pos.z,
      (Math.random() - 0.5) * 5, 1.2 + Math.random() * 2, (Math.random() - 0.5) * 5, 16, 30, 3);
  };

  Game.prototype.onLand = function (L) {
    var S = this.S;
    if (L.clean) {
      var pts = Math.round(L.maxAir * 2.4 + L.flips * 620 + L.airTime * 45);
      var mult = Math.min(10, 1 + this.combo * 0.35);
      this.score += Math.round(pts * mult);
      this.combo++;
      this.flash = 0.05;
      this.shake = Math.min(1, L.maxAir / 60);
      var n = Math.min(70, 14 + Math.round(L.maxAir * 0.9));
      this.engine.spawnSpray(S.pos.x, S.pos.y + 0.1, S.pos.z,
        (Math.random() - 0.5) * 9 - S.vel.x * 0.25, 2.5 + Math.random() * 5,
        (Math.random() - 0.5) * 9 - S.vel.z * 0.25, n, 34, 4.5);
    } else {
      this.crash('landing');
    }
  };

  Game.prototype.crash = function (why) {
    if (this.crashT > 0) return;
    this.crashT = 1.45;
    this.combo = 0;
    this.flash = 0.22;
    this.shake = 1;
    this.crashSpin = (Math.random() - 0.5) * 9;
    this.crashReason = why;
    this.engine.spawnSpray(this.S.pos.x, this.S.pos.y + 0.2, this.S.pos.z,
      (Math.random() - 0.5) * 12, 3 + Math.random() * 6, (Math.random() - 0.5) * 12, 90, 38, 6);
  };

  /* ------------------------------------------------------------- camera -- */
  Game.prototype.updateCamera = function (dt) {
    var eng = this.engine, cam = eng.camera, S = this.S, pos = S.pos, vel = S.vel;
    var spd = Math.sqrt(vel.x * vel.x + vel.z * vel.z);
    var fx = spd > 2 ? vel.x / spd : Math.sin(S.heading);
    var fz = spd > 2 ? vel.z / spd : Math.cos(S.heading);
    var dist = 9.2 + this.speed01 * 3.6;
    var high = 4.0 + this.speed01 * 0.8;
    var tx = pos.x - fx * dist, tz = pos.z - fz * dist;
    var ty = pos.y + high;
    var gh = CR.height(tx, tz) + 1.5;
    if (ty < gh) ty = gh;
    var lam = this.crashT > 0 ? 3.0 : 7.5;
    this.camPos.set(
      CR.damp(this.camPos.x, tx, lam, dt),
      CR.damp(this.camPos.y, ty, lam, dt),
      CR.damp(this.camPos.z, tz, lam, dt)
    );
    cam.position.copy(this.camPos);
    var lookX = pos.x + fx * 9, lookZ = pos.z + fz * 9;
    var lookY = pos.y + 1.6 - S.airHeight * 0.04;
    this.look.set(
      CR.damp(this.look.x, lookX, 8, dt),
      CR.damp(this.look.y, lookY, 8, dt),
      CR.damp(this.look.z, lookZ, 8, dt)
    );
    cam.lookAt(this.look);
    this.shake *= Math.pow(0.02, dt);
    if (this.shake > 0.01) {
      cam.position.x += (Math.random() - 0.5) * this.shake * 0.55;
      cam.position.y += (Math.random() - 0.5) * this.shake * 0.45;
    }
    this.camRoll = CR.damp(this.camRoll, S.roll * 0.35, 6, dt);
    cam.rotateZ(this.camRoll);
    var fov = 58 + this.speed01 * 24;
    if (Math.abs(cam.fov - fov) > 0.05) {
      cam.fov = CR.damp(cam.fov, fov, 3, dt);
      cam.updateProjectionMatrix();
    }
  };

  /* --------------------------------------------------------------- HUD --- */
  Game.prototype.updateHud = function () {
    var h = this.hud, S = this.S;
    var kmh = Math.round(S.speed * 3.6);
    var ah = Math.round(Math.max(0, S.airHeight));
    if (h.lastSpeed !== kmh) { h.speed.textContent = kmh; h.lastSpeed = kmh; }
    if (h.lastHeight !== ah) { h.height.textContent = ah + ' m'; h.lastHeight = ah; }
    if (h.lastScore !== this.score) { h.score.textContent = this.score.toLocaleString('en-US'); h.lastScore = this.score; }
    var cmb = '\u00d7' + (this.combo > 0 ? this.combo : 1);
    if (h.lastCombo !== cmb) { h.combo.textContent = cmb; h.lastCombo = cmb; }
  };

  /* --------------------------------------------------------------- loop -- */
  Game.prototype.loop = function (now) {
    var self = this;
    var raw = Math.max(0, Math.min(0.05, (now - this.lastT) / 1000));
    this.lastT = now;
    var dt = raw * (this.timeScale || 1);
    if (this.simSteps > 1) { for (var s = 0; s < this.simSteps; s++) this.update(dt); }
    else this.update(dt);
    this.flash *= Math.pow(0.02, raw);

    var eng = this.engine, S = this.S;
    eng.shared.uFogY0.value = S.pos.y - 260;
    var deck = -CR.P.BASE * S.pos.z - CR.cliffDrop(S.pos.z) - 520;
    eng.skyMat.uniforms.uCloudY.value = deck;
    eng.updateTerrainOrigin(S.pos);
    eng.updateProps(S.pos);
    eng.updateParticles(raw);
    eng.updateTracks();
    this.poseSkier();

    eng.render(raw, {
      speed01: this.speed01,
      flash: this.flash * 0.5,
      shadowFocus: S.pos
    });

    this.frameTimes.push(raw);
    /* adaptive resolution: a phone needs to react in a second, not in a
       minute, so the window is short and a very long frame drops hard */
    if (!this.fixedScale && this.frameTimes.length > 12) {
      this.frameTimes.shift();
      var sum = 0;
      for (var i = 0; i < this.frameTimes.length; i++) sum += this.frameTimes[i];
      var avg = sum / this.frameTimes.length;
      var sc = this.renderScale;
      if (avg > 0.026 && sc > 0.42) sc = Math.max(0.42, sc - (avg > 0.09 ? 0.22 : 0.07));
      else if (avg < 0.013 && sc < 1) sc = Math.min(1, sc + 0.04);
      if (Math.abs(sc - this.renderScale) > 0.01) {
        this.renderScale = sc;
        this.resize();
        this.frameTimes.length = 0;
      }
    }
    if (this.manual) return;
    requestAnimationFrame(function (t) { self.loop(t); });
  };

  Game.prototype.poseSkier = function () {
    var eng = this.engine, S = eng.skier, St = this.S;
    S.root.position.set(St.pos.x, St.pos.y, St.pos.z);
    S.root.rotation.y = St.heading;
    S.tilt.rotation.x = -St.pitch;
    S.tilt.rotation.z = St.roll;
    if (this.crashT > 0) {
      S.tilt.rotation.x += this.crashSpin * (1.45 - this.crashT);
      S.tilt.rotation.z += this.crashSpin * 0.6 * (1.45 - this.crashT);
      eng.poseSkier({ crouch: 0.85, armLift: 1 });
    } else {
      eng.poseSkier({ crouch: St.crouch, armLift: St.airborne ? 0.8 : 0 });
    }
  };

  CR.Game = Game;
  window.addEventListener('DOMContentLoaded', function () {
    var canvas = document.getElementById('view');
    var hud = {
      speed: document.getElementById('hud-speed'),
      height: document.getElementById('hud-height'),
      score: document.getElementById('hud-score'),
      combo: document.getElementById('hud-combo')
    };
    try {
      window.__game = new CR.Game(canvas, hud);
    } catch (err) {
      var e = document.getElementById('err');
      if (e) { e.style.display = 'block'; e.textContent = String((err && err.stack) || err); }
      throw err;
    }
  });
})();
