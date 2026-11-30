import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const read = path => readFile(new URL(path, root), 'utf8');
const [component, embed, page, sphComponent, sphPage, mathComponent, mathPage] = await Promise.all([
  read('versions/1.7.3/liquid-toggle.js'),
  read('embed.js'),
  read('versions/1.7.3/index.html'),
  read('sph-toggle.js'),
  read('sph.html'),
  read('math-toggle.js'),
  read('math.html')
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

test('component exposes return, pulse and gyro modes with permission-gated device orientation', () => {
  assert.match(component, /setMode\(mode\)/);
  assert.match(component, /enableGyro\(\)/);
  assert.match(component, /DeviceOrientationEvent\.requestPermission/);
  assert.match(component, /gravityX/);
  assert.match(component, /massDetached/);
  assert.match(component, /p\.r = Math\.sqrt\(a1 \+ a2\)/);
});

test('standalone preview exposes return, pulse and gyro mode controls', () => {
  assert.match(page, /data-mode="return"/);
  assert.match(page, /data-mode="pulse"/);
  assert.match(page, /data-mode="gyro"/);
  assert.match(page, /enableGyro\(\)/);
});

test('mode switching, gyro binding, and settled detached droplets have regression coverage', () => {
  assert.match(component, /'mode',\s*'splash-viewport'\]/);
  assert.match(component, /this\._orientation = this\._onOrientation\.bind\(this\)/);
  assert.match(component, /get mode\(\)/);
  assert.match(component, /s\.pulseV \+= on \? 5\.2 : -5\.2/);
  assert.match(component, /const pulseScale = 1 \+ pulse \* 0\.10/);
  assert.match(component, /\(1 \+ st - sq \+ pr \* 0\.8\) \* pulseScale/);
  assert.match(component, /\(1 \+ pr \* 0\.2\) \/ Math\.pow\(Math\.max\(1 \+ st - sq, 0\.5\), 0\.9\) \* pulseScale/);
  assert.doesNotMatch(component, /pulse \* 0\.18|pulse \* 0\.055/);
  assert.match(component, /this\._mode === 'pulse' \? Math\.abs\(s\.pulse\) \* 2\.2 : 0/);
  assert.match(component, /this\._mode === 'pulse' \? 3 : 7/);
  assert.match(component, /lerp\(130, 640, sf\)/);
  assert.match(component, /this\._mode === 'pulse' \? rnd\(2\.8, 3\.8\)/);
  assert.match(component, /this\._mode === 'pulse' \? 0\.72/);
  assert.match(component, /this\._mode === 'pulse' \? rnd\(0, Math\.PI \* 2\)/);
  assert.match(component, /lerp\(650, 1450, sf\)/);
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


test('mercury keeps a thin edge transition while filling more of the droplet face', () => {
  assert.match(component, /pow\(clamp\(1\.0 \+ d \/ reff, 0\.0, 1\.0\), 1\.5\)/);
  assert.match(component, /mc \*= 0\.995 \+ 0\.005 \* fr/);
  assert.match(component, /opaque conductor/);
  assert.match(component, /float studioCard\(vec3 r, vec3 direction/);
  assert.match(component, /Broad rectangular softbox/);
  assert.match(component, /Tall strip light/);
});


test('standalone droplets use viewport-wide bounds while embeds remain locally contained', () => {
  assert.match(component, /:host\(\[splash-viewport\]\) canvas\{position:fixed/);
  assert.match(component, /_particleBounds\(\)/);
  assert.match(component, /window\.innerWidth/);
  assert.match(page, /splash-viewport/);
  assert.match(page, /脉冲模式：液滴向屏幕四周飞散/);
  assert.doesNotMatch(page, /飞溅液滴会在短暂停留后回到主体/);
  assert.match(page, /removeAttribute\('splash-viewport'\)/);
  assert.match(embed, /1\.7\.3/);
});


test('2.0.0 uses a fixed-step PBF particle solver and GPU metaball surface', () => {
  assert.match(sphComponent, /customElements\.define\('mercury-sph-toggle'/);
  assert.match(sphComponent, /const MAX=128,H=13\.2,R=4\.35,DT=1\/120/);
  assert.match(sphComponent, /densityAverage\(\)/);
  assert.match(sphComponent, /solve\(\)/);
  assert.match(sphComponent, /XSPH viscosity/);
  assert.match(sphComponent, /uniform2fv\(this\.u\.pos,this\.pos\)/);
  assert.match(sphComponent, /getContext\('webgl2'/);
  assert.match(sphComponent, /getContext\('2d'/);
});

test('embed API switches between the preserved 1.7.3 engine and SPH 2.0.0', () => {
  assert.match(embed, /setVersion\(version\)/);
  assert.match(embed, /versions\/1\.7\.3\/index\.html/);
  assert.match(embed, /sph\.html/);
  assert.match(sphPage, /sph-toggle\.js\?v=2\.0\.1/);
  assert.match(sphPage, /gongshui:embed:ping/);
  assert.match(sphPage, /gongshui:liquid-toggle:ready/);
});

test('legacy implementation is preserved independently from the new engine', () => {
  assert.match(page, /data-mode="return"/);
  assert.match(page, /data-mode="pulse"/);
  assert.match(page, /data-mode="gyro"/);
  assert.match(component, /customElements\.define\('liquid-toggle'/);
});


test('particle fluid uses damped centroid control and bounded post-solve velocity', () => {
  assert.match(sphComponent, /const ax=clamp\(\(this\.target-cx\)\*8-vx\*6/);
  assert.match(sphComponent, /speed>250/);
  assert.match(sphComponent, /XSPH viscosity is applied after reconstructing velocity/);
  assert.doesNotMatch(sphComponent, /\(c\.x-this\.pos\[k\]\)\*1\.7/);
});


test('3.0.0 math engine implements a real-time WCSPH force model', () => {
  assert.match(mathComponent, /customElements\.define\('mercury-math-toggle'/);
  assert.match(mathComponent, /rho_i=sum_j m_j W_ij/);
  assert.match(mathComponent, /Tait EOS/);
  assert.match(mathComponent, /this\.pressure\[i\]=Math\.max\(0,/);
  assert.match(mathComponent, /this\.gradKernel/);
  assert.match(mathComponent, /this\.lapKernel/);
  assert.match(mathComponent, /this\.kappa/);
  assert.match(mathComponent, /AIR\*CD\*AREA/);
  assert.match(mathComponent, /DT=1\/240/);
  assert.match(mathComponent, /getContext\('webgl2'/);
  assert.match(mathPage, /math-toggle\.js\?v=3\.0\.0/);
  assert.match(mathPage, /gongshui:embed:ping/);
});

test('embed API can switch between legacy, PBF and WCSPH engines', () => {
  assert.match(embed, /version === 'math' \? 'math' : 'sph'/);
  assert.match(embed, /version === 'math' \? '3\.0\.0' : '2\.0\.1'/);
  assert.ok(embed.includes("const next = version === 'legacy' ? 'legacy' : version === 'math' ? 'math' : 'sph'"));
});
