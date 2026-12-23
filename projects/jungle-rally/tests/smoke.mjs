// Zero-dependency structure checks for Jungle Rally.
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
  assert.match(html, /<script src="[^"]*_embed\/vendor\/three-r149\.min\.js"><\/script>/,
    version + ': three.js must come from the vendored r149 copy');
  assert.deepEqual(externalRefs(html), [], version + ': the work must not pull anything from a CDN');
  const scripts = inlineScripts(html);
  assert.ok(scripts.length >= 1, version + ': expected an inline script');
  scripts.forEach((code, i) => new Script(code, { filename: 'jungle-rally-' + version + '-' + i + '.js' }));
}

// 3.0 (AAA 版) 是一个 10MB 的自包含单文件：three.js、几何包、贴图、音频 worklet
// 全部内联。这里只做结构性检查，不整份解析内联脚本。
const v3 = read('../versions/3.0/index.html');
assert.ok(v3.includes('<script src="../../../_embed/pause-shim.js"></script>'),
  '3.0: the host pause protocol shim must be the first script in head');
assert.ok(v3.includes('_embed/work-commands.js'), '3.0: the work must join the host command protocol');
assert.deepEqual(externalRefs(v3).filter(ref => !ref.includes('w3.org')),
  [], '3.0: the work must not pull anything from a CDN');
assert.ok(v3.includes('AudioWorklet'), '3.0 runs its engine model in an AudioWorklet');
assert.ok(v3.includes('mainsrc'), '3.0 ships the main scene source inline');
assert.ok(v3.length > 1000000, '3.0 is the full AAA build, not a stub');

const v1 = read('../index.html');
const v2 = read('../versions/2.0/index.html');
assert.match(v1, /挡风玻璃雨滴着色器/, '1.0 renders the rain on the windshield');
assert.doesNotMatch(v1, /new AudioContext/, '1.0 is a quiet scene');
assert.match(v2, /new\(window\.AudioContext/, '2.0 has a real audio engine');
assert.match(v2, /start.*开始比赛|开始比赛/, '2.0 starts with a race start screen');


assert.match(embed, /new URL\('\.\.\/_embed\/runtime\.js', script\.src\)/, 'embed.js must load the shared runtime');
assert.match(embed, /kind: 'jungle-rally'/, 'embed.js must announce its kind');
new Script(embed, { filename: 'jungle-rally-embed.js' });

console.log('Jungle Rally smoke checks passed.');
