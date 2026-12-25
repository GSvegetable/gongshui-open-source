// Zero-dependency structure checks for Whale Tail.
// Run with: node tests/smoke.mjs
import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';
import assert from 'node:assert/strict';

const read = file => readFileSync(new URL(file, import.meta.url), 'utf8');
const html = read('../index.html');
const embed = read('../embed.js');

// 只有一个不带 src 的内联脚本
const heads = html.split('<script').slice(1).map(chunk => chunk.split('>')[0]);
const inlineHeads = heads.filter(head => !head.includes('src='));
assert.equal(inlineHeads.length, 1, 'expected exactly one inline script');
const start = html.indexOf('<script>');
const end = html.indexOf('</script>', start);
new Script(html.slice(start + 8, end), { filename: 'whale-tail-inline.js' });
new Script(embed, { filename: 'whale-tail-embed.js' });

assert.ok(html.includes('<script src="../_embed/pause-shim.js"></script>'),
  'the host pause protocol shim must be the first script in head');
assert.ok(html.indexOf('pause-shim.js') < html.indexOf('work-commands.js'),
  'the pause shim must come before the command bridge');
assert.ok(html.includes('_embed/work-commands.js'), 'the work must join the host command protocol');
assert.ok(html.includes('viewport-fit=cover'), 'the viewport must opt into safe areas');
assert.ok(html.includes('touch-action:none'), 'the canvas must not hijack touch scrolling');
assert.ok(html.includes('prefers-reduced-motion'), 'the work must honour reduced motion');
assert.ok(html.includes('devicePixelRatio'), 'the canvas must scale with devicePixelRatio');
assert.ok(/Math\.min\(2,\s*window\.devicePixelRatio/.test(html), 'devicePixelRatio must be capped at 2');

const external = [...html.matchAll(/(?:src|href)="(https?:[^"]+)"/gi)].map(m => m[1]);
assert.deepEqual(external, [], 'the work must not pull anything from a CDN');

// 官方鲸鱼 path 必须原样内联，而且只能出现一次
const pathStart = 'M23.748 4.651c-.254-.124-.364.113-.512.233';
const pathEnd = 'a.306.306 0 0 1 .415-.287';
assert.ok(html.includes(pathStart), 'the official whale path must be inlined verbatim');
assert.ok(html.includes('M11.58 18.168'), 'the official whale path must keep its pectoral fin subpath');
assert.ok(html.includes(pathEnd), 'the official whale path must keep its eye subpath');
assert.ok(html.includes('const WHALE_PATH = "M23.748 4.651'), 'the whale path must live in a string constant');
assert.equal(html.split('const WHALE_PATH = "M23.748 4.651').length - 1, 1,
  'the whale path must be declared exactly once');
assert.ok(!/<img/i.test(html), 'the whale must not be loaded as an external image');

for (const [name, needle] of [
  ['brand blue', "const BRAND = '#4D6BFE'"],
  ['offscreen path render', 'new Path2D(WHALE_PATH)'],
  ['offscreen resolution', 'const OFF = 2048'],
  ['clipping', 'fc.clip(finClipPath())'],
  ['rect clip', 'fc.rect('],
  ['programmatic stalk', 'function drawStalk('],
  ['fin outline', 'const FIN_OUTLINE'],
  ['outline sampling', 'function samplePath('],
  ['cut line', 'const YCUT'],
  ['mask union', "globalCompositeOperation = 'lighter'"],
  ['fresnel rim', 'destination-out'],
  ['sway period', 'const SWAY_PERIOD = 5.4'],
  ['phase lag', 'const WAVE_K'],
  ['impulse spring', 'function springStep('],
  ['impulse spring rate', 'omega: 9.2'],
  ['water drops', 'function spawnDrops('],
  ['pointer input', "cv.addEventListener('pointermove'"],
  ['keyboard input', "ev.key === 'ArrowLeft'"],
  ['command handler', 'gongshui:work:command']
]) assert.ok(html.includes(needle), 'missing expected feature: ' + name);

assert.ok(embed.includes('../_embed/runtime.js'), 'embed.js must load the shared runtime');
assert.ok(embed.includes("kind: 'whale-tail'"), 'embed.js must announce its kind');
assert.ok(embed.includes("title: '鲸尾 · Whale Tail'"), 'embed.js must announce its title');

assert.ok(html.length < 400 * 1024, 'the entry must stay under 400KB, got ' + html.length);

console.log('Whale Tail smoke checks passed (' + inlineHeads.length + ' inline script parsed, ' +
  html.length + ' bytes).');
