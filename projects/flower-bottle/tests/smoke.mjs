#!/usr/bin/env node
/* 瓶中花 · Flower in a Bottle — smoke checks.
 *
 * Zero dependencies: node built-ins only.
 *   node tests/smoke.mjs
 *   node projects/flower-bottle/tests/smoke.mjs
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const VERSIONS = [
  { id: '4.0', file: path.join(ROOT, 'index.html'), prefix: '../' },
  { id: '3.0', file: path.join(ROOT, 'versions', '3.0', 'index.html'), prefix: '../../../' }
];

let passed = 0;
const check = (name, fn) => { fn(); passed += 1; console.log('  ok  ' + name); };
const read = file => readFileSync(file, 'utf8');
const sha = file => createHash('sha256').update(readFileSync(file)).digest('hex');
const scriptSrcs = html => [...html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi)].map(m => m[1]);

check('both versions exist and are not empty', () => {
  for (const v of VERSIONS) {
    assert.ok(existsSync(v.file), v.id + ': missing ' + v.file);
    assert.ok(statSync(v.file).size > 5000, v.id + ': html looks empty');
  }
});

check('document scripts load pause-shim then work-commands', () => {
  for (const v of VERSIONS) {
    const srcs = scriptSrcs(read(v.file));
    assert.ok(srcs.length >= 2, v.id + ': fewer than two external scripts');
    assert.equal(srcs[0], v.prefix + '_embed/pause-shim.js', v.id + ': first script must be the pause shim');
    assert.equal(srcs[1], v.prefix + '_embed/work-commands.js', v.id + ': second script must be the work-command bridge');
    for (const src of srcs.slice(0, 2)) {
      assert.ok(existsSync(path.resolve(path.dirname(v.file), src)), v.id + ': ' + src + ' does not resolve on disk');
    }
  }
});

check('no external script, link or image URLs', () => {
  for (const v of VERSIONS) {
    const html = read(v.file);
    assert.ok(!/<script\b[^>]*\bsrc=["']https?:/i.test(html), v.id + ': external script src');
    assert.ok(!/<link\b[^>]*\bhref=["']https?:/i.test(html), v.id + ': external link href');
    assert.ok(!/<img\b[^>]*\bsrc=["']https?:/i.test(html), v.id + ': external image src');
  }
});

check('title, meta description and charset are present', () => {
  for (const v of VERSIONS) {
    const html = read(v.file);
    assert.ok(/<title>[^<]+<\/title>/i.test(html), v.id + ': missing <title>');
    assert.ok(/<meta\s+name="description"\s+content="[^"]+"/i.test(html), v.id + ': missing meta description');
    assert.ok(/<meta\s+charset="utf-8"/i.test(html), v.id + ': missing charset meta');
  }
});

check('both versions render with the accumulation pass and expose window.samples', () => {
  for (const v of VERSIONS) {
    const html = read(v.file);
    assert.ok(html.includes('#version 300 es'), v.id + ': WebGL2 shader missing');
    assert.ok(html.includes('window.samples=n'), v.id + ': missing window.samples');
    assert.ok(html.includes('EXT_color_buffer_float'), v.id + ': missing the half-float accumulation target');
    assert.ok(html.includes('halton'), v.id + ': missing the Halton jitter sequence');
    assert.ok(html.includes('gongshui:work:command'), v.id + ': missing work-command listener');
    assert.ok(html.includes("id==='reset'"), v.id + ': missing reset command');
  }
});

check('4.0 adds the grow timeline, 3.0 stays the still edition', () => {
  const v4 = read(VERSIONS[0].file);
  const v3 = read(VERSIONS[1].file);
  assert.ok(v4.includes('uniform vec2 res,cam,tilt,jit,lens;\nuniform float time,amp,seed,grow;'), '4.0 needs the grow uniform');
  assert.ok(v4.includes("id==='replay'"), '4.0 must accept the replay command');
  assert.ok(v4.includes('/9000'), '4.0 must keep the 9 second growth clock');
  assert.ok(!v3.includes('uniform float time,amp,seed,grow'), '3.0 must not carry the grow uniform');
  assert.ok(!v3.includes("id==='replay'"), '3.0 must not advertise replay');
});

check('the two versions are distinct documents', () => {
  const a = VERSIONS[0].file;
  const b = VERSIONS[1].file;
  assert.notEqual(statSync(a).size, statSync(b).size, 'both versions have the same size');
  assert.notEqual(sha(a), sha(b), 'both versions have the same hash');
});

check('embed.js mounts the work and switches between v3 and v4', () => {
  const src = read(path.join(ROOT, 'embed.js'));
  assert.ok(src.includes("kind: 'flower-bottle'"), 'embed.js must declare kind: flower-bottle');
  assert.ok(src.includes("src: './versions/3.0/index.html'"), 'embed.js must mount the 3.0 original by default');
  assert.ok(src.includes('./versions/3.0/index.html'), 'embed.js must map v3 to versions/3.0/');
  assert.ok(src.includes('api.setVersion'), 'embed.js must expose setVersion');
  assert.ok(src.includes('GongshuiEmbedRuntime.mount'), 'embed.js must use the shared runtime');
});

console.log('Flower in a Bottle smoke checks passed (2 versions, host commands wired).');
