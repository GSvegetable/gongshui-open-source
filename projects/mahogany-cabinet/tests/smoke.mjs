// Zero-dependency structure checks for Mahogany Cabinet.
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
  assert.match(html, /<script src="[^"]*_embed\/vendor\/three\.min\.js"><\/script>/,
    version + ': three.js must come from the vendored copy');
  assert.deepEqual(externalRefs(html), [], version + ': the work must not pull anything from a CDN');
  const scripts = inlineScripts(html);
  assert.ok(scripts.length >= 1, version + ': expected an inline script');
  scripts.forEach((code, i) => new Script(code, { filename: 'mahogany-cabinet-' + version + '-' + i + '.js' }));
}

const v1 = read('../index.html');
const v2 = read('../versions/2.0/index.html');
assert.match(v1, /knock\(/, 'the drawer sound is synthesised at runtime');
assert.match(v1, /TRAVEL/, 'the drawers travel on a track in 1.0');
assert.match(v2, /warp\(/, 'the 2.0 panels are warped instead of being flat planes');
assert.match(v2, /clink/, 'the 2.0 build knows the new clink sound');
assert.match(v2, /userData\.h/, 'the 2.0 handles hang on a hinge');
assert.doesNotMatch(v1, /warp\(/, '1.0 keeps the flat panels');

assert.match(embed, /new URL\('\.\.\/_embed\/runtime\.js', script\.src\)/, 'embed.js must load the shared runtime');
assert.match(embed, /kind: 'mahogany-cabinet'/, 'embed.js must announce its kind');
new Script(embed, { filename: 'mahogany-cabinet-embed.js' });

console.log('mahogany-cabinet smoke checks passed.');
