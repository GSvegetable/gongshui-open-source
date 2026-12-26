/* Headless simulation harness: no DOM, no WebGL. */
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const sandbox = { window: {}, console, Math, Date, performance: { now: () => Date.now() } };
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
['src/00-core.js', 'src/55-physics.js'].forEach(f => {
  vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), sandbox, { filename: f });
});
const CR = sandbox.window.CR;

function profile() {
  console.log('--- course profile ---');
  let rows = [];
  for (let z = 0; z < 2600; z += 25) {
    const x = CR.valleyCentre(z);
    const h = CR.height(x, z);
    const h2 = CR.height(x, z + 5);
    const slope = (h2 - h) / 5;
    rows.push({ z, h: +h.toFixed(1), slope: +slope.toFixed(3) });
  }
  // print every 4th row
  rows.forEach((r, i) => { if (i % 4 === 0) console.log('z=' + r.z, 'h=' + r.h, 'slope=' + r.slope); });
}

function run(stick, seconds, z0) {
  z0 = z0 || 0;
  const x0 = CR.valleyCentre(z0);
  const S = {
    pos: { x: x0, y: CR.height(x0, z0) + 0.05, z: z0 },
    vel: { x: 0, y: 0, z: 0 },
    heading: 0, airborne: false, airRot: 0, takeoffPitch: 0,
    pitch: 0, roll: 0, crouch: 0, airHeight: 0, maxAir: 0, airTime: 0,
    stick: 0, steer: 0, dist: 0, speed: 0, turn: 0
  };
  const dt = (process.env.SIMDT ? parseFloat(process.env.SIMDT) : 1 / 120);
  const steps = Math.round(seconds / dt);
  const events = [];
  let lastTakeoff = null;
  let maxSpeed = 0, minSpeed = 99;
  for (let i = 0; i < steps; i++) {
    S.stick = stick !== undefined ? stick : 0;
    const ev = {};
    CR.Physics.step(S, dt, ev);
    if (ev.takeoff) { lastTakeoff = { z: S.pos.z, y: S.pos.y, sp: S.speed }; }
    if (ev.land) {
      events.push({
        z: +S.pos.z.toFixed(0), air: +L_or(ev.land.maxAir).toFixed(1),
        clean: ev.land.clean, err: +(ev.land.err * 57.3).toFixed(0),
        sp: +S.speed.toFixed(1), t: +ev.land.airTime.toFixed(2),
        drop: lastTakeoff ? +(lastTakeoff.y - S.pos.y).toFixed(1) : 0
      });
    }
    maxSpeed = Math.max(maxSpeed, S.speed);
    if (S.pos.y < 1e9) minSpeed = Math.min(minSpeed, S.speed);
  }
  function L_or(v) { return v; }
  console.log('--- run stick=' + stick + ' ---');
  console.log('end z=' + S.pos.z.toFixed(0), 'y=' + S.pos.y.toFixed(0),
    'dist=' + S.dist.toFixed(0), 'maxSpeed=' + (maxSpeed * 3.6).toFixed(0) + 'km/h',
    'endSpeed=' + (S.speed * 3.6).toFixed(0) + 'km/h', 'airborne=' + S.airborne);
  console.log('landings:');
  events.forEach(e => console.log('  z=' + e.z, 'air=' + e.air + 'm', 'drop=' + e.drop + 'm',
    'clean=' + e.clean, 'err=' + e.err + 'deg', 'spd=' + (e.sp * 3.6).toFixed(0), 'airT=' + e.t));
  return { S, events, maxSpeed };
}

profile();
run(0, 60);
run(-1, 60);
run(0, 25, 1180);
