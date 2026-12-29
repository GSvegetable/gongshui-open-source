# AI 提示词 · 罗马立柱 · Roman Columns

复制下面这段提示词，发给任何一个会写代码的 AI，它就会给你一件**规格与原作对齐**的作品：
同一个网格、同样的音高、同样的时间常量、同样的手感。

- 在线体验：<https://gsvegetable.github.io/gongshui-open-source/roman-columns/>
- 源码：<https://github.com/GSvegetable/gongshui-open-source/tree/main/projects/roman-columns>
- 许可：MIT（提示词随作品同许可发布）

## 怎么用

1. 复制整段提示词（一个代码块就是一整段，别拆开）。
2. 粘给你的 AI。如果它还没动手，就直接说「按这段提示词做，输出完整文件」。
3. 拿到产物自己打开跑一遍，对照提示词末尾的自查清单验收。

提示词里的数字不是估的，是从原作源码里逐条抠出来的：几何尺寸、配色色号、
音高与泛音权重、时间常量、交互键位，全部写死。只输出一个完整的 index.html（HTML + 内联 CSS + 内联 JS 全部塞进这一个文件）

## 中文提示词

```text
请写一个单文件 HTML 网页：一座用代码实时建模出来的三柱庭。三根罗马柱全是运行时算出的几何体，没有一个模型文件：科林斯柱的柱础是旋转成型剖面，柱身是逐格算出来的 24 道圆头凹槽，柱头的莨苕叶与涡卷是参数曲面和扫掠管体；第二根是鎏金葡萄藤螺旋柱；第三根是仿图拉真柱的螺旋人物浮雕柱，浮雕由一张 canvas 高度图驱动顶点位移。可单指转视角、双指缩放平移，或点底部按钮跳到某个部位。

只输出一个完整的 index.html（HTML + 内联 CSS + 内联 JS 全塞进这一个文件）。不要解释，直接给代码。

【硬约束，违反任意一条即算不合格】
1. 单文件：除 3D 库外全部内联。3D 库用仓库自带的 three.js r128，从相对路径加载离线副本（如 vendor/three.min.js），不要写网址、不要连 CDN、不要构建工具。
2. 零素材：不加载任何图片、模型、字体、音频；所有纹理用运行时 canvas 画。
3. 写实风：真实光照、软阴影、PBR 金属度与粗糙度，不要卡通描边与纯色背景板。
4. 移动端：canvas 用 pointer 事件并设 touch-action: none；viewport 带 viewport-fit=cover；底部按钮可横滑。
5. 尊重 prefers-reduced-motion: reduce：本作品没有自动旋转，命中时保持静止画面即可。
6. 不联网、不读外部数据。

【渲染器与相机】
- WebGLRenderer({antialias:true, alpha:true})；setPixelRatio 取 min(devicePixelRatio, 2)；shadowMap.enabled = true，type = PCFSoftShadowMap。
- PerspectiveCamera(35, 1, .1, 100)；body 用径向渐变：浅色 #d2cbbd 到 #7c7568，暗色 #38353e 到 #0e0d11。

【大理石】
MeshStandardMaterial({color:0xeee8dd, roughness:.55, side:DoubleSide})。用 onBeforeCompile 注入三层值噪声做脉络：哈希 fract(sin(dot(p, vec3(12.9,78.2,37.7))) * 43758.5)；q = vn(vP*2.)*.6 + vn(vP*5.)*.3 + vn(vP*13.)*.1；vein = pow(1 - abs(sin(vP.x*2.3 + vP.y*1.1 + vP.z*1.7 + q*7.)), 14.)；最后 diffuseColor.rgb *= 1 - .15*vein - .09*q - .04*vn(vP*55.)。

【第一根柱：白色大理石科林斯柱】
- 柱础：BoxGeometry(1.76, .22, 1.76) 置于 y = .11；其上用 LatheGeometry（128 段）接出圆盘线脚与凹弧，剖面 y 从 .22 升到 .68。
- 柱身：自写 BufferGeometry，网格 480 × 220。t = .5 - .5*cos(PI*v)，y 从 .68 到 10.2；r = .6 - .09*t^1.7，下端卷杀 .05*exp((y0-y)/.07)、上端 .03*exp((y-y1)/.06)；圆周 24 道圆头凹槽，槽深 .055*sqrt(k)，k = 1 - x*x - e*e。
- 柱颈：一圈联珠纹，30 组每组 3 颗，珠子中心半径 .533、y = 10.26。
- 柱心：钟形 LatheGeometry，y 从 10.3 收到 11.55，半径 .48 + .17*(i/20)^3。
- 莨苕叶：参数曲面，叶片网格 48 × 130；外圈 8 片（长 1.08、宽 .205），内圈 8 片（长 .66、宽 .215）；叶缘有裂片、细齿、叶脉与外翻叶尖。
- 涡卷：贝塞尔茎加螺旋扫出的管体，螺旋 2.3 圈、管半径 .175，正面起槽，末端收成小球，四向各一组。
- 顶板：带凹边的 ExtrudeGeometry 方板，bevelThickness .015、bevelSize .015、bevelSegments 3、curveSegments 40；两块，尺寸 .86 与 .91，厚 .11，分别落在 11.55 与 11.665。

【第二根柱：鎏金葡萄藤螺旋柱，摆在 x = 3.1】
- 金色 MeshStandardMaterial({color:0xdcae4c, metalness:.65, roughness:.32, emissive:0x2b1c04})；葡萄色 0x6b2450。
- 台座用 4 段 LatheGeometry 方形剖面旋转成型，面上有齿饰、金框与月桂花环。
- 柱身轴线正弦摆动并转 2.5 圈，半径 .44 收到 .38；表面 16 道螺旋凹槽，用 256 × 280 的自定义网格算出。
- 葡萄藤是 TubeGeometry 沿 CatmullRom 路径（管半径 .022）缠 3 圈；掌状叶 26 片；葡萄串 5 串，每串 3/6/6/5/4/2/1 颗。
- 柱头是独立 Group，整体缩放 .82：钟形柱心加三层叶（大理石、金、大理石）加 4 组大涡卷加 36 枚卵锚纹；顶板叠三块（.95 / 1 / .97）。

【第三根柱：螺旋叙事浮雕柱，摆在 x = 8.4】
- 先在 canvas 上画一整条浮雕带：每单位 200 像素，带高 1.143，整圈展开宽 4.4，情节分 7 段（士兵、骑兵、要塞、树、军旗），画完做半径 13 的模糊得到高度场。
- 柱身网格 560 × 840：高度从 2.3 到 10.3 分 7 段螺旋，每段采样高度场，位移 = (高度 - 40) / 215 * .1，顶点色按高度差加权，范围 .45 到 1.1。
- 柱头沿用第一根的科林斯柱头，整体缩放 1.36；柱座四面也做浮雕，另加月桂环。
- 顶饰是金松果：170 片鳞片按黄金角 2.39996 排列。

【光照与地面】
HemisphereLight(0xfff5e6, 0x45413c, .5)；主光 DirectionalLight(0xfff0d8, .72)，castShadow，阴影贴图 2048，bias -.0004，normalBias .012；补光 DirectionalLight(0xc8d6ff, .18)；地面是半径 7 的圆盘配 ShadowMaterial，opacity .3。

【视角与相机】
底部 13 个按钮，每个视角给一组参数 [视点高度 y, 取景高 h, 取景宽 w, 仰角 e, 目标 x]：人物柱 / 浮雕特写 / 人物柱头 / 人物柱座 / 三根 / 两根 / 新柱 / 新柱头 / 台座 / 旧柱 / 旧柱头 / 旧柱身 / 旧柱础。切换时 d = max(h, w / aspect) / .63；相机位置 = (tx + d*cos(e)*sin(az), ty + d*sin(e), tz + d*cos(e)*cos(az))，看向 (tx, ty, tz)。初始 az = .25、仰角 0、d = 20、ty = 6。

【交互】
- 单指拖动：水平改方位角，灵敏度 .008；垂直改仰角，灵敏度 .005，仰角夹在 -.6 到 1.2。
- 双指捏合：按两指间距比例改 d，夹在 2 到 40。
- 双指上下移动：平移 ty，夹在 0 到 15，并按当前方位角平移 tx 与 tz。
- 滚轮：d 乘 exp(deltaY * .001)，同样夹在 2 到 40。
- 顶部写作品名与一行操作提示，底部按钮横排可横滑。

【交付前自查，逐条确认】
1. 打开就是三柱庭，底部 13 个视角按钮都在。
2. 点任一按钮相机跳到对应部位，柱头特写能看清叶与卷。
3. 单指能转、双指能缩放平移、滚轮能缩放，角度不越界。
4. 凹槽是几何体不是贴图，能看出 24 道槽与收分。
5. 莨苕叶有裂片、细齿与外翻叶尖。
6. 涡卷末端收成小球，柱身没有破面或接缝亮线。
7. 大理石上有随位置变化的脉络。
8. 三根柱都有投影落在地面上。
9. 手机上单指拖动页面不滚动，底部按钮能横滑。
10. 全文搜不到任何 http(s) 外链，控制台没有报错。
```

## English prompt

```text
Build a single-file HTML page: a three-column court of Roman columns modelled live in code. Every column is runtime-generated geometry, no model files: a lathed base, a 24-flute shaft computed vertex by vertex, acanthus leaves and scrolls as parametric surfaces and swept tubes; a gilt vine-wound spiral column; a Trajan-style spiral relief column displaced from a canvas height map. Orbit with one finger, pinch and pan with two, or jump to a part with the bottom buttons.

Output exactly one complete index.html (HTML plus inlined CSS plus inlined JS in that one file). No explanation, just the code.

[HARD CONSTRAINTS - any violation fails]
1. One file: everything inline except the 3D library, which is the repository's vendored three.js r128 loaded from a relative path such as vendor/three.min.js. No URLs, no CDN, no build step.
2. Zero assets: no image, model, font or audio file; every texture is drawn on a runtime canvas.
3. Realistic: real lights, soft shadows, PBR metalness and roughness; no cartoon outlines, no flat backdrop.
4. Mobile-ready: pointer events on the canvas, touch-action: none, viewport with viewport-fit=cover, bottom buttons scroll sideways.
5. Respect prefers-reduced-motion: reduce: no auto rotation exists, keep the frame static.
6. No network, no external data.

[RENDERER, CAMERA]
WebGLRenderer({antialias:true, alpha:true}); setPixelRatio min(devicePixelRatio, 2); shadowMap enabled, type PCFSoftShadowMap. PerspectiveCamera(35, 1, .1, 100). Page background radial gradient, #d2cbbd to #7c7568 light, #38353e to #0e0d11 dark.

[MARBLE]
MeshStandardMaterial({color:0xeee8dd, roughness:.55, side:DoubleSide}). onBeforeCompile injects three octaves of value noise: hash fract(sin(dot(p, vec3(12.9,78.2,37.7))) * 43758.5); q = vn(vP*2.)*.6 + vn(vP*5.)*.3 + vn(vP*13.)*.1; vein = pow(1 - abs(sin(vP.x*2.3 + vP.y*1.1 + vP.z*1.7 + q*7.)), 14.); diffuseColor.rgb *= 1 - .15*vein - .09*q - .04*vn(vP*55.).

[COLUMN ONE, MARBLE CORINTHIAN]
Base BoxGeometry(1.76, .22, 1.76) at y = .11; above it a 128 segment LatheGeometry carries the disc moulding and cove from .22 to .68.
Shaft: custom BufferGeometry, grid 480 x 220, t = .5 - .5*cos(PI*v), y .68 to 10.2, r = .6 - .09*t^1.7, entasis .05*exp((y0-y)/.07) low and .03*exp((y-y1)/.06) high, 24 round-headed flutes of depth .055*sqrt(k), k = 1 - x*x - e*e.
Neck: 30 groups of 3 beads, centre radius .533, y 10.26.
Core: bell lathe, y 10.3 to 11.55, radius .48 + .17*(i/20)^3.
Leaves: parametric surface, grid 48 x 130, outer 8 (long 1.08, wide .205), inner 8 (.66, .215), with lobes, denticles, veins and a flipped tip.
Scrolls: swept tube along a bezier stem plus spiral, 2.3 turns, radius .175, grooved front, ball terminal, one per quadrant.
Abacus: ExtrudeGeometry slabs, bevelThickness .015, bevelSize .015, bevelSegments 3, curveSegments 40; two slabs .86 and .91 wide, .11 thick, at 11.55 and 11.665.

[COLUMN TWO, GILT VINE SPIRAL, x = 3.1]
Gold MeshStandardMaterial({color:0xdcae4c, metalness:.65, roughness:.32, emissive:0x2b1c04}); grape 0x6b2450. Pedestal: 4 segment LatheGeometry square profile, dentils, gold frames, laurel ring. Axis sways sinusoidally over 2.5 turns, radius .44 to .38, 16 spiral flutes from a 256 x 280 grid. Vines: TubeGeometry on a CatmullRomCurve3, radius .022, 3 turns; 26 palmate leaves; 5 bunches of 3/6/6/5/4/2/1 berries. Capital Group scaled .82: bell core, three leaf tiers, 4 large scrolls, 36 egg-and-dart motifs, three abaci (.95 / 1 / .97).

[COLUMN THREE, SPIRAL RELIEF, x = 8.4]
Paint one relief band on canvas: 200 pixels per unit, band height 1.143, unwrapped width 4.4, story in 7 stretches (soldier, rider, fort, tree, standard), blurred radius 13 into a height field. Shaft grid 560 x 840, height 2.3 to 10.3 in 7 spiral stretches, displacement = (height - 40) / 215 * .1, vertex colour .45 to 1.1. Capital reuses column one scaled 1.36; pedestal relief on four sides. Finial: gilt pine cone, 170 scales on golden angle 2.39996.

[LIGHTS AND GROUND]
HemisphereLight(0xfff5e6, 0x45413c, .5); key DirectionalLight(0xfff0d8, .72) castShadow, shadow map 2048, bias -.0004, normalBias .012; fill DirectionalLight(0xc8d6ff, .18); ground disc radius 7, ShadowMaterial opacity .3.

[VIEWS]
13 bottom buttons, each a tuple [eye y, frame height h, frame width w, elevation e, target x]: figure column / relief close-up / figure capital / figure pedestal / three / two / new column / new capital / pedestal / old column / old capital / old shaft / old base. Distance d = max(h, w / aspect) / .63; camera at (tx + d*cos(e)*sin(az), ty + d*sin(e), tz + d*cos(e)*cos(az)) looking at (tx, ty, tz). Start az = .25, elevation 0, d = 20, ty = 6.

[INTERACTION]
One finger: azimuth at .008, elevation at .005, elevation clamped -.6 to 1.2. Two finger pinch: d follows the span ratio, clamped 2 to 40. Two finger vertical drag: pan ty clamped 0 to 15, pan tx and tz along the azimuth. Wheel: d *= exp(deltaY * .001), clamped 2 to 40. Title and a one line hint on top, buttons in a scrollable row below.

[SELF-CHECK]
1. The court loads with all 13 view buttons.
2. Each button jumps to its part; the capital close-up shows leaves and scrolls.
3. One finger orbits, two fingers zoom and pan, wheel zooms, angles stay in range.
4. 24 flutes exist as geometry with visible entasis.
5. Leaves show lobes, denticles and a flipped tip.
6. Scrolls end in a ball, the shaft has no cracks.
7. Marble veining changes across the surface.
8. All three columns cast shadows.
9. On a phone the page does not scroll and the buttons scroll sideways.
10. No http(s) link in the file, no console errors.
```

## 复刻件会跟原作有哪些差别

复刻件只做默认的 4.0 三柱庭（原作另有 1.0 单柱、2.0 双柱、3.0 天穹柱三版）；不含宫水.com 的嵌入暂停与宿主按钮协议，three.js r128 由相对路径离线加载。

## 验收清单

照提示词末尾那份自查清单过一遍。复刻件与原作**不会逐像素相同**——渲染器、字体、
浏览器的实现，以及 AI 对「同样手感」的理解，都会有差别；但几何、音高、时间常量
这些硬指标应该对得上。

## 这份提示词是怎么维护的

- 唯一真源：`prompt.zh.txt` 与 `prompt.en.txt`（纯文本，可直接复制）。
- 规格清单：`spec.json`，列出提示词里写死的每一个常量，自动检查会拿它跟源码对账。
- 生成物：`prompt.js`（机器可读）、本文件、宫水.com 详情面板「复制提示词」按钮用的
  `prompts/roman-columns.json`。
- 改完提示词后运行 `python3 scripts/build_prompt.py` 重新生成，再跑 `python3 scripts/check_prompts.py` 对账。

## 出处

原作：罗马立柱 · Roman Columns，宫水.com 出品，MIT 许可。
这份提示词由原作源码反推写成，规格数字与源码一一对应。
