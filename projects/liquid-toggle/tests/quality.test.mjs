import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const read = path => readFile(new URL(path, root), 'utf8');
const [component, embed, page] = await Promise.all([
  read('liquid-toggle.js'),
  read('embed.js'),
  read('index.html')
]);

test('component is a dependency-free custom element', () => {
  assert.match(component, /customElements\.define\('liquid-toggle'/);
  assert.match(component, /static get observedAttributes\(\)/);
  assert.doesNotMatch(component, /\bfetch\s*\(|XMLHttpRequest|import\s*\(/);
});

test('renderer has a WebGL2 path and a Canvas 2D fallback', () => {
  assert.match(component, /getContext\('webgl2'/);
  assert.match(component, /getContext\('2d'/);
  assert.match(component, /this\.classList\.add\('is-fallback'\)/);
});

test('animation uses fixed-step physics and sleeps when settled', () => {
  assert.match(component, /const DT = 1 \/ 120/);
  assert.match(component, /while \(this\._acc >= DT/);
  assert.match(component, /if \(this\._settled\(\)\) \{ this\._running = false; return; \}/);
});

test('switch exposes accessible and form-associated state', () => {
  assert.match(component, /setAttribute\('role', 'switch'\)/);
  assert.match(component, /setAttribute\('aria-checked', String\(on\)\)/);
  assert.match(component, /formResetCallback\(\)/);
  assert.match(component, /formDisabledCallback\(disabled\)/);
  assert.match(component, /formStateRestoreCallback\(state\)/);
  assert.match(component, /composed: true/);
});

test('embed loader validates both iframe source and origin', () => {
  assert.match(embed, /event\.source !== frame\.contentWindow \|\| event\.origin !== frameOrigin/);
  assert.match(embed, /detail: \{ kind: 'liquid-toggle'/);
  assert.match(embed, /setChecked\(checked\)/);
  assert.match(embed, /onChange\(listener\)/);
  assert.match(embed, /destroy\(\)/);
});

test('standalone preview supports the host readiness handshake', () => {
  assert.match(page, /event\.source\s*!==\s*window\.parent/);
  assert.match(page, /gongshui:embed:ping/);
  assert.match(page, /gongshui:liquid-toggle:ready/);
});

test('component exposes three physical modes and permission-gated device orientation', () => {
  assert.match(component, /setMode\(mode\)/);
  assert.match(component, /enableGyro\(\)/);
  assert.match(component, /DeviceOrientationEvent\.requestPermission/);
  assert.match(component, /gravityX/);
  assert.match(component, /massDetached/);
  assert.match(component, /p\.r = Math\.sqrt\(a1 \+ a2\)/);
});

test('standalone preview exposes all three mode controls', () => {
  assert.match(page, /data-mode="return"/);
  assert.match(page, /data-mode="settle"/);
  assert.match(page, /data-mode="gyro"/);
  assert.match(page, /enableGyro\(\)/);
});

test('mode switching, gyro binding, and settled detached droplets have regression coverage', () => {
  assert.match(component, /'mode'\]/);
  assert.match(component, /this\._orientation = this\._onOrientation\.bind\(this\)/);
  assert.match(component, /get mode\(\)/);
  assert.match(component, /this\._mode === 'settle' \? 0 : 55/);
  assert.match(component, /lerp\(130, 640, sf\)/);
  assert.match(component, /this\._mode === 'gyro' && detached \? s\.gx \* 270 : 0/);
  assert.match(component, /this\._mode === 'gyro' \? \(detached \? s\.gy \* 270 : 0\)/);
  assert.doesNotMatch(component, /this\._mode === 'gyro' \? lerp\(XL, XR/);
  assert.doesNotMatch(component, /this\._mode === 'gyro' && !s\.drag/);
  assert.doesNotMatch(component, /s\.ag < 0\.01 && !s\.beads\.length/);
  assert.match(page, /-webkit-tap-highlight-color:transparent/);
  assert.match(page, /postMessage\(\{ type: 'gongshui:liquid-toggle:ready' \}, '\*'\)/);
  assert.match(embed, /frame\.loading = script\.getAttribute\('data-loading'\) \|\| 'eager'/);
});

test('standalone controller script parses and registers all three mode buttons', () => {
  const controller = page.match(/<script>\s*([\s\S]*?)<\/script>/);
  assert.ok(controller, 'inline controller script exists');
  assert.match(controller[1], /querySelectorAll\('\[data-mode\]'\)\.forEach/);
  assert.match(controller[1], /enableGyro\(\)/);
  assert.match(controller[1], /setMode\(mode\)/);
  assert.doesNotMatch(controller[1], /\n    }\n    }\n  }\);/);
});


test('mercury material reads as opaque reflective metal, not a transparent shell', () => {
  assert.match(component, /opaque conductor/);
  assert.match(component, /broad and tight highlights/);
  assert.match(component, /smoothstep\(0\.68, 0\.94, key\)/);
  assert.doesNotMatch(component, /fr \* 0\.12 \* mix\(vec3\(0\.88\), uGlow/);
  assert.doesNotMatch(component, /mc \*= 0\.80 \+ 0\.20 \* smoothstep/);
});


test('mercury reflections use shaped studio cards instead of circular glow blobs', () => {
  assert.match(component, /float studioCard\(vec3 r, vec3 direction/);
  assert.match(component, /Broad rectangular softbox/);
  assert.match(component, /Tall strip light/);
  assert.match(component, /restrained dark reflector/);
  assert.match(component, /pow\(nh, 190\.0\) \* 0\.18/);
  assert.doesNotMatch(component, /smoothstep\(0\.68, 0\.94, key\)/);
});
