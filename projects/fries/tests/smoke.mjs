// Zero-dependency structure checks for Fries 360.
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
  assert.match(html, /<meta name="viewport"[^>]*width=device-width/, version + ': the viewport must be set for phones');
  assert.match(html, /<script src="[^"]*_embed\/vendor\/three\.min\.js"><\/script>/,
    version + ': three.js must come from the vendored copy');
  assert.deepEqual(externalRefs(html), [], version + ': the work must not pull anything from a CDN');
  const scripts = inlineScripts(html);
  assert.ok(scripts.length >= 1, version + ': expected an inline script');
  scripts.forEach((code, i) => new Script(code, { filename: 'fries-' + version + '-' + i + '.js' }));
}

const v1 = read('../index.html');
const v2 = read('../versions/2.0/index.html');
assert.match(v1, /InstancedMesh/, 'the salt grains are instanced');
assert.match(v2, /ssaoMat/, '2.0 renders ambient occlusion');
assert.match(v2, /dofMat/, '2.0 renders depth of field');
assert.match(v2, /frySSS/, '2.0 gives the fries subsurface scattering');

assert.match(embed, /new URL\('\.\.\/_embed\/runtime\.js', script\.src\)/, 'embed.js must load the shared runtime');
assert.match(embed, /kind: 'fries'/, 'embed.js must announce its kind');
new Script(embed, { filename: 'fries-embed.js' });

console.log('fries smoke checks passed.');
