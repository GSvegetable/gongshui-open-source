// Zero-dependency structure checks for Cold Kindling (2.4.0, multi-file).
// Run with: node tests/smoke.mjs
import { existsSync, readFileSync } from 'node:fs';
import { Script, runInNewContext } from 'node:vm';
import assert from 'node:assert/strict';

const read = file => readFileSync(new URL(file, import.meta.url), 'utf8');
const base = read('../index.html');
const embed = read('../embed.js');
const jsFiles = ['util', 'shaders', 'flower', 'fx', 'engine', 'main'];
const src = Object.fromEntries(jsFiles.map(name => [name, read('../js/' + name + '.js')]));
const allCode = Object.values(src).join('\n');

// Every classic script compiles (no ES modules: the work must run from file://)
for (const name of jsFiles) new Script(src[name], { filename: name + '.js' });
new Script(embed, { filename: 'coldfire-embed.js' });

// Execute the geometry builder with a minimal WebGL buffer mock.
// Syntax-only checks missed a runtime ReferenceError in uploadPetal/addRim.
const flowerRuntime = { window: {} };
runInNewContext(src.util, flowerRuntime, { filename: 'util.js' });
runInNewContext(src.flower, flowerRuntime, { filename: 'flower.js' });
let mockBufferId = 0;
const mockGL = {
  ARRAY_BUFFER: 0x8892, ELEMENT_ARRAY_BUFFER: 0x8893, STATIC_DRAW: 0x88E4,
  createBuffer() { return { id: ++mockBufferId }; },
  bindBuffer() {},
  bufferData() {}
};
const builtFlower = flowerRuntime.window.CF.Flower.build(mockGL);
const outerPetals = builtFlower.petals.filter(p => p.ring === 'outer');
assert.ok(new Set(outerPetals.map(p => p.az)).size > 1, 'outer petals are not locked to a perfect radial pattern');
assert.ok(new Set(outerPetals.map(p => p.r0)).size > 1, 'outer petals have individual radial offsets');
assert.ok(new Set(outerPetals.map(p => p.y0)).size > 1, 'outer petals have individual height offsets');
assert.equal(builtFlower.petals.length, 18, 'all 18 petals build without runtime errors');
assert.equal(builtFlower.sepals.length, 5, 'all five sepals build without runtime errors');
assert.equal(builtFlower.stamens.length, 88, 'all 88 stamens build without runtime errors');
assert.ok(builtFlower.core.mesh.count > 0, 'the flower center produces drawable geometry');
assert.ok(mockBufferId > 0, 'the geometry builder uploads WebGL buffers');

// Entry page is a pure skeleton: two canvases and the six scripts, nothing inline
const heads = base.split('<script').slice(1).map(chunk => chunk.split('>')[0]);
assert.equal(heads.filter(head => !head.includes('src=')).length, 0, 'no inline script: all logic lives in js/*.js');
for (const name of jsFiles) {
  assert.ok(base.includes('<script src="./js/' + name + '.js"></script>'), 'index.html loads js/' + name + '.js');
  assert.ok(existsSync(new URL('../js/' + name + '.js', import.meta.url)), 'js/' + name + '.js exists');
}

// Pause protocol: shim first in <head>
assert.ok(base.includes('<script src="../_embed/pause-shim.js"></script>'), 'the work must load the pause shim');
assert.ok(base.indexOf('pause-shim.js') < base.indexOf('<meta charset'), 'the pause shim must come first in <head>');

// No external assets, no embedded bitmaps anywhere
for (const [name, text] of [['index.html', base], ['embed.js', embed], ...Object.entries(src).map(([k, v]) => ['js/' + k + '.js', v])]) {
  const external = [...text.matchAll(/(?:src|href)="(https?:[^"]+)"/gi)].map(m => m[1]);
  assert.deepEqual(external, [], name + ' must not pull anything from a CDN');
  assert.ok(!/data:image/.test(text), name + ' must stay texture free: every petal is geometry');
}

// Head metadata
assert.ok(base.includes('viewport-fit=cover'), 'the viewport must opt into safe areas');
assert.ok(base.includes('<meta name="description"'), 'the work needs a description meta');
assert.ok(base.includes('<meta charset'), 'the work needs a charset');
assert.ok(/<title>冷焰 · Cold Kindling<\/title>/.test(base), 'the title must carry the work name');

// No chrome: only two canvases in <body>
const body = base.slice(base.indexOf('<body>'), base.indexOf('<script', base.indexOf('<body>')));
assert.ok(!/<(div|span|button|p|h1|a|header)\b/i.test(body), 'the page must carry no text, buttons or extra elements');
assert.equal((body.match(/<canvas/g) || []).length, 2, 'the page has one WebGL canvas and one particle canvas');

// Renderer facts
assert.ok(src.main.includes("getContext('webgl'"), 'the work renders with WebGL');
assert.ok(src.main.includes("getContext('2d')"), 'the particle layer is drawn with Canvas 2D');
assert.ok(src.flower.includes('function buildPetal'), 'petals are generated geometry');
assert.ok(src.flower.includes('var N_ST = 88;'), 'the flower carries 88 stamens');
assert.ok(src.flower.includes('var st = 0; st < 3'), 'the flower has a restrained three-part central pistil');
assert.ok(src.flower.includes('var cTop = [0.42, 0.32, 0.15]'), 'anthers carry muted pollen-gold coloration');
assert.ok(!src.flower.includes('var NC = 64'), 'the flower center avoids the over-dense 64-carpel pinecone cluster');
for (const ring of ["id: 'outer', count: 5", "id: 'mid', count: 5", "id: 'inner', count: 5", "id: 'inner2', count: 3"]) {
  assert.ok(src.flower.includes(ring), 'petal whorl present: ' + ring);
}
assert.ok(src.flower.includes('notch'), 'petals carry a notched tip');
assert.ok(src.flower.includes('recurve'), 'petals recurve at the tip');
assert.ok(src.flower.includes('sideMesh'), 'petals carry a thin physical rim');
assert.ok(src.flower.includes('px - nx * 0.009'), 'petal rims connect the two thin shells');
assert.ok(src.flower.includes('backMesh: { buf: backBuf'), 'petals have a separately offset underside shell');
assert.ok(src.engine.includes('if (p.geo.backMesh) bindPetal(p.geo.backMesh);'), 'underside shell uses the same burn shader as the surface');
assert.ok(src.engine.includes('if (p.geo.sideMesh) bindPetal(p.geo.sideMesh);'), 'petal rims use the same burn shader as the surface');
assert.ok(src.shaders.includes('float edgeThin = smoothstep(0.30, 0.98, av);'), 'thin petal edges transmit more back light');
assert.ok(src.engine.includes('resolveCollisions'), 'flying petals resolve collisions');
assert.ok(src.engine.includes('U.mulberry32(20261230)'), 'motion randomness is seeded and repeatable');
assert.ok(src.engine.includes('var releaseGroups = [[1, 2, 3, 4], [5, 6, 7, 8, 9], [10, 11, 12, 13, 14], [15, 16, 17]]'), 'petals shed in botanical layers from outer to inner');
assert.ok(src.engine.includes('group[oi] = group[oj]'), 'release order is randomized within each petal layer');
assert.ok(src.engine.includes('if (s === 4 || s === 9 || s === 14)'), 'layer transitions have natural breathing gaps');
assert.ok(src.engine.includes('var sharedGust ='), 'falling petals respond to a shared, coherent air current');
assert.ok(src.engine.includes('var schedule = [SCHEDULE[0]].concat(order)'), 'the hero petal stays first while the remaining release order is shuffled');
assert.ok(src.engine.includes('flutterAngle'), 'free petals use damped flutter rather than continuous spinning');
assert.ok(src.engine.includes('syncFreePetalModel(a); syncFreePetalModel(b);'), 'collision corrections refresh petal transforms before surface sampling');
assert.ok(src.engine.includes("type: 'hero'"), 'one petal flies at the viewer and burns open in the middle');
assert.ok(src.engine.includes('spotField'), 'the hero opening is a centre-out burn');
assert.ok(src.fx.includes('this.MAX'), 'glow particles live in a fixed-size pool');
assert.ok(src.fx.includes('ctx.scale(1.18'), 'smoke sprites have organic, non-circular silhouettes');
assert.ok(src.fx.includes('ctx.lineTo(fxp, fyp)'), 'ash flecks use irregular polygon silhouettes');
assert.ok(src.shaders.includes('burnField'), 'the burning front lives in the petal fragment shader');

// Embed entry
assert.ok(embed.includes('../_embed/runtime.js'), 'embed.js must load the shared runtime');
assert.ok(embed.includes("kind: 'coldfire'"), 'embed.js must announce its kind');
assert.ok(embed.includes("src: './index.html'"), 'embed.js must mount the entry page');

console.log('Cold Kindling 2.6.0 smoke checks passed (6 classic scripts, deterministic petal motion, geometry flower, pause protocol, no external assets, no chrome).');
