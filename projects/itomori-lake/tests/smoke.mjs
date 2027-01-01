// Zero-dependency structure checks for Itomori Lake (v4 · live scene).
// Run with: node projects/itomori-lake/tests/smoke.mjs
import { existsSync, readFileSync, statSync, mkdtempSync, copyFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';

const read = file => readFileSync(new URL(file, import.meta.url), 'utf8');
const size = file => statSync(new URL(file, import.meta.url)).size;
const here = file => new URL('../' + file, import.meta.url);

const html = read('../index.html');
const embed = read('../embed.js');

// ---- 脚本：站外脚本只有 pause-shim，其余全是本地模块 ----
const external = [...html.matchAll(/<script[^>]*\bsrc="([^"]+)"/g)].map(m => m[1]);
assert.deepEqual(external, ['../_embed/pause-shim.js', './app/main.js'], 'the only scripts are the pause shim and the local app module');
assert.ok(external.every(src => !/^(https?:)?\/\//.test(src)), 'every script is served from this work');
const shimAt = html.indexOf('pause-shim.js');
assert.ok(shimAt >= 0, 'the host pause protocol shim must be loaded');
assert.ok(html.includes('<script src="../_embed/pause-shim.js"></script>'), 'the shim tag keeps its exact form');
assert.ok(shimAt < html.indexOf('<meta charset'), 'the shim must come before the charset meta');
assert.ok(shimAt < html.indexOf('</head>'), 'the shim must live in head');

// ---- 作品页上不允许有任何文字浮层 ----
const body = html.slice(html.indexOf('<body'), html.indexOf('</body>'));
const visible = body
  .replace(/<script[\s\S]*?<\/script>/g, ' ')
  .replace(/<style[\s\S]*?<\/style>/g, ' ')
  .replace(/<!--[\s\S]*?-->/g, ' ')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&[a-z]+;/gi, ' ')
  .replace(/\s+/g, ' ')
  .trim();
assert.equal(visible, '', 'the work must not put any text on the picture, found: ' + visible);
assert.ok(!/<h[1-6]\b/.test(body), 'no headings');
assert.ok(!/<button\b/.test(body), 'no buttons');
assert.ok(!/<p[\s>]/.test(body), 'no paragraphs');
assert.ok(body.includes('<canvas id="view"'), 'the scene is drawn on a canvas');

// ---- 页面不许拉站外资源 ----
assert.ok(!/https?:\/\//.test(html.replace(/<!--[\s\S]*?-->/g, '')), 'the work must not pull anything from the network');
assert.ok(!/@import/i.test(html), 'the work must not import external stylesheets');
assert.ok(!/assets\/(map|day)\.webp/.test(html), 'the survey plate is gone');
assert.ok(!existsSync(here('assets/map.webp')), 'assets/map.webp must not ship any more');
assert.ok(!existsSync(here('assets/day.webp')), 'assets/day.webp is replaced by the live daylight mode');

// ---- three.js 与后处理随作品一起发布，不走 CDN ----
assert.ok(html.includes('"three":"./vendor/three/three.module.min.js"'), 'three.js is vendored locally');
assert.ok(html.includes('"three/addons/":"./vendor/three/"'), 'the addons resolve locally too');
for (const file of [
  'vendor/three/three.module.min.js',
  'vendor/three/postprocessing/EffectComposer.js',
  'vendor/three/postprocessing/UnrealBloomPass.js',
  'vendor/three/postprocessing/OutputPass.js',
  'vendor/three/postprocessing/ShaderPass.js',
  'vendor/three/shaders/CopyShader.js',
]) {
  assert.ok(existsSync(here(file)), file + ' must ship with the work');
}
assert.ok(size(here('vendor/three/three.module.min.js')) > 500000, 'three.js build looks truncated');

// ---- 实测数据 ----
const meta = JSON.parse(read('../data/meta.json'));
assert.equal(meta.gh, 400, 'height field rows');
assert.equal(meta.gw, 449, 'height field columns');
assert.ok(Math.abs(meta.width_m - 22486) < 5, 'the ROI is the real 22.5 km window');
assert.ok(meta.near && meta.near.tex === 2048, 'the near field carries its own high resolution texture');
assert.ok(meta.near.fade_outer > meta.near.fade_inner, 'the near field fades out');
assert.ok(meta.mid && meta.mid.tex >= 2048, 'the middle field covers the lake basin');
assert.ok(size(here('data/grid.f32')) === 400 * 449 * 4, 'grid.f32 is one float32 per height cell');
assert.ok(size(here('data/buildings.bin')) > 1000000, 'the building table is there');
const bin = readFileSync(here('data/buildings.bin'));
assert.equal(bin.slice(0, 4).toString('latin1'), 'ITMB', 'buildings.bin has a header');
assert.equal(bin.readUInt32LE(4), 43188, '43,188 real building footprints');
for (const file of ['data/ground_far.webp', 'data/ground_mid.webp', 'data/ground_near.webp',
                      'data/ground_ultra.webp', 'data/lake_dist.png', 'data/ao_near.png',
                      'data/lake_poly.json', 'data/far_ridge.json']) {
  assert.ok(existsSync(here(file)), file + ' must ship with the work');
}
assert.ok(size(here('data/ground_far.webp')) > 200000, 'the far ground texture is present');
assert.ok(size(here('data/ground_mid.webp')) > 500000, 'the middle ground texture is present');
assert.ok(size(here('data/ground_near.webp')) > 200000, 'the near field texture is present');
assert.ok(size(here('data/ground_ultra.webp')) > 100000, 'the ultra near field texture is present');
assert.ok(meta.ultra && meta.ultra.tex >= 1024, 'the ultra near field is declared');
assert.ok(meta.ao && meta.lake_dist, 'the contact shadow and the shore field are declared');
assert.ok(existsSync(here('assets/dusk.webp')), 'the still frame stays as the no-WebGL fallback');

// ---- 应用模块：语法必须成立 ----
const tmp = mkdtempSync(join(tmpdir(), 'itomori-'));
for (const file of ['app/main.js', 'app/scene.js', 'app/controls.js', 'app/presets.js']) {
  const copy = join(tmp, file.replace(/\//g, '-') + '.mjs');
  copyFileSync(here(file), copy);
  execFileSync(process.execPath, ['--check', copy], { stdio: 'pipe' });
}

const main = read('../app/main.js');
const scene = read('../app/scene.js');
const controls = read('../app/controls.js');
const presets = read('../app/presets.js');

// ---- 交互契约 ----
const features = [
  ['dusk and day presets', "dusk: {"],
  ['daylight preset', "day: {"],
  ['interpolated colours', 'COLOR_KEYS'],
  ['smooth transition', 'easeInOut'],
  ['transition length', 'dur: reduce ? 1 : 1400'],
  ['host command channel', "data.type === 'itomori:mode'"],
  ['reset command', "data.command === 'reset'"],
  ['state channel back', "'itomori:state'"],
  ['look drag', "dom.addEventListener('pointermove'"],
  ['free movement', "keys.has('w')"],
  ['movement clamp', 'clampToHome'],
  ['move radius', 'moveRadius'],
  ['terrain follow', 'groundAt'],
  ['near field texture', 'uGroundNear'],
  ['three ground layers', 'uGroundMid'],
  ['ultra near field', 'uGroundUltra'],
  ['house geometry', 'makeHouseGeometry'],
  ['pitched roofs', 'gableX'],
  ['eave board', 'const S = 0.53'],
  ['contact shadow', 'groundAO'],
  ['shore field', 'uLakeDist'],
  ['projected roofs', 'groundColor(vWorld)'],
  ['fog', 'FogExp2'],
  ['tone mapping', 'ACESFilmicToneMapping'],
  ['test hook', 'window.Itomori = {'],
  ['weak network retry', 'async function fetchRetry'],
];
const source = main + scene + controls + presets;
for (const [name, needle] of features) {
  assert.ok(source.includes(needle), 'missing expected feature: ' + name);
}
assert.ok(!/data-plate/.test(html + main + scene), 'the plate machinery is gone');
assert.ok(!/\bmap\b/.test(presets.split('export const MODES')[1] || ''), 'no survey mode left');

// ---- embed.js ----
assert.ok(embed.includes("kind: 'itomori-lake'"), 'embed.js declares the work kind');
assert.ok(embed.includes("src: './index.html'"), 'embed.js points at the standalone entry');
assert.ok(embed.includes("new URL('../_embed/runtime.js', script.src)"), 'embed.js loads the shared runtime');
console.log('itomori-lake smoke ok');
