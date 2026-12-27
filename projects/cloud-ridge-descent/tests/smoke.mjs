// Zero-dependency structure and behaviour checks for Cloud Ridge Descent.
// Run with: node tests/smoke.mjs
import { readFileSync } from 'node:fs';
import { Script, createContext } from 'node:vm';
import assert from 'node:assert/strict';

const read = file => readFileSync(new URL(file, import.meta.url), 'utf8');
const html = read('../index.html');
const embed = read('../embed.js');
const modules = ['00-core', '10-shaders-core', '20-shaders-scene', '30-shaders-post',
  '40-engine', '45-engine-fx', '50-hd', '55-physics', '60-game'];

// --- structure --------------------------------------------------------
assert.ok(html.includes('<script src="../_embed/pause-shim.js"></script>'),
  'the host pause protocol shim must be the first script in head');
assert.ok(html.includes('viewport-fit=cover'), 'the viewport must opt into safe areas');
assert.ok(/touch-action:\s*none/.test(html), 'the canvas must own its gestures');
assert.ok(html.includes('id="hud-speed"'), 'the speed readout must exist');
assert.ok(!/<button/i.test(html), 'the work is played with gestures only - no buttons');

const external = [...html.matchAll(/(?:src|href)="(https?:[^"]+)"/gi)].map(m => m[1]);
assert.deepEqual(external, [], 'the work must not pull anything from a CDN');

for (const m of modules) {
  new Script(read('../src/' + m + '.js'), { filename: 'cloud-ridge-' + m + '.js' });
  assert.ok(html.includes('src/' + m + '.js'), 'index.html must load src/' + m + '.js');
}
assert.ok(html.includes('vendor/three-r149.min.js'), 'index.html must load the vendored three.js');
new Script(embed, { filename: 'cloud-ridge-embed.js' });
assert.ok(embed.includes('../_embed/runtime.js'), 'embed.js must load the shared runtime');
assert.ok(embed.includes("kind: 'cloud-ridge-descent'"), 'embed.js must announce its kind');

// --- behaviour: the terrain field must be finite and strictly downhill --
// Load every module except the game itself, with just enough of a browser.
// Only Vector3 is constructed at load time (45-engine-fx), so stub just that.
const noop = () => {};
const ctx = createContext({
  window: { THREE: { Vector3: class {} } }, console, location: { search: '' },
  addEventListener: noop, document: { addEventListener: noop }
});
for (const m of modules.filter(m => m !== '60-game')) {
  new Script(read('../src/' + m + '.js'), { filename: m + '.js' }).runInContext(ctx);
}
const CR = ctx.window.CR;
assert.ok(CR, 'the core module must publish window.CR');

let prev = Infinity;
for (let z = 0; z < 4000; z += 25) {
  const h = CR.height(CR.valleyCentre(z), z);
  assert.ok(Number.isFinite(h), 'the terrain height must be finite at z=' + z);
  assert.ok(h < prev, 'the course must descend monotonically at z=' + z);
  prev = h;
}

// --- behaviour: the physics step must stay finite ---------------------
const state = {
  pos: { x: CR.valleyCentre(0), y: CR.height(CR.valleyCentre(0), 0) + 0.05, z: 0 },
  vel: { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } },
  heading: 0, airborne: false, stick: 0, steer: 0, speed: 0, dist: 0
};
let ok = true;
for (let i = 0; i < 900; i++) {
  CR.Physics.step(state, 1 / 60);
  if (!Number.isFinite(state.pos.y) || !Number.isFinite(state.vel.z)) { ok = false; break; }
}
assert.ok(ok, 'the physics step must stay finite for 15 seconds of free rolling');
assert.ok(state.vel.z > 0, 'the snowball must accelerate downhill');
assert.ok(state.speed * 3.6 > 30, 'the snowball must reach a real speed, got ' + (state.speed * 3.6).toFixed(1) + ' km/h');
assert.ok(state.r > 0.45, 'the snowball must grow as it rolls');

console.log('Cloud Ridge Descent smoke test passed.');
