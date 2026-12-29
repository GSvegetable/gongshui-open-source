// Zero-dependency structure checks for Cold Kindling.
// Run with: node tests/smoke.mjs
import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';
import assert from 'node:assert/strict';

const read = file => readFileSync(new URL(file, import.meta.url), 'utf8');
const base = read('../index.html');
const embed = read('../embed.js');

// 只有一个不带 src 的内联脚本，而且能通过语法检查
const heads = base.split('<script').slice(1).map(chunk => chunk.split('>')[0]);
const inlineHeads = heads.filter(head => !head.includes('src='));
assert.equal(inlineHeads.length, 1, 'expected exactly one inline script');
const start = base.indexOf('<script>');
const end = base.indexOf('</script>', start);
new Script(base.slice(start + 8, end), { filename: 'coldfire.js' });
new Script(embed, { filename: 'coldfire-embed.js' });

// 暂停协议：在 <head> 里先加载 shim
assert.ok(base.includes('<script src="../_embed/pause-shim.js"></script>'), 'the work must load the pause shim');
assert.ok(base.indexOf('pause-shim.js') < base.indexOf('<meta charset'), 'the pause shim must come first in <head>');

// 不引任何外部资源，不内嵌位图：花瓣是几何体
const external = [...base.matchAll(/(?:src|href)="(https?:[^"]+)"/gi)].map(m => m[1]);
assert.deepEqual(external, [], 'the work must not pull anything from a CDN');
assert.ok(!/data:image/.test(base), 'the work must stay texture free: every petal is geometry');
assert.ok(base.includes("getContext('webgl'"), 'the work renders with WebGL');
assert.ok(base.includes('viewport-fit=cover'), 'the viewport must opt into safe areas');
assert.ok(base.includes('<meta name="description"'), 'the work needs a description meta');
assert.ok(base.includes('<meta charset'), 'the work needs a charset');
assert.ok(/<title>冷焰 · Cold Kindling<\/title>/.test(base), 'the title must carry the work name');

// 没有界面元素：页面里只有两块 canvas
const body = base.slice(base.indexOf('<body>'), base.indexOf('<script>', base.indexOf('<body>')));
assert.ok(!/<(div|span|button|p|h1|a|header)\b/i.test(body), 'the page must carry no text, buttons or extra elements');
assert.equal((body.match(/<canvas/g) || []).length, 2, 'the page has one WebGL canvas and one particle canvas');

// 花是代码搭出来的：花瓣网格、96 根雄蕊、2D 粒子图层
assert.ok(base.includes('buildPetalGeo'), 'petals are generated geometry');
assert.ok(base.includes('ST_N = 96'), 'the flower carries 96 stamens');
assert.ok(base.includes("getContext('2d')"), 'the particle layer is drawn with Canvas 2D');

// 嵌入入口
assert.ok(embed.includes('../_embed/runtime.js'), 'embed.js must load the shared runtime');
assert.ok(embed.includes("kind: 'coldfire'"), 'embed.js must announce its kind');
assert.ok(embed.includes("src: './index.html'"), 'embed.js must mount the entry page');

console.log('Cold Kindling smoke checks passed (geometry flower, pause protocol, no external assets, no chrome).');
