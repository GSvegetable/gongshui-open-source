#!/usr/bin/env node
/* 石阶与白花 · Stone Steps & White Flowers — smoke checks.
 *
 * Zero dependencies: node built-ins only (node:fs, node:path, node:assert, node:url, node:vm, node:crypto).
 * Works from any working directory — the project root is resolved from import.meta.url:
 *
 *   node tests/smoke.mjs
 *   node projects/stone-steps/tests/smoke.mjs
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REPO = path.resolve(ROOT, '..', '..');

const VERSIONS = [
  { id: '1.0', file: path.join(ROOT, 'index.html'), prefix: '../' },
  { id: '2.0', file: path.join(ROOT, 'versions', '2.0', 'index.html'), prefix: '../../../' }
];

let passed = 0;
const check = (name, fn) => {
  fn();
  passed += 1;
  console.log('  ok  ' + name);
};

const read = file => readFileSync(file, 'utf8');
const sha = file => createHash('sha256').update(readFileSync(file)).digest('hex');
const scriptSrcs = html => [...html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi)].map(m => m[1]);

check('both versions exist and are not empty', () => {
  for (const v of VERSIONS) {
    assert.ok(existsSync(v.file), v.id + ': missing ' + v.file);
    assert.ok(statSync(v.file).size > 1000, v.id + ': html looks empty');
  }
});

check('document scripts load pause-shim, work-commands then vendored three.js', () => {
  for (const v of VERSIONS) {
    const srcs = scriptSrcs(read(v.file));
    assert.ok(srcs.length >= 3, v.id + ': fewer than three external scripts');
    assert.equal(srcs[0], v.prefix + '_embed/pause-shim.js', v.id + ': first script must be the pause shim');
    assert.equal(srcs[1], v.prefix + '_embed/work-commands.js', v.id + ': second script must be the work-command bridge');
    assert.equal(srcs[2], v.prefix + '_embed/vendor/three.min.js', v.id + ': third script must be the vendored three.js');
    for (const src of srcs.slice(0, 3)) {
      assert.ok(existsSync(path.resolve(path.dirname(v.file), src)), v.id + ': ' + src + ' does not resolve on disk');
    }
  }
});

check('no external script, link or image URLs', () => {
  for (const v of VERSIONS) {
    const html = read(v.file);
    assert.ok(!html.includes('https://cdnjs'), v.id + ': three.js is still loaded from a CDN');
    assert.ok(!/<script\b[^>]*\bsrc=["']https?:/i.test(html), v.id + ': external script src');
    assert.ok(!/<link\b[^>]*\bhref=["']https?:/i.test(html), v.id + ': external link href');
    assert.ok(!/<img\b[^>]*\bsrc=["']https?:/i.test(html), v.id + ': external image src');
  }
});

check('title and meta description are present', () => {
  for (const v of VERSIONS) {
    const html = read(v.file);
    assert.ok(/<title>[^<]+<\/title>/i.test(html), v.id + ': missing <title>');
    assert.ok(/<meta\s+name="description"\s+content="[^"]+"/i.test(html), v.id + ': missing meta description');
    assert.ok(/<meta\s+charset="utf-8"/i.test(html), v.id + ': missing charset meta');
    assert.ok(html.indexOf('<head>') < html.indexOf('<title>'), v.id + ': <title> must sit inside <head>');
  }
});

check('embed.js mounts the stone-steps work', () => {
  const file = path.join(ROOT, 'embed.js');
  assert.ok(existsSync(file), 'missing embed.js');
  const src = read(file);
  assert.ok(src.includes("kind: 'stone-steps'"), 'embed.js must declare kind: stone-steps');
  assert.ok(src.includes("src: './index.html'"), 'embed.js must point at ./index.html');
  assert.ok(src.includes('GongshuiEmbedRuntime.mount'), 'embed.js must use the shared runtime');
});

check('host command bridge is wired in both versions', () => {
  for (const v of VERSIONS) {
    const html = read(v.file);
    assert.ok(html.includes('window.__stoneSteps'), v.id + ': missing window.__stoneSteps');
    assert.ok(html.includes('gongshui:work:command'), v.id + ': missing work-command listener');
    assert.ok(html.includes("id==='gust'") && html.includes("id==='calm'"), v.id + ': missing gust/calm commands');
    assert.ok(html.includes('commandGust'), v.id + ': missing command gust state');
    assert.ok(!/const\s+gust\s*=/.test(html), v.id + ': local gust variable must not shadow the command id');
  }
});

check('three.js r128 is vendored in the repository', () => {
  const file = path.join(REPO, 'projects', '_embed', 'vendor', 'three.min.js');
  assert.ok(existsSync(file), 'missing projects/_embed/vendor/three.min.js');
  assert.ok(statSync(file).size > 100000, 'vendored three.js looks truncated');
  const sandbox = {};
  vm.runInNewContext(read(file), sandbox, { filename: 'three.min.js' });
  assert.equal(sandbox.THREE.REVISION, '128', 'the vendored copy must be three.js r128');
});

check('the two versions are distinct documents', () => {
  const a = VERSIONS[0].file;
  const b = VERSIONS[1].file;
  assert.notEqual(statSync(a).size, statSync(b).size, 'both versions have the same size');
  assert.notEqual(sha(a), sha(b), 'both versions have the same hash');
});

console.log('Stone Steps smoke checks passed (2 versions, three r128 vendored, host commands wired).');
