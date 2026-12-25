// Zero-dependency structure checks for Water Drop.
// Run with: node tests/smoke.mjs
import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';
import assert from 'node:assert/strict';

const read = file => readFileSync(new URL(file, import.meta.url), 'utf8');
const html = read('../index.html');
const embed = read('../embed.js');

// ---- 只有一个不带 src 的内联脚本，且必须能被 node:vm 解析 ----
const heads = html.split('<script').slice(1).map(chunk => chunk.split('>')[0]);
const inlineHeads = heads.filter(head => !head.includes('src='));
assert.equal(inlineHeads.length, 1, 'expected exactly one inline script');
const start = html.indexOf('<script>');
const end = html.indexOf('</script>', start);
assert.ok(start >= 0 && end > start, 'the inline script must be present');
new Script(html.slice(start + 8, end), { filename: 'water-drop-inline.js' });
new Script(embed, { filename: 'water-drop-embed.js' });

// ---- 站点嵌入协议：shim 第一、命令桥第二，顺序不能换 ----
const shimAt = html.indexOf('pause-shim.js');
const cmdAt = html.indexOf('work-commands.js');
assert.ok(shimAt >= 0, 'the host pause protocol shim must be loaded');
assert.ok(cmdAt >= 0, 'the work must join the host command protocol');
assert.ok(shimAt < cmdAt, 'the pause shim must come before the command bridge');
assert.ok(html.includes('<script src="../_embed/pause-shim.js"></script>'),
  'the pause shim must be the first script in head');
assert.ok(html.includes('<script src="../_embed/work-commands.js"></script>'),
  'the command bridge must be the second script in head');
const headEnd = html.indexOf('</head>');
assert.ok(shimAt < html.indexOf('<meta charset'), 'the shim must be the first thing in head');
assert.ok(cmdAt < headEnd, 'both embed protocol scripts must live in head');
assert.ok(html.includes('viewport-fit=cover'), 'the viewport must opt into safe areas');

// ---- 不得引用任何外部资源 ----
const external = [...html.matchAll(/(?:src|href)="(https?:[^"]+)"/gi)].map(m => m[1]);
assert.deepEqual(external, [], 'the work must not pull anything from a CDN');
assert.ok(!/<img\b/i.test(html), 'the work must not embed images');
assert.ok(!/@import/i.test(html), 'the work must not import external stylesheets');

// ---- 渲染技术特征 ----
const features = [
  ['webgl2 context', "getContext('webgl2'"],
  ['float render targets', 'EXT_color_buffer_float'],
  ['float blending', 'EXT_float_blend'],
  ['sphere tracing loop', 'mapDrop('],
  ['snell refraction', 'refract('],
  ['dispersion ior red', 'IOR_R = 1.3316'],
  ['dispersion ior green', 'IOR_G = 1.3330'],
  ['dispersion ior blue', 'IOR_B = 1.3348'],
  ['derivative anti aliasing', 'fwidth('],
  ['fresnel schlick', 'pow(1.0 - ndv, 5.0)'],
  ['caustic photon pass', 'uPhotonWeight'],
  ['teardrop cone', 'sdRoundCone'],
  ['smooth minimum blend', 'smin('],
  ['surface tension noise', 'vnoise(']
];
for (const [name, needle] of features) {
  assert.ok(html.includes(needle), 'missing expected feature: ' + name);
}

// 三个通道必须各自折射：R/G/B 各有一条 refract 调用
const channelRefs = (html.match(/refract\(rd, N, 1\.0 \/ IOR_[RGB]\)/g) || []).length;
assert.equal(channelRefs, 3, 'expected one entry refraction per dispersion channel, got ' + channelRefs);

// 折射必须去采样背景贴图，而不是只用几何色
assert.ok(html.includes('uBg'), 'the droplet pass must sample a background texture');
assert.ok(/texture\(uBg/.test(html), 'the droplet pass must read the background texture');
assert.ok(html.includes('projectUV'), 'refracted rays must be projected back into the background texture');

// ---- 性能与交互约定 ----
assert.ok(html.includes('Math.min(window.devicePixelRatio || 1, 2)'), 'device pixel ratio must be capped at 2');
assert.ok(/maxEdge:\s*640/.test(html) && /maxEdge:\s*1280/.test(html), 'quality tiers must exist');
assert.ok(html.includes('prefers-reduced-motion'), 'reduced motion must be respected');
assert.ok(html.includes('touch-action:none'), 'the canvas must not pan on touch');
assert.ok(html.includes('requestAnimationFrame'), 'the work must run an animation loop');
assert.ok(html.includes('gongshui:work:command'), 'the work must answer the host command protocol');

// ---- embed.js ----
assert.ok(embed.includes("../_embed/runtime.js"), 'embed.js must load the shared runtime');
assert.ok(embed.includes("kind: 'water-drop'"), 'embed.js must announce its kind');
assert.ok(embed.includes("title: '一滴水 · Water Drop'"), 'embed.js must carry the work title');

console.log('Water Drop smoke checks passed (' + inlineHeads.length + ' inline script parsed, ' +
  features.length + ' render features found).');
