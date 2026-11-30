import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const read = path => readFile(new URL(path, root), 'utf8');
const [legacy, math, embed, legacyPage, mathPage] = await Promise.all([
  read('versions/1.7.3/liquid-toggle.js'),
  read('math-toggle.js'),
  read('embed.js'),
  read('versions/1.7.3/index.html'),
  read('math.html')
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
  assert.match(math, /mDrop \* p\.vx/);
  assert.match(math, /s\.massDetached = Math\.max\(0, s\.massDetached - mDrop\)/);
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
  assert.match(math, /normalImpulse = -\(1 \+ PHYS\.restitution\) \* vn \/ invSum/);
  assert.match(math, /const total = mp \+ mq/);
  assert.match(math, /p\.vx = \(mp \* p\.vx \+ mq \* q\.vx\) \/ total/);
  assert.match(math, /p\.r = Math\.sqrt\(total\)/);
});

test('embed exposes only original and math engines', () => {
  assert.match(embed, /versions\/1\.7\.3\/index\.html/);
  assert.match(embed, /math\.html/);
  assert.match(embed, /const next = version === 'legacy' \? 'legacy' : 'math'/);
  assert.doesNotMatch(embed, /sph\.html|sph-toggle|PBF/);
});

test('math preview keeps the embed ready/change handshake', () => {
  assert.match(mathPage, /gongshui:embed:ping/);
  assert.match(mathPage, /gongshui:liquid-toggle:ready/);
  assert.match(mathPage, /gongshui:liquid-toggle:change/);
});
