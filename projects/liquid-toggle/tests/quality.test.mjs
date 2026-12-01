import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const read = path => readFile(new URL(path, root), 'utf8');
const [legacy, math, math2, v4, embed, legacyPage, mathPage, math2Page, v4Page] = await Promise.all([
  read('versions/1.7.3/liquid-toggle.js'),
  read('math-toggle.js'),
  read('math2-toggle.js'),
  read('versions/4.0.0/mercury-switch-v4.js'),
  read('embed.js'),
  read('versions/1.7.3/index.html'),
  read('math.html'),
  read('math2.html'),
  read('versions/4.0.0/index.html')
]);

test('original 1.7.3 remains an independent untouched component', () => {
  assert.match(legacy, /customElements\.define\('liquid-toggle'/);
  assert.match(legacy, /const DT = 1 \/ 120/);
  assert.match(legacy, /_stepBeads\(dt, sh\)/);
  assert.match(legacyPage, /<liquid-toggle id="t"/);
});

test('math engine is forked from the original renderer and interaction model', () => {
  assert.match(math, /customElements\.define\('liquid-toggle-math'/);
  assert.match(math, /const DT = 1 \/ 120/);
  assert.match(math, /_shape\(\)/);
  assert.match(math, /_buildGL\(\)/);
  assert.match(math, /_draw2d\(on\)/);
  assert.match(math, /_emitTrail\(sp\)/);
  assert.match(mathPage, /<liquid-toggle-math id="t"/);
  assert.match(mathPage, /math-toggle\.js\?v=3\.1\.0/);
});

test('math engine models mass and momentum at detachment and reunion', () => {
  assert.match(math, /mass = Math\.min\(r \* r, available\)/);
  assert.match(math, /bodyMassBefore \* s\.v - mass \* vx/);
  assert.match(math, /m\*p\.vx/);
  assert.match(math, /s\.massDetached=Math\.max\(0,s\.massDetached-m\)/);
});

test('math engine includes pressure, gravity, drag, viscosity and capillary forces', () => {
  assert.match(math, /equationOfStatePressure = PHYS\.bulkModulus/);
  assert.match(math, /laplacePressure = PHYS\.surfaceTension/);
  assert.match(math, /airDensity \* PHYS\.dragCoefficient/);
  assert.match(math, /dynamicViscosity \* p\.r/);
  assert.match(math, /capillaryForce = PHYS\.surfaceTension/);
  assert.match(math, /fy = m \* PHYS\.gravity/);
  assert.doesNotMatch(math, /b\.age >= b\.hold/);
});

test('droplet collision and coalescence use mass-weighted momentum equations', () => {
  assert.match(math, /normalImpulse=-\(1\+PHYS\.restitution\)\*vn\/invSum/);
  assert.match(math, /const total=mp\+mq/);
  assert.match(math, /p\.vx=\(mp\*p\.vx\+mq\*q\.vx\)\/total/);
  assert.match(math, /p\.r=Math\.sqrt\(total\)/);
});

test('embed exposes original, math 3.1.0 and math 2.0 engines', () => {
  assert.match(embed, /versions\/1\.7\.3\/index\.html/);
  assert.match(embed, /math\.html/);
  assert.match(embed, /\['legacy','math','math2','v4'\]\.includes\(version\)/);
  assert.match(embed, /math2\.html/);
  assert.doesNotMatch(embed, /sph\.html|sph-toggle|PBF/);
});

test('math preview keeps the embed ready/change handshake', () => {
  assert.match(mathPage, /gongshui:embed:ping/);
  assert.match(mathPage, /gongshui:liquid-toggle:ready/);
  assert.match(mathPage, /gongshui:liquid-toggle:change/);
});


test('math 2.0 is an independent third engine with spin, adaptive stepping and diagnostics', () => {
  assert.ok(math2.includes("customElements.define('liquid-toggle-math2'"));
  assert.ok(math2.includes("_stepAdaptive(DT)"));
  assert.ok(math2.includes("PHYS.maxSubsteps"));
  assert.ok(math2.includes("p.omega-=jt*p.r/Ip"));
  assert.ok(math2.includes("angularMomentum=Ip*p.omega+Iq*q.omega"));
  assert.ok(math2.includes("getPhysicsDiagnostics()"));
  assert.ok(math2.includes("uniform vec2  uMotion;"));
  assert.ok(math2.includes("motionAmp"));
  assert.ok(math2.includes("float meniscus"));
  assert.ok(math2.includes("float flagWide = studioCard"));
  assert.ok(math2.includes("vec3 sharpReflection = env(R)"));
  assert.ok(math2.includes("float roughness = clamp(0.035+0.075*motionAmp"));
  assert.ok(math2.includes("vec3 blurReflection"));
  assert.ok(math2.includes("float softbox = studioCard"));
  assert.ok(math2.includes("float flagWide = studioCard"));
  assert.ok(math2.includes("float capillaryPhase"));
  assert.ok(math2.includes("float verticalStrip = studioCard"));
  assert.ok(math2.includes("float capillary = cos(capillaryPhase)"));
  assert.ok(math2.includes("uMotion, clamp(s.v / 900"));
  assert.ok(math2.includes("dissipated:{air:s.ledger.air,viscosity:s.ledger.viscosity,wall:s.ledger.wall,collision:s.ledger.collision}"));
  assert.ok(math2Page.includes('<liquid-toggle-math2 id="t"'));
  assert.ok(math2Page.includes("math2-toggle.js?v=2.0.4"));
  assert.ok(!math2.includes("customElements.define('liquid-toggle-math'"));
});

test('original and 3.1.0 engines remain independent and untouched by 2.0', () => {
  assert.ok(math.includes("customElements.define('liquid-toggle-math'"));
  assert.ok(!math.includes("liquid-toggle-math2") && !math.includes("_stepAdaptive"));
  assert.ok(legacy.includes("customElements.define('liquid-toggle'"));
});


test('fourth version is an independent WebGL2 mercury implementation', () => {
  assert.match(v4, /customElements\.define\('mercury-switch-v4'/);
  assert.match(v4, /class Sim/);
  assert.match(v4, /getContext\('webgl2'/);
  assert.match(v4, /getContext\('2d'/);
  assert.match(v4, /async enableTilt\(\)/);
  assert.match(v4Page, /<mercury-switch-v4 id="main"/);
  assert.match(v4Page, /mercury-switch-v4\.js\?v=4\.0\.0/);
  assert.match(v4Page, /gongshui:embed:ping/);
  assert.match(embed, /versions\/4\.0\.0\/index\.html/);
  assert.ok(!v4.includes("customElements.define('liquid-toggle'"));
  assert.ok(!v4.includes("customElements.define('liquid-toggle-math'"));
});


test('Math 2.0.4 keeps idle reflections still and bounds the main-body travel', () => {
  assert.match(math2, /maxSpeed = Math\.abs\(s\.v\)/);
  assert.match(math2, /_updatePhysicsDiagnostics\(this\._shape\(\)\)/);
  assert.match(math2, /_updatePhysicsDiagnostics\(sh = this\._shape\(\)\)/);
  assert.match(math2, /\(0\.006\+0\.012\*motionAmp\)\*motionAmp\*m/);
});
