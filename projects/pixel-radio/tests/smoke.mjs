// Zero-dependency structure checks for Pixel Radio.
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
new Script(html.slice(start + 8, end), { filename: 'pixel-radio-inline.js' });
new Script(embed, { filename: 'pixel-radio-embed.js' });

assert.ok(html.includes('<script src="../_embed/pause-shim.js"></script>'),
  'the host pause protocol shim must be the first script in head');
assert.ok(html.indexOf('pause-shim.js') < html.indexOf('work-commands.js'),
  'the pause shim must come before the command bridge');
assert.ok(html.includes('_embed/work-commands.js'), 'the work must join the host command protocol');
assert.ok(html.includes('viewport-fit=cover'), 'the viewport must opt into safe areas');
assert.ok(html.includes('image-rendering:pixelated'), 'the canvas must stay crisp');

const external = [...html.matchAll(/(?:src|href)="(https?:[^"]+)"/gi)].map(m => m[1]);
assert.deepEqual(external, [], 'the work must not pull anything from a CDN');

for (const [name, needle] of [
  ['logical size', 'const W = 320, H = 180;'],
  ['pixel font', 'const GLYPH = {'],
  ['first station', "{ f: 88.1,"],
  ['last station', "{ f: 107.9,"],
  ['analyser', 'analyser.fftSize = 512;'],
  ['audio context', 'window.AudioContext || window.webkitAudioContext'],
  ['fm voice', "timbre === 'fm'"],
  ['noise bed', 'hissBus'],
  ['vu meter', 'const VU = {'],
  ['command handler', 'gongshui:work:command']
]) assert.ok(html.includes(needle), 'missing expected feature: ' + name);

assert.ok(embed.includes("../_embed/runtime.js"), 'embed.js must load the shared runtime');
assert.ok(embed.includes("kind: 'pixel-radio'"), 'embed.js must announce its kind');

const stations = html.split('{ f: ').length - 1;
assert.equal(stations, 5, 'expected five stations, got ' + stations);

console.log('Pixel Radio smoke checks passed (' + stations + ' stations, ' + inlineHeads.length + ' inline script parsed).');
