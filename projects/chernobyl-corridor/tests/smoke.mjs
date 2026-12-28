// Zero-dependency structure checks for Chernobyl Corridor.
// Run with: node tests/smoke.mjs
import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';
import assert from 'node:assert/strict';

const read = file => readFileSync(new URL(file, import.meta.url), 'utf8');
const base = read('../index.html');
const photo = read('../versions/2.0/index.html');
const photo2 = read('../versions/3.0/index.html');
const embed = read('../embed.js');

// 三个版本各自只有一个不带 src 的内联脚本，而且能通过语法检查
for (const [name, html] of [['1.0', base], ['2.0', photo], ['3.0', photo2]]) {
  const heads = html.split('<script').slice(1).map(chunk => chunk.split('>')[0]);
  const inlineHeads = heads.filter(head => !head.includes('src='));
  assert.equal(inlineHeads.length, 1, name + ': expected exactly one inline script');
  const start = html.indexOf('<script>');
  const end = html.indexOf('</script>', start);
  new Script(html.slice(start + 8, end), { filename: 'chernobyl-' + name + '.js' });
}
new Script(embed, { filename: 'chernobyl-embed.js' });

// 暂停协议：每个版本都在 <head> 里先加载 shim
assert.ok(base.includes('<script src="../_embed/pause-shim.js"></script>'),
  'the 1.0 edition must load the pause shim');
assert.ok(photo.includes('<script src="../../../_embed/pause-shim.js"></script>'),
  'the 2.0 edition must load the pause shim');
assert.ok(photo2.includes('<script src="../../../_embed/pause-shim.js"></script>'),
  'the 3.0 edition must load the pause shim');
for (const [name, html] of [['1.0', base], ['2.0', photo], ['3.0', photo2]]) {
  assert.ok(html.indexOf('pause-shim.js') < html.indexOf('<meta charset'),
    name + ': the pause shim must come before everything else in <head>');
}

// 不引任何外部资源
for (const [name, html] of [['1.0', base], ['2.0', photo], ['3.0', photo2]]) {
  const external = [...html.matchAll(/(?:src|href)="(https?:[^"]+)"/gi)].map(m => m[1]);
  assert.deepEqual(external, [], name + ': the work must not pull anything from a CDN');
  assert.ok(html.includes('viewport-fit=cover'), name + ': the viewport must opt into safe areas');
  assert.ok(html.includes('<meta name="description"'), name + ': the work needs a description meta');
  assert.ok(html.includes('<meta charset'), name + ': the work needs a charset');
  assert.ok(html.includes("getContext('webgl2'"), name + ': the work needs WebGL2');
}

// 三个版本都认得「切尔诺贝利辐射走廊」
for (const [name, html] of [['1.0', base], ['2.0', photo], ['3.0', photo2]]) {
  assert.ok(/<title>切尔诺贝利辐射走廊 \d\.0 ·/.test(html), name + ': the title must carry the work name');
  assert.ok(html.includes('切尔诺贝利辐射走廊'), name + ': the description must carry the work name');
}

// 3.0 是默认版本：昼夜切换 + 手电筒 + 轮盘
assert.ok(photo2.includes('webgl2'), 'the 3.0 edition must render with WebGL2');
assert.ok(/昼夜|night|day/i.test(photo2), 'the 3.0 edition must switch between day and night');
assert.ok(photo2.includes('id="dial"'), 'the 3.0 edition must ship the rolling dial');
assert.ok(photo.includes('id="f"') && photo.includes('id="b"'),
  'the 1.0 and 2.0 editions must ship the walk buttons');
assert.ok(!base.includes('data:image'), 'the 1.0 edition must stay texture free');
assert.ok(photo.includes('data:image'), 'the 2.0 edition must carry its textures inline');
assert.ok(photo2.includes('data:image'), 'the 3.0 edition must carry its textures inline');

// 嵌入入口
assert.ok(embed.includes('../_embed/runtime.js'), 'embed.js must load the shared runtime');
assert.ok(embed.includes("kind: 'chernobyl-corridor'"), 'embed.js must announce its kind');
assert.ok(embed.includes("'./versions/3.0/index.html'"), 'embed.js must default to the 3.0 edition');
assert.ok(embed.includes("'./versions/2.0/index.html'"), 'embed.js must know the 2.0 edition');
assert.ok(embed.includes("'./index.html'"), 'embed.js must know the 1.0 edition');

console.log('Chernobyl Corridor smoke checks passed (three editions, day/night 3.0, pause protocol, no external assets).');
