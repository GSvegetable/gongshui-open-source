// Zero-dependency structure checks for Pixel Fridge Magnets.
// Run with: node tests/smoke.mjs
import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';
import assert from 'node:assert/strict';

const read = file => readFileSync(new URL(file, import.meta.url), 'utf8');
const embed = read('../embed.js');

const inlineScripts = html => [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]);
const externalRefs = html => [...html.matchAll(/(?:src|href)="(https?:[^"]+)"/gi)].map(m => m[1]);

const pages = [
  ['1.0', '../index.html'],
  ['2.0', '../versions/2.0/index.html']
];

for (const [version, file] of pages) {
  const html = read(file);
  assert.match(html, /<head>\s*<script src="[^"]*_embed\/pause-shim\.js"><\/script>/,
    version + ': the host pause protocol shim must be the first script in head');
  assert.match(html, /<meta name="viewport"[^>]*viewport-fit=cover/, version + ': the viewport must opt into safe areas');
  assert.match(html, /<meta name="description"/, version + ': the page needs a description');
  assert.deepEqual(externalRefs(html), [], version + ': the work must not pull anything from a CDN');
  const scripts = inlineScripts(html);
  assert.ok(scripts.length >= 1, version + ': expected an inline script');
  scripts.forEach((code, i) => new Script(code, { filename: 'pixel-fridge-magnet-' + version + '-' + i + '.js' }));
}

const v1 = read('../index.html');
const v2 = read('../versions/2.0/index.html');
assert.match(v1, /getContext\("webgl"\)/, 'the magnets are drawn with WebGL');
assert.match(v1, /const W=22,H=24/, 'the magnet art is a 22 x 24 pixel grid');
assert.doesNotMatch(v1, /id="add"/, '1.0 has no sticker buttons');
assert.match(v2, /id="add"/, '2.0 can add a sticker');
assert.match(v2, /id="spin"/, '2.0 has the lottery button');
assert.match(v2, /fall=/, '2.0 floats the stickers in');
assert.match(v2, /getContext\("webgl"\)/, '2.0 keeps the same WebGL renderer');

assert.match(embed, /new URL\('\.\.\/_embed\/runtime\.js', script\.src\)/, 'embed.js must load the shared runtime');
assert.match(embed, /kind: 'pixel-fridge-magnet'/, 'embed.js must announce its kind');
new Script(embed, { filename: 'pixel-fridge-magnet-embed.js' });

console.log('pixel-fridge-magnet smoke checks passed.');
