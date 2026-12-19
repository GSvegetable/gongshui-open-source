// Zero-dependency structure checks for Pixel Music Box.
// Run with: node tests/smoke.mjs
import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';
import assert from 'node:assert/strict';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const embed = readFileSync(new URL('../embed.js', import.meta.url), 'utf8');

const scripts = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map(match => match[1]);
assert.equal(scripts.length, 1, 'expected exactly one inline script');
new Script(scripts[0], { filename: 'pixel-music-box-inline.js' });
new Script(embed, { filename: 'pixel-music-box-embed.js' });

assert.match(html, /<head>\s*<script src="\.\.\/_embed\/pause-shim\.js"><\/script>/,
  'the host pause protocol shim must be the first script in head');
assert.match(html, /<meta name="viewport"[^>]*viewport-fit=cover/, 'viewport must opt into safe areas');
assert.match(embed, /new URL\('\.\.\/_embed\/runtime\.js', script\.src\)/, 'embed.js must load the shared runtime');
assert.match(embed, /kind: 'pixel-music-box'/, 'embed.js must announce its kind');

for (const [name, pattern] of [
  ['grid size', /const COLS = 16;/],
  ['row count', /const ROWS = 8;/],
  ['integer cell', /const CELL = 6;/],
  ['audio synthesis', /window\.AudioContext \|\| window\.webkitAudioContext/],
  ['read-only state', /window\.PixelMusicBox = \{/],
  ['reduced motion', /prefers-reduced-motion: reduce/]
]) assert.match(html, pattern, `missing expected feature: ${name}`);

const rowsBlock = (html.match(/const DEFAULT_ROWS = \[([\s\S]*?)\];/) || [])[1] || '';
const rows = [...rowsBlock.matchAll(/'([.x]{16})'/g)].map(match => match[1]);
assert.equal(rows.length, 8, 'the default pattern needs one 16-step row per tine');
const holes = rows.join('').split('').filter(ch => ch === 'x').length;
assert.ok(holes >= 6 && holes <= 24, `default pattern should be audible but sparse, got ${holes} holes`);

console.log(`Pixel Music Box smoke checks passed (${rows.length} tines, ${holes} default holes, ${scripts.length} inline script parsed).`);
