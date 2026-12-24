// Zero-dependency structure and behaviour checks for A Year in the Valley.
// Run with: node tests/smoke.mjs
import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const read = file => readFileSync(new URL(file, import.meta.url), 'utf8');
const html = read('../index.html');
const css = read('../styles/valley.css');
const embed = read('../embed.js');
const scripts = ['core', 'world', 'sky', 'life', 'audio', 'main'].map(name => ({
  name, src: read('../scripts/' + name + '.js'),
}));

// --- 结构 -------------------------------------------------------------
assert.ok(html.includes('<script src="../_embed/pause-shim.js"></script>'),
  'the host pause protocol shim must be the first script in head');
assert.ok(html.indexOf('pause-shim.js') < html.indexOf('work-commands.js'),
  'the pause shim must come before the command bridge');
assert.ok(html.includes('_embed/work-commands.js'), 'the work must join the host command protocol');
assert.ok(html.includes('viewport-fit=cover'), 'the viewport must opt into safe areas');
assert.ok(/image-rendering:\s*pixelated/.test(css), 'the canvas must stay crisp');
assert.ok(/touch-action:\s*none/.test(css), 'the canvas must own its gestures');

const external = [...html.matchAll(/(?:src|href)="(https?:[^"]+)"/gi)].map(m => m[1]);
assert.deepEqual(external, [], 'the work must not pull anything from a CDN');

for (const s of scripts) {
  new Script(s.src, { filename: 'valley-' + s.name + '.js' });
  assert.ok(html.includes('scripts/' + s.name + '.js'), 'index.html must load scripts/' + s.name + '.js');
}
new Script(embed, { filename: 'valley-embed.js' });
assert.ok(embed.includes('../_embed/runtime.js'), 'embed.js must load the shared runtime');
assert.ok(embed.includes("kind: 'valley-year'"), 'embed.js must announce its kind');

// --- 行为：在打桩的 DOM 里真的把四季地形生成出来 -----------------------
const ctxStub = () => {
  const canvas = { width: 1, height: 1, __img: null };
  const context = {
    imageSmoothingEnabled: false,
    fillStyle: '',
    createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
    getImageData: (x, y, w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
    putImageData: img => { canvas.__img = img; },
    drawImage: () => {},
    fillRect: () => {},
  };
  canvas.getContext = () => context;
  return canvas;
};
const sandbox = {
  console,
  Math, Uint8ClampedArray, Float32Array, Uint32Array, Array, Object, Number, String, JSON,
  document: { createElement: () => ctxStub() },
};
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(scripts[0].src, sandbox, { filename: 'core.js' });
vm.runInContext(scripts[1].src, sandbox, { filename: 'world.js' });

const V = sandbox.Valley;
assert.ok(V, 'core.js and world.js must expose window.Valley');
assert.equal(V.SEASONS.length, 4, 'expected four seasons');
assert.equal(V.SEASON_IDS.join(','), 'spring,summer,autumn,winter');
assert.equal(V.LAYERS.length, 4, 'expected four parallax layers');
assert.equal(V.features.houses.length, 7, 'expected seven houses');
assert.ok(V.features.windmill, 'expected a windmill');

for (let season = 0; season < 4; season++) {
  V.world.ensure(season);
  for (const def of V.LAYERS) {
    const layer = V.layerCache[def.id][season];
    assert.ok(layer, 'missing layer ' + def.id + ' for season ' + season);
    assert.equal(layer.width, V.WW, 'layer width must span the world');
    assert.ok(layer.__img && layer.__img.data.some(v => v === 255),
      'layer ' + def.id + ' must paint opaque pixels in season ' + season);
  }
}
assert.ok(V.ridges.far.some(h => h > 150), 'the far ridge must have real peaks');

console.log('A Year in the Valley smoke checks passed (4 seasons x 4 layers built, ' +
  scripts.length + ' scripts parsed).');
