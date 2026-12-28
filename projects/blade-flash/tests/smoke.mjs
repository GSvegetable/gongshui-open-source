// Zero-dependency structure checks for Blade Flash.
// Run with: node tests/smoke.mjs
import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';
import assert from 'node:assert/strict';

const read = file => readFileSync(new URL(file, import.meta.url), 'utf8');
const simple = read('../index.html');
const easter = read('../versions/2.0/index.html');
const heavy = read('../versions/3.0/index.html');
const embed = read('../embed.js');

// 三个版本各自只有一个不带 src 的内联脚本，而且能通过语法检查
for (const [name, html] of [['1.0', simple], ['2.0', easter], ['3.0', heavy]]) {
  const heads = html.split('<script').slice(1).map(chunk => chunk.split('>')[0]);
  const inlineHeads = heads.filter(head => !head.includes('src='));
  assert.equal(inlineHeads.length, 1, name + ': expected exactly one inline script');
  const start = html.indexOf('<script>');
  const end = html.indexOf('</script>', start);
  new Script(html.slice(start + 8, end), { filename: 'blade-flash-' + name + '.js' });
}
new Script(embed, { filename: 'blade-flash-embed.js' });

// 暂停协议：每个版本都在 <head> 里先加载 shim
assert.ok(simple.includes('<script src="../_embed/pause-shim.js"></script>'),
  'the 1.0 edition must load the pause shim');
assert.ok(easter.includes('<script src="../../../_embed/pause-shim.js"></script>'),
  'the 2.0 edition must load the pause shim');
assert.ok(heavy.includes('<script src="../../../_embed/pause-shim.js"></script>'),
  'the 3.0 edition must load the pause shim');
assert.ok(easter.indexOf('pause-shim.js') < easter.indexOf('work-commands.js'),
  'the pause shim must come before the command bridge');

// 不引任何外部资源
for (const [name, html] of [['1.0', simple], ['2.0', easter], ['3.0', heavy]]) {
  const external = [...html.matchAll(/(?:src|href)="(https?:[^"]+)"/gi)].map(m => m[1]);
  assert.deepEqual(external, [], name + ': the work must not pull anything from a CDN');
  assert.ok(html.includes('viewport-fit=cover'), name + ': the viewport must opt into safe areas');
  assert.ok(html.includes('<meta name="description"'), name + ': the work needs a description meta');
  assert.ok(!html.includes('claude:search'), name + ': the placeholder meta must be replaced');
}

// 2.0：色调按钮与宿主命令通道
assert.ok(easter.includes('id="tone"'), 'the 2.0 edition keeps its tone button');
assert.ok(easter.includes('html.gongshui-panel-controls #tone{display:none}'),
  'the tone button must hide itself when the host takes over the controls');
assert.ok(easter.includes("addEventListener('gongshui:work:command'"),
  'the 2.0 edition must accept the host tone command');
assert.ok(easter.includes("if(d&&d.id==='tone')toggleTone()"),
  'the tone command must toggle the palette');
assert.ok(easter.includes('gongshui:work:command'), 'the 2.0 edition must join the command protocol');

// 2.0：画 G 的彩蛋
assert.ok(easter.includes('function isG(path)'), 'the 2.0 edition must recognise the G gesture');
assert.ok(easter.includes('if(isG(cur)&&!egg)'), 'a G stroke must trigger the easter egg');
assert.ok(easter.includes('function shatter(t)'), 'the 2.0 edition must have the shatter timeline');
assert.ok(easter.includes('let egg=null'), 'the easter egg state must exist');

// 三个版本的刀光本体都得在
for (const [name, html] of [['1.0', simple], ['2.0', easter], ['3.0', heavy]]) {
  assert.ok(html.includes('const blade=prog('), name + ': the blade shader is missing');
  assert.ok(html.includes('function slash('), name + ': the slash builder is missing');
  assert.ok(html.includes('gl_PointSize'), name + ': the spray particles are missing');
}

// 3.0：色差通道必须是标量（原始文件把 .r/.g/.b 塞进 vec3，着色器编译不过，画面全黑）
assert.ok(heavy.includes('float colR=') && heavy.includes('float colG=') && heavy.includes('float colB='),
  'the 3.0 edition must sample the colour channels as floats');
assert.ok(!/vec3\s+col[RGB]=/.test(heavy),
  'the 3.0 edition must not pack a scalar channel into a vec3');

// 3.0：整笔轨迹要留给斩击构建，不能被逐帧的时间窗过滤冲掉
assert.ok(!heavy.includes('trail=trail.filter'),
  'the 3.0 edition must not drop the stroke trail inside the render loop');
assert.ok(heavy.includes('const live=trail.filter'),
  'the 3.0 edition must render from a short live window instead');
assert.ok(heavy.includes('if(trail.length>600)trail.splice'),
  'the 3.0 edition must cap the stroke trail');

// 嵌入入口
assert.ok(embed.includes('../_embed/runtime.js'), 'embed.js must load the shared runtime');
assert.ok(embed.includes("kind: 'blade-flash'"), 'embed.js must announce its kind');
assert.ok(embed.includes("'./versions/2.0/index.html'"), 'embed.js must default to the 2.0 edition');
assert.ok(embed.includes("'./versions/3.0/index.html'"), 'embed.js must know the 3.0 edition');
assert.ok(embed.includes("'./index.html'"), 'embed.js must know the 1.0 edition');

console.log('Blade Flash smoke checks passed (three editions, G gesture, panel tone command, no external assets).');
