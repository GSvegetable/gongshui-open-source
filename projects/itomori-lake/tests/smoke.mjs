// Zero-dependency structure checks for Itomori Lake.
// Run with: node projects/itomori-lake/tests/smoke.mjs
import { existsSync, readFileSync, statSync } from 'node:fs';
import { Script } from 'node:vm';
import assert from 'node:assert/strict';

const read = file => readFileSync(new URL(file, import.meta.url), 'utf8');
const size = file => statSync(new URL(file, import.meta.url)).size;
const html = read('../index.html');
const embed = read('../embed.js');

// ---- 脚本：唯一的站外脚本是 pause-shim，其余全内联且可解析 ----
const external = [...html.matchAll(/<script[^>]*\bsrc="([^"]+)"/g)].map(m => m[1]);
assert.deepEqual(external, ['../_embed/pause-shim.js'], 'the only external script is the pause shim');
const inline = [...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)].filter(m => !/\bsrc=/.test(m[1]));
assert.equal(inline.length, 1, 'expected exactly one inline script');
new Script(inline[0][2], { filename: 'itomori-lake-inline.js' });
new Script(embed, { filename: 'itomori-lake-embed.js' });

// ---- 站点嵌入协议：shim 在 head 最前面 ----
const shimAt = html.indexOf('pause-shim.js');
assert.ok(shimAt >= 0, 'the host pause protocol shim must be loaded');
assert.ok(html.includes('<script src="../_embed/pause-shim.js"></script>'), 'the shim tag keeps its exact form');
assert.ok(shimAt < html.indexOf('<meta charset'), 'the shim must come before the charset meta');
assert.ok(shimAt < html.indexOf('</head>'), 'the shim must live in head');

// ---- 三张图版：本地 webp，文件都在、都不空，不许外链 ----
const imgs = [...html.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/g)].map(m => m[1]);
assert.deepEqual(imgs, ['assets/dusk.webp', 'assets/day.webp', 'assets/map.webp'], 'three local plates, in order');
for (const file of imgs) {
  assert.ok(existsSync(new URL('../' + file, import.meta.url)), file + ' must exist in the project');
  const bytes = size('../' + file);
  assert.ok(bytes > 20000 && bytes < 900000, file + ' is ' + Math.round(bytes / 1024) + ' KB');
}
assert.ok(!/https?:\/\//.test(html.replace(/<!--[\s\S]*?-->/g, '')), 'the work must not pull anything from the network');
assert.ok(!/@import/i.test(html), 'the work must not import external stylesheets');
const plates = [...html.matchAll(/class="plate" data-plate="([a-z]+)"/g)].map(m => m[1]);
assert.deepEqual(plates, ['dusk', 'day', 'map'], 'dusk, day and map plates exist');

// ---- 画面与交互特征 ----
const features = [
  ['continuous crossfade', 'const a = Math.max(0, 1 - Math.abs(d));'],
  ['drag scrub', "stage.addEventListener('pointermove'"],
  ['tap advances', 'target = (clamp(Math.round(dragStartPos), 0, N - 1) + 1) % N'],
  ['snap on release', 'target = clamp(Math.round(pos), 0, N - 1);'],
  ['rubber band', 'p *= 0.32'],
  ['keyboard', "event.key === 'ArrowLeft'"],
  ['tabs', 'data-go="0"'],
  ['map plate contained', '.plate[data-plate="map"] img{object-fit:contain'],
  ['horizontal drag only', 'touch-action:pan-y'],
  ['slow drift', 'const drift = reduce ? 0 :'],
  ['reduced motion', '(prefers-reduced-motion: reduce)'],
  ['test hook', 'window.Itomori = {'],
  ['first plate reveal', "first.addEventListener('load', reveal"]
];
for (const [name, needle] of features) {
  assert.ok(html.includes(needle), 'missing expected feature: ' + name);
}

// ---- embed.js ----
assert.ok(embed.includes("kind: 'itomori-lake'"), 'embed.js declares the work kind');
assert.ok(embed.includes("src: './index.html'"), 'embed.js points at the standalone entry');
assert.ok(embed.includes("new URL('../_embed/runtime.js', script.src)"), 'embed.js loads the shared runtime');
console.log('itomori-lake smoke ok');
