# AI 提示词 · 花朵数字 · Flower Numbers

复制下面这段提示词，发给任何一个会写代码的 AI，它就会给你一件**规格与原作对齐**的作品：
同一个网格、同样的音高、同样的时间常量、同样的手感。

- 在线体验：<https://gsvegetable.github.io/gongshui-open-source/flower-numbers/>
- 源码：<https://github.com/GSvegetable/gongshui-open-source/tree/main/projects/flower-numbers>
- 许可：MIT（提示词随作品同许可发布）

## 怎么用

1. 复制整段提示词（一个代码块就是一整段，别拆开）。
2. 粘给你的 AI。如果它还没动手，就直接说「按这段提示词做，输出完整文件」。
3. 拿到产物自己打开跑一遍，对照提示词末尾的自查清单验收。

提示词里的数字不是估的，是从原作源码里逐条抠出来的：几何尺寸、配色色号、
音高与泛音权重、时间常量、交互键位，全部写死。只输出一个完整的 index.html（HTML + 内联 CSS + 内联 JS 全部塞进这一个文件）

## 中文提示词

```text
请写一个单文件 HTML 网页，做「花朵数字」（Flower Numbers）：在一片夜色草地上，用一朵一朵花拼出数字 0 到 9。点一下换下一个数字；手指划过花会把花推开、抖落花瓣；还能切换成用花摆成的时钟（时、分两列，每分钟重排一次）。

只输出一个完整的 index.html（HTML + 内联 CSS + 内联 JS 全部塞进这一个文件）。不要解释，直接给代码。

【硬约束，违反任意一条即算不合格】
1. 单文件零依赖：不引入任何 JS/CSS 库，不用 CDN，不用构建工具。
2. 零素材：不加载任何图片、字体、音频文件。草叶、花瓣、花心全部用 Canvas 现画。
3. 移动端可用：canvas 用 pointer 事件，CSS 设 touch-action: none；窗口尺寸变化时重画草地并重排布局。
4. 尊重 prefers-reduced-motion: reduce，命中时减慢或停掉花瓣飘落与风的摆动。
5. 不联网、不读取外部数据；也不要写 localStorage（这作品本来就没有存档）。
6. 花必须是「画出来的植物」而不是贴图：每种花有 4 张随机变体，运行时用 Canvas 画成渐变花瓣、带叶脉的叶片、外翻花蕊与散粒花心。

【画布与布局】
- 画布铺满视口，devicePixelRatio 上限 2，逻辑宽高 = innerWidth / innerHeight。
- 背景一次性画进离屏画布，主循环每帧只贴一次。
- 数字模式：一屏一个数字。缩放 s = min(W/140, (H-150)/170)，骨架左上角落在 (W/2 - 50*s, (H-60)/2 - 74*s)，共 85 朵花。
- 时钟模式：时、分各两位共四格，缩放 s = min(W/260, (H-110)/340)，每格 38 朵花；列间距 120*s，左列 x = W/2 - 110*s、右列 x = W/2 + 10*s；上排 y = (H-70)/2 - 160*s、下排 y = (H-70)/2 + 10*s。
- 每个采样点在成图坐标上再加正负 9 的随机抖动。
- 花朵半径：20% 的花取随机 5 到 7，其余取 9 到 13.5，再乘 s；时钟模式整体再乘 1.2。
- 时钟四格用不同花种：第 0、1、2、3 格依次用第 0、4、2、3 种花。

【数字骨架：10 个数字的折线定义】
骨架写在一个 100×150 的局部坐标系里；oval(cx,cy,rx,ry,a,b) 表示在椭圆上取 25 个点，起点角 a、终点角 b（度），第 i 个点的角度是 (a+(b-a)*i/24)。
- 0: oval(50,75,38,68,0,360)
- 1: [[28,35],[55,8],[55,140]] + [[22,140],[88,140]]
- 2: oval(50,42,36,34,180,390) + [14,140] + [88,140]
- 3: oval(48,40,32,32,200,450) + oval(48,106,36,35,270,520)
- 4: [[68,140],[68,8],[10,100],[92,100]]
- 5: [[82,8],[24,8],[18,70]] + oval(48,100,38,40,225,510)
- 6: oval(58,70,44,62,290,180) + oval(50,103,36,37,180,540)
- 7: [[14,8],[86,8],[38,140]]
- 8: oval(50,40,31,32,0,360) + oval(50,107,38,35,0,360)
- 9: oval(50,45,36,37,0,360) + oval(42,78,44,62,0,110)
采样方式：把每条折线按长度累加成总长 L，再等距取 n 个点，第 k 个点落在 t = (k+.5)/n × L 处。

【十种花的配色：花瓣色 花心色 花瓣数】
1: #f4f1e6 #e8b21e 11
2: #d8202a #4a0d10 5
3: #93c4ee #f3e58a 5
4: #f6c318 #6b3a0c 12
5: #f4b4cb #c9466f 5
6: #a768d8 #f6e9a0 5
7: #f5862a #8a2d08 9
8: #f7f3fb #7a55c0 6
9: #ef4f8b #ffd45a 8
10: #5a7ff0 #fff3b0 7

【一朵花怎么画】
- 每种花预先画 4 张 128×128 的贴图，每张随机竖向缩放 .72 到 1、随机旋转 0 到 7。
- 花瓣用三次贝塞尔画成叶片，从花心到瓣尖拉一条线性渐变，三段色分别是花瓣色的暗调 -0.55、中调 -0.1 与亮调 0 到 0.25；每片花瓣再画 3 条叶脉（透明度 .35、线宽 1）。
- 花瓣数大于 8 时画两圈，瓣长随机 46 到 56，外圈再乘 0.82；瓣宽是瓣长的 .16（花瓣数大于 8）、.82（等于 5）或 .5。
- 花心是半径 17（花瓣数大于 10）或 11 的圆，加一层径向渐变，再在外面撒 45 粒半径 .8 到 2 的散粒花心。

【草地】
- 底色 #1c3320，先铺 W×H/110 片叶子（弧线由二次贝塞尔画出），再铺 W×H/30 根圆头草叶（色相 85 到 135），再撒 W×H/2500 粒浮尘。
- 最后叠 9 团明暗：半径 80 到 220 的径向渐变，奇数团偏亮、偶数团偏暗。
- 每朵花底下垫一丛叶子（5 丛、每丛 9 片，叶长 30 到 52），叶片带阴影。

【换数字时的飞行】
- 目标点按纵坐标从下往上错峰起飞：一朵花的启动时刻 = 当前时刻 + (最下点 y - 目标点 y) / (最下点 y - 最上点 y) × 450，再加 0 到 150 的随机。
- 单朵飞行时长 850 毫秒，位移用 smoothstep 插值；同时按横向差值加一个二次曲线分量，弯度随机在正负 .22 之间。
- 飞行过半就换成新花种，并按 60% 的概率抖落几片旧花瓣；花瓣上限 200 片，每片是 6×3 的椭圆，速度每帧乘 .95、每帧下坠 .05、寿命每帧减 0.012。
- 旧花瓣从原位散开，落地轨迹是抛物线。

【静止时的呼吸】
- 每朵花朝目标做弹簧收敛：vx = (vx + (tx - x) × 0.025) × .82，vy 同理；半径按 (目标半径 - 当前半径) × .1 收敛；朝向角每帧加 (vx + vy) × 0.012。
- 渲染时再叠一点正弦摇摆。

【交互】
- 点一下画面（位移小于 10 像素）换下一个数字；时钟模式下点画面不换数字。
- 手指划过花：距离小于 75 的花被推开，推力 = (75 - 距离) × .08。
- 自动模式每 2200 毫秒换一个数字。
- 时钟模式每分钟重排一次布局。
- 键盘：直接按数字键跳到那个数字，并切到手动模式。

【状态与存储】
- 三种模式：auto（自动轮播，默认）、manual（手动）、clock（时钟）。
- 底部一排三个按钮：自动 / 下一个 / 时钟，当前模式在按钮上高亮。
- 不写 localStorage；刷新后回到自动模式、当前数字 0。

【交付前自查，逐条确认】
1. 双击打开就是一片草地，上面用花拼着一个数字。
2. 点一下就换下一个数字，而且花是「飞」过去的，不是瞬移。
3. 花是运行时画出来的渐变花朵，每朵都不一样。
4. 手指划过花时花会被推开、抖落花瓣。
5. 「时钟」按钮能切到时/分两列的钟面，每分钟重排。
6. 自动模式每 2200 毫秒换一个数字，手动模式下不自动换。
7. 按数字键能直接跳到对应数字。
8. 手机上：触摸不会触发页面滚动。
9. 浏览器控制台没有任何报错。
10. 文件里不出现任何外部网址。
```

## English prompt

```text
Build a single-file HTML page: "Flower Numbers". On a dark meadow, flowers assemble the digits 0 to 9. Tap the scene to switch to the next digit, swipe a finger through the flowers to shove them aside and shake petals loose, and switch to a flower clock (hours and minutes in two columns, rearranged every minute).

Output exactly one complete index.html (HTML plus inlined CSS plus inlined JS in that one file). No explanation, just the code.

[HARD CONSTRAINTS - breaking any of these fails the job]
1. One file, zero dependencies: no JS or CSS libraries, no CDN, no build step.
2. Zero assets: load no image, font, audio or video file. Grass, petals and flower centres are all drawn on a Canvas at runtime.
3. Works on mobile: pointer events on the canvas, CSS touch-action: none, re-render the grass and re-layout on resize.
4. Respect prefers-reduced-motion: reduce - slow down or stop petal fall and wind sway when it matches.
5. No network, no external data, and no localStorage (this work has no save state).
6. Flowers must be drawn plants, not sprites: each kind has 4 random variants rendered on a Canvas with gradient petals, veined leaves, outward-flipped stamens and scattered pollen.

[CANVAS AND LAYOUT]
- The canvas fills the viewport, devicePixelRatio capped at 2, logical width and height = innerWidth / innerHeight.
- The background is painted once into an offscreen canvas; the main loop only blits it.
- Number mode: one digit on screen. Scale s = min(W/140, (H-150)/170); the skeleton's top-left lands at (W/2 - 50*s, (H-60)/2 - 74*s); 85 flowers in total.
- Clock mode: four cells (two digits of hours, two of minutes), scale s = min(W/260, (H-110)/340), 38 flowers per cell; column pitch 120*s, left column x = W/2 - 110*s, right column x = W/2 + 10*s; top row y = (H-70)/2 - 160*s, bottom row y = (H-70)/2 + 10*s.
- Each sampled point gets a random offset of plus or minus 9 in final screen coordinates.
- Flower radius: 20% of the flowers take a random 5 to 7, the rest take 9 to 13.5, then multiplied by s; in clock mode the whole thing is multiplied by 1.2 again.
- The four clock cells use different kinds: cells 0, 1, 2, 3 use kinds 0, 4, 2, 3.

[DIGIT SKELETONS: the polyline definition of all ten digits]
The skeleton lives in a local 100×150 coordinate system; oval(cx,cy,rx,ry,a,b) means 25 points on an ellipse from start angle a to end angle b in degrees, where point i sits at angle (a+(b-a)*i/24).
- 0: oval(50,75,38,68,0,360)
- 1: [[28,35],[55,8],[55,140]] + [[22,140],[88,140]]
- 2: oval(50,42,36,34,180,390) + [14,140] + [88,140]
- 3: oval(48,40,32,32,200,450) + oval(48,106,36,35,270,520)
- 4: [[68,140],[68,8],[10,100],[92,100]]
- 5: [[82,8],[24,8],[18,70]] + oval(48,100,38,40,225,510)
- 6: oval(58,70,44,62,290,180) + oval(50,103,36,37,180,540)
- 7: [[14,8],[86,8],[38,140]]
- 8: oval(50,40,31,32,0,360) + oval(50,107,38,35,0,360)
- 9: oval(50,45,36,37,0,360) + oval(42,78,44,62,0,110)
Sampling: accumulate the length of every polyline segment into a total L, then take n points evenly spaced along it, where point k sits at t = (k+.5)/n × L.

[THE TEN FLOWER KINDS: petal colour, centre colour, petal count]
1: #f4f1e6 #e8b21e 11
2: #d8202a #4a0d10 5
3: #93c4ee #f3e58a 5
4: #f6c318 #6b3a0c 12
5: #f4b4cb #c9466f 5
6: #a768d8 #f6e9a0 5
7: #f5862a #8a2d08 9
8: #f7f3fb #7a55c0 6
9: #ef4f8b #ffd45a 8
10: #5a7ff0 #fff3b0 7

[HOW ONE FLOWER IS DRAWN]
- Pre-render 4 variants per kind on 128×128 canvases, each with a random vertical scale of .72 to 1 and a random rotation of 0 to 7.
- Petals are bezier leaves from the centre to the tip, filled with a linear gradient whose three stops are the petal colour darkened by -0.55, by -0.1 and brightened by 0 to 0.25; each petal carries 3 veins (alpha .35, line width 1).
- Kinds with more than 8 petals get two rings, petal length randomised 46 to 56 and the outer ring multiplied by 0.82; petal width is .16 of the length (more than 8 petals), .82 (exactly 5) or .5.
- The centre is a disc of radius 17 (more than 10 petals) or 11 with a radial gradient, ringed by 45 scattered grains of radius .8 to 2.

[THE MEADOW]
- Base colour #1c3320, then W×H/110 leaves drawn with quadratic bezier curves, then W×H/30 round-capped grass blades (hue 85 to 135), then W×H/2500 dust motes.
- Finish with 9 pools of light and shade: radial gradients of radius 80 to 220, odd pools lighter and even pools darker.
- Every flower stands on a clump of leaves (5 clumps of 9 leaves, leaf length 30 to 52) and the leaves cast a shadow.

[FLYING TO THE NEXT DIGIT]
- Target points are released from the bottom up: a flower starts at now + (lowest point y - target point y) / (lowest point y - highest point y) × 450, plus a random 0 to 150.
- One flight lasts 850 milliseconds, the position interpolates with a smoothstep, and a second-order sideways term bends the path; the bend is a random plus or minus .22.
- Past the halfway mark the flower switches to its new kind and, with 60% probability, shakes loose a few old petals; at most 200 petals live at once, each a 6×3 ellipse whose velocity is multiplied by .95 per frame, which falls .05 per frame and loses 0.012 of life per frame.
- Old petals leave from their old position and fall along a parabola.

[BREATHING WHILE STILL]
- Each flower converges on its target with a spring: vx = (vx + (tx - x) × 0.025) × .82, and the same for vy; the radius converges by (target radius - current radius) × .1; the facing angle gains (vx + vy) × 0.012 every frame.
- A little sine sway is layered on top when drawing.

[INTERACTION]
- A tap on the scene (movement under 10 pixels) advances to the next digit; in clock mode a tap does nothing.
- Swiping a finger shoves flowers away: flowers within 75 pixels are pushed with a force of (75 - distance) × .08.
- Auto mode advances every 2200 milliseconds.
- Clock mode re-lays out every minute.
- Keyboard: pressing a digit key jumps straight to that digit and switches to manual mode.

[STATE AND STORAGE]
- Three modes: auto (the default rotation), manual, clock.
- A row of three buttons at the bottom: auto / next / clock, with the active mode highlighted.
- Nothing is written to localStorage; a reload returns to auto mode with digit 0.

[SELF-CHECK BEFORE DELIVERY]
1. Double-click it and you get a meadow with one digit spelled out in flowers.
2. A tap advances to the next digit, and the flowers fly there instead of teleporting.
3. The flowers are gradient blooms drawn at runtime, and no two are identical.
4. Swiping a finger shoves the flowers aside and drops petals.
5. The clock button switches to a two-column clock face that re-lays out every minute.
6. Auto mode advances every 2200 milliseconds and manual mode does not advance on its own.
7. Pressing a digit key jumps to that digit.
8. On a phone the page never scrolls under your finger.
9. The browser console shows no errors.
10. The file contains no external URL of any kind.
```

## 复刻件会跟原作有哪些差别

复刻件只做当前版本 2.0（仓库根目录的 index.html 是旧的 1.0：单张花瓣贴图、瞬移换数字、细草线段）；2.0 的渐变花瓣变体、叶片层与飞行换花按提示词规格实现。宫水.com 的嵌入协议（宿主按钮命令）属于站点集成层，不在复刻范围内。

## 验收清单

照提示词末尾那份自查清单过一遍。复刻件与原作**不会逐像素相同**——渲染器、字体、
浏览器的实现，以及 AI 对「同样手感」的理解，都会有差别；但几何、音高、时间常量
这些硬指标应该对得上。

## 这份提示词是怎么维护的

- 唯一真源：`prompt.zh.txt` 与 `prompt.en.txt`（纯文本，可直接复制）。
- 规格清单：`spec.json`，列出提示词里写死的每一个常量，自动检查会拿它跟源码对账。
- 生成物：`prompt.js`（机器可读）、本文件、宫水.com 详情面板「复制提示词」按钮用的
  `prompts/flower-numbers.json`。
- 改完提示词后运行 `python3 scripts/build_prompt.py` 重新生成，再跑 `python3 scripts/check_prompts.py` 对账。

## 出处

原作：花朵数字 · Flower Numbers，宫水.com 出品，MIT 许可。
这份提示词由原作源码反推写成，规格数字与源码一一对应。
