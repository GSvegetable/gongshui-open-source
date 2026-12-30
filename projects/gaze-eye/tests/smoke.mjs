// Zero-dependency structure checks for Gaze · Eye of Characters.
// Run with: node projects/gaze-eye/tests/smoke.mjs
import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';
import assert from 'node:assert/strict';

const read = file => readFileSync(new URL(file, import.meta.url), 'utf8');
const html = read('../index.html');
const embed = read('../embed.js');

// ---- 脚本：一个片元着色器块 + 一段内联 JS，都必须能被解析 ----
const scripts = [...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)];
const external = [...html.matchAll(/<script[^>]*\bsrc="([^"]+)"/g)].map(m => m[1]);
assert.deepEqual(external, ['../_embed/pause-shim.js'], 'the only external script is the pause shim');
const inline = scripts.filter(m => !/\bsrc=/.test(m[1]));
assert.equal(inline.length, 2, 'expected the fragment shader block and one inline script');
const shaderBlock = inline.find(m => /type="x-shader\/x-fragment"/.test(m[1]));
assert.ok(shaderBlock, 'the fragment shader lives in a type="x-shader/x-fragment" block');
assert.ok(shaderBlock[2].includes('precision highp float;'), 'the shader declares highp float');
const js = inline.find(m => m !== shaderBlock);
new Script(js[2], { filename: 'gaze-eye-inline.js' });
new Script(embed, { filename: 'gaze-eye-embed.js' });

// ---- 站点嵌入协议：shim 必须是 head 的第一个元素 ----
const shimAt = html.indexOf('pause-shim.js');
assert.ok(shimAt >= 0, 'the host pause protocol shim must be loaded');
assert.ok(html.includes('<script src="../_embed/pause-shim.js"></script>'), 'the shim tag keeps its exact form');
assert.ok(shimAt < html.indexOf('<meta charset'), 'the shim must come before the charset meta');
assert.ok(shimAt < html.indexOf('</head>'), 'the shim must live in head');

// ---- 不得引用任何外部资源 ----
const refs = [...html.matchAll(/(?:src|href)="([^"]+)"/gi)].map(m => m[1]);
assert.deepEqual(refs, ['../_embed/pause-shim.js'], 'the work must not pull anything from a CDN');
assert.ok(!/<img\b/i.test(html), 'the work must not embed images');
assert.ok(!/@import/i.test(html), 'the work must not import external stylesheets');

// ---- 字符表：69 个字符，排在 16 列的图集里 ----
const rampLine = js[2].match(/const RAMP=(".*?");/);
assert.ok(rampLine, 'the glyph ramp must be a single string literal');
const ramp = JSON.parse(rampLine[1]);
assert.equal(ramp.length, 69, 'the glyph ramp carries 69 characters');
assert.equal(ramp[0], ' ', 'the darkest glyph is a space');
assert.equal(ramp[ramp.length - 1], '$', 'the brightest glyph is a dollar sign');
assert.ok(shaderBlock[2].includes('mod(k,16.)'), 'glyph index to atlas column uses 16 columns');
assert.ok(shaderBlock[2].includes('floor(k/16.)'), 'glyph index to atlas row uses 16 columns');

// ---- 渲染技术特征 ----
const features = [
  ['webgl1 context', "getContext('webgl'"],
  ['glyph atlas canvas', "createElement('canvas')"],
  ['nearest sampling', 'gl.NEAREST'],
  ['clamp to edge', 'gl.CLAMP_TO_EDGE'],
  ['upper lid curve', 'float top(float x)'],
  ['lower lid curve', 'float bot(float x)'],
  ['blink blend', 'float up=mix(u0,meet,blink), low=mix(l0,meet,blink)'],
  ['iris spokes', 'spoke=n(d*17.'],
  ['limbal ring', 'else if(a<1.09){L=0.;}'],
  ['sclera fbm', 'fbm(q.xy*vec2(24.,9.)'],
  ['catchlights', 'c+=white*('],
  ['eyebrow blobs', 'float w=blob(wp,vec2(-.93,.45)'],
  ['lashes', 'float sway=.12*sin(t*1.3+x*9.)'],
  ['glitch rows', 'if(gli>0.'],
  ['gaze spring', 'vx+=((ax-gx)*80-vx*17)*dt'],
  ['pointer capture', 'cv.setPointerCapture'],
  ['tip fade', 'tip.style.opacity=0']
];
for (const [name, needle] of features) {
  assert.ok(html.includes(needle), 'missing expected feature: ' + name);
}
assert.ok(html.includes("getContext('webgl',{antialias:false,alpha:false})"), 'the raw canvas context options stay fixed');

// ---- embed.js ----
assert.ok(embed.includes("kind: 'gaze-eye'"), 'embed.js declares the work kind');
assert.ok(embed.includes("src: './index.html'"), 'embed.js points at the standalone entry');
assert.ok(embed.includes("new URL('../_embed/runtime.js', script.src)"), 'embed.js loads the shared runtime');
console.log('gaze-eye smoke ok');
