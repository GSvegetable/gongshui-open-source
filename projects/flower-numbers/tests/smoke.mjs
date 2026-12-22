// Zero-dependency structure checks for Flower Numbers.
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
  assert.match(html, /<meta name="description" content="[^"]+">/, version + ': the page needs a real description');
  assert.deepEqual(externalRefs(html), [], version + ': the work must not pull anything from a CDN');
  const scripts = inlineScripts(html);
  assert.ok(scripts.length >= 1, version + ': expected an inline script');
  scripts.forEach((code, i) => new Script(code, { filename: 'flower-numbers-' + version + '-' + i + '.js' }));
}

const v1 = read('../index.html');
const v2 = read('../versions/2.0/index.html');
assert.match(v1, /const sprites=KINDS\.map\(\(\[petal,core,n\]\)=>\{/, '1.0 draws one sprite per flower kind');
assert.match(v2, /const sprites=KINDS\.map\(\(\[petal,core,n\]\)=>\[0,1,2,3\]\.map/, '2.0 draws four sprite variants per flower kind');
assert.match(v2, /const clumps=/, '2.0 adds a leaf layer');
assert.match(v2, /start:now\+/, '2.0 staggers the flower swap from the bottom up');


assert.match(embed, /new URL\('\.\.\/_embed\/runtime\.js', script\.src\)/, 'embed.js must load the shared runtime');
assert.match(embed, /kind: 'flower-numbers'/, 'embed.js must announce its kind');
new Script(embed, { filename: 'flower-numbers-embed.js' });

console.log('Flower Numbers smoke checks passed.');
