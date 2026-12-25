// Zero-dependency structure checks for Magnetic Switch.
// Run with: node tests/smoke.mjs
import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';
import assert from 'node:assert/strict';

const read = file => readFileSync(new URL(file, import.meta.url), 'utf8');
const metal = read('../index.html');
const jelly = read('../versions/3.0/index.html');
const embed = read('../embed.js');

// 只有一个不带 src 的内联脚本
const heads = metal.split('<script').slice(1).map(chunk => chunk.split('>')[0]);
const inlineHeads = heads.filter(head => !head.includes('src='));
assert.equal(inlineHeads.length, 1, 'expected exactly one inline script');
const start = metal.indexOf('<script>');
const end = metal.indexOf('</script>', start);
new Script(metal.slice(start + 8, end), { filename: 'magnetic-switch-inline.js' });
new Script(embed, { filename: 'magnetic-switch-embed.js' });

assert.ok(metal.includes('<script src="../_embed/pause-shim.js"></script>'),
  'the host pause protocol shim must be the first script in head');
assert.ok(metal.indexOf('pause-shim.js') < metal.indexOf('work-commands.js'),
  'the pause shim must come before the command bridge');
assert.ok(metal.includes('_embed/work-commands.js'), 'the work must join the host command protocol');
assert.ok(metal.includes('viewport-fit=cover'), 'the viewport must opt into safe areas');

const external = [...metal.matchAll(/(?:src|href)="(https?:[^"]+)"/gi)].map(m => m[1]);
assert.deepEqual(external, [], 'the work must not pull anything from a CDN');

// 磁荷模型：±X 两面各 9 个（循环里批量 push，所以看循环结构）
assert.ok(/for \(const s of \[1,-1\]\)[\s\S]{0,120}for \(const u of \[-1,0,1\]\)[\s\S]{0,120}for \(const v of \[-1,0,1\]\)/.test(metal),
  'expected the 3x3x2 magnetic charge lattice');
assert.ok(metal.includes('charges.push([s*.41, u/3, v/3, s])'), 'charge layout changed');
assert.ok(metal.includes('const k = -.7*charges[a][3]*charges[b][3]'), 'magnetic force law missing');
assert.ok(metal.includes('gongshui:work:command'), 'the work must accept host commands');

// 果冻版：3.0 走的是形状匹配 + 蒙皮
assert.ok(jelly.includes('../../../_embed/pause-shim.js'), 'the 3.0 edition must load the pause shim');
assert.ok(jelly.includes('deformContact'), 'the jelly edition must deform on contact');
assert.ok(jelly.includes('bodyMatrices'), 'the jelly edition must build the deformation matrices');
assert.ok(jelly.includes('inv3'), 'the jelly edition needs a matrix inverse for correct normals');
assert.ok(jelly.includes('uDef'), 'the jelly edition must deform the mesh in the vertex shader');
assert.ok(jelly.includes('uInvT'), 'the jelly edition must correct normals under deformation');
assert.ok(jelly.includes('updateDeform'), 'the jelly edition must run a deformation solver');
assert.ok(jelly.includes('-95 * (b.val[i] - b.target[i]) - 2.7 * b.svel[i]'), 'the jelly edition needs the primary spring-damper model');
assert.ok(jelly.includes('-130 * (b.jig[i] - jt) - 4.2 * b.jigV[i]'), 'the jelly edition needs the second-order wobble');
assert.ok(jelly.includes('uMode') && jelly.includes('uScene'), 'the jelly edition must refract the magnet scene through the body');
assert.ok(jelly.includes('uAbsorb'), 'the jelly edition must absorb light with Beer-Lambert');
assert.ok(jelly.includes('gongshui:work:command'), 'the 3.0 edition must accept host commands');
const jellyExternal = [...jelly.matchAll(/(?:src|href)="(https?:[^"]+)"/gi)].map(m => m[1]);
assert.deepEqual(jellyExternal, [], 'the 3.0 edition must not pull anything from a CDN');

assert.ok(embed.includes("../_embed/runtime.js"), 'embed.js must load the shared runtime');
assert.ok(embed.includes("kind: 'magnetic-switch'"), 'embed.js must announce its kind');

console.log('Magnetic Switch smoke checks passed (18 magnetic charges, spring-damper jelly edition, both wired to the host).');
