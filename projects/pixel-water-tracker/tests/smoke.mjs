// Zero-dependency structure checks for Pixel Water Tracker.
// Run with: node tests/smoke.mjs
import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';
import assert from 'node:assert/strict';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const embed = readFileSync(new URL('../embed.js', import.meta.url), 'utf8');

const scripts = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map(match => match[1]);
assert.equal(scripts.length, 1, 'expected exactly one inline script');
new Script(scripts[0], { filename: 'pixel-water-tracker-inline.js' });
new Script(embed, { filename: 'pixel-water-tracker-embed.js' });

assert.match(html, /<head>\s*<script src="\.\.\/_embed\/pause-shim\.js"><\/script>/,
  'the host pause protocol shim must be the first script in head');
assert.match(html, /<meta name="viewport"[^>]*viewport-fit=cover/, 'viewport must opt into safe areas');
assert.match(embed, /new URL\('\.\.\/_embed\/runtime\.js', script\.src\)/, 'embed.js must load the shared runtime');
assert.match(embed, /kind: 'pixel-water-tracker'/, 'embed.js must announce its kind');

for (const [name, pattern] of [
  ['pixel grid', /const GW = 120, GH = 137;/],
  ['daily goal', /const GOAL = 2;/],
  ['glass size', /const STEP = 0\.25;/],
  ['scale fill', /const FILL = 0\.64;/],
  ['dither matrix', /const BAYER = \[/],
  ['fish sprite', /const FISH = \[/],
  ['fish spawn', /function spawnFish\(\) \{/],
  ['pouring stream', /function startStream\(\) \{/],
  ['local storage', /localStorage\.setItem\(KEY/],
  ['read-only state', /window\.pixelWaterTracker = \{/],
  ['reduced motion', /prefers-reduced-motion: reduce/],
  ['embedded fonts', /@font-face\{font-family:'Poppins'[^}]*base64/]
]) assert.match(html, pattern, 'missing expected feature: ' + name);

const fontFaces = (html.match(/@font-face\{/g) || []).length;
assert.equal(fontFaces, 4, 'expected 4 embedded font faces, got ' + fontFaces);

const fishRows = (html.match(/const FISH = \[([\s\S]*?)\];/) || [])[1] || '';
const fishLines = fishRows.split('\n').map(line => line.trim().replace(/^'|',?$/g, '')).filter(Boolean);
assert.ok(fishLines.length >= 12, 'the fish sprite needs at least 12 rows');
assert.ok(fishLines.every(line => line.length === 20), 'every fish row must be 20 cells wide');
const body = fishLines.join('');
assert.ok(body.includes('O') && body.includes('R') && body.includes('W'),
  'the fish sprite needs body, fin and belly colours');

console.log('Pixel Water Tracker smoke checks passed (' + scripts.length + ' inline script parsed, ' + fontFaces + ' embedded fonts, ' + fishLines.length + ' fish rows).');
