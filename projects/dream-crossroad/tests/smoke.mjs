#!/usr/bin/env node
/* 白教堂区酒馆 · Tavern 1888 — smoke checks.
 *
 * Zero dependencies: node built-ins only.
 *   node tests/smoke.mjs
 *   node projects/dream-crossroad/tests/smoke.mjs
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = file => readFileSync(file, 'utf8');
let passed = 0;
const check = (name, fn) => { fn(); passed += 1; console.log('  ok  ' + name); };
const html = read(path.join(ROOT, 'index.html'));

check('entry page exists and loads the shared pause shim before the engine', () => {
  assert.ok(statSync(path.join(ROOT, 'index.html')).size > 1000, 'index.html looks empty');
  const shim = html.indexOf('<script src="../_embed/pause-shim.js"></script>');
  assert.ok(shim > 0, 'missing the shared pause shim');
  assert.ok(html.indexOf('<script src="index.js"></script>') > shim, 'the pause shim must come before the Godot loader');
  assert.ok(existsSync(path.join(ROOT, '..', '_embed', 'pause-shim.js')), 'the pause shim does not resolve on disk');
});

check('Godot export files exist and match the sizes declared in GODOT_CONFIG', () => {
  const match = html.match(/"fileSizes":\{"index\.pck":(\d+),"index\.wasm":(\d+)\}/);
  assert.ok(match, 'GODOT_CONFIG.fileSizes not found');
  const sizes = { 'index.pck': Number(match[1]), 'index.wasm': Number(match[2]) };
  for (const [name, expected] of Object.entries(sizes)) {
    const file = path.join(ROOT, name);
    assert.ok(existsSync(file), 'missing ' + name);
    assert.ok(expected > 10 * 1024 * 1024, name + ' looks truncated in GODOT_CONFIG');
    assert.equal(statSync(file).size, expected, name + ' size does not match GODOT_CONFIG.fileSizes — the export is stale');
  }
  for (const name of ['index.js', 'index.service.worker.js', 'index.png', 'index.manifest.json']) {
    assert.ok(existsSync(path.join(ROOT, name)), 'missing ' + name);
  }
});

check('title, meta description and charset are present', () => {
  assert.ok(/<title>[^<]+<\/title>/i.test(html), 'missing <title>');
  assert.ok(/<meta name="description" content="[^"]+"/i.test(html), 'missing meta description');
  assert.ok(/<meta charset="utf-8"/i.test(html), 'missing charset meta');
});

check('the page pulls nothing from a CDN', () => {
  const external = [...html.matchAll(/(?:src|href)="(https?:[^"]+)"/gi)].map(m => m[1]);
  assert.deepEqual(external, [], 'unexpected external resource');
});

check('embed.js mounts the dream-crossroad work', () => {
  const src = read(path.join(ROOT, 'embed.js'));
  assert.ok(src.includes("kind: 'dream-crossroad'"), 'embed.js must declare kind: dream-crossroad');
  assert.ok(src.includes("src: './index.html'"), 'embed.js must point at ./index.html');
  assert.ok(src.includes('GongshuiEmbedRuntime.mount'), 'embed.js must use the shared runtime');
});

check('the packaged walker turns the tour off and keeps the camera at eye level', () => {
  const pck = readFileSync(path.join(ROOT, 'index.pck'));
  const text = pck.toString('utf8');
  assert.ok(text.includes('var touring := false'), 'the walker must not auto-tour on load');
  assert.ok(text.includes('Vector3(0, EYE, 0)'), 'the walker must measure the look direction from eye height');
  assert.ok(!text.includes('var touring := true'), 'the old auto-tour default is still in the pack');
});
console.log('Tavern 1888 smoke checks passed (' + passed + ' checks).');
