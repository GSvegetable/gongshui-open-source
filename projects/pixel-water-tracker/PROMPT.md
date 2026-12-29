# AI 提示词 · 像素喝水追踪器 · Pixel Water Tracker

复制下面这段提示词，发给任何一个会写代码的 AI，它就会给你一件**规格与原作对齐**的作品：
同一个网格、同样的音高、同样的时间常量、同样的手感。

- 在线体验：<https://gsvegetable.github.io/gongshui-open-source/pixel-water-tracker/>
- 源码：<https://github.com/GSvegetable/gongshui-open-source/tree/main/projects/pixel-water-tracker>
- 许可：MIT（提示词随作品同许可发布）

## 怎么用

1. 复制整段提示词（一个代码块就是一整段，别拆开）。
2. 粘给你的 AI。如果它还没动手，就直接说「按这段提示词做，输出完整文件」。
3. 拿到产物自己打开跑一遍，对照提示词末尾的自查清单验收。

提示词里的数字不是估的，是从原作源码里逐条抠出来的：几何尺寸、配色色号、
音高与泛音权重、时间常量、交互键位，全部写死。只输出一个完整的 index.html（HTML + 内联 CSS + 内联 JS 全部塞进这一个文件）

## 中文提示词

```text
请写一个单文件 HTML 网页，做一张卡片式的像素风喝水追踪器。卡片是一只装水的缸：米纸底上盖一张黄卡片，卡片里是 120 × 137 的低分辨率水缸画布，水面每喝掉一杯 250 ml 就上涨一格，水浪一格一格地走；卡片中央是一行巨大的饮水量数字，水线穿过数字时数字下半截变成卡片本身的黄；右侧一列刻度显示淹到了第几杯；喝满 2 L 达标之后，缸里会多出一条会跃出水面的红鱼。

只输出一个完整的 index.html（HTML + 内联 CSS + 内联 JS 全塞进这一个文件）。不要解释，直接给代码。

【硬约束，违反任意一条即算不合格】
1. 单文件零依赖：不引入 JS/CSS 库，不用 CDN，不用构建工具。
2. 零素材：不加载任何外部图片、字体、音频、视频文件；画面全部程序绘制（Canvas 逐像素写入）。字体用系统无衬线栈 system-ui, -apple-system, Segoe UI, sans-serif（原作把 Poppins 的四个字重以 base64 内联在文件里，复刻件改用系统字体，视觉会略有差别，但不得引用任何外部字体地址）。
3. 像素风：水面、抖动、浪花、鱼全部落在逻辑像素网格上，画布按整数倍放大（CSS 用 image-rendering: pixelated 与 crisp-edges），不能出现半像素毛边。
4. 移动端可用：卡片尺寸按视口高度换算，上下留出安全区；所有可点的东西都是真正的 button 元素并带 aria-label；键盘空格与回车也能加一杯。
5. 尊重 prefers-reduced-motion: reduce —— 命中时按钮与撤销按钮不做过渡。
6. 不联网；只用 localStorage 保存当天饮水量（键名 pixel-water-tracker/v1），跨天自动清零。
7. 文案三语：由查询参数 ?lang= 决定，默认 en；以 zh 开头用简体中文，以 ja 开头用日文，其余用英文。

【几何与状态常量】
逻辑网格 GW = 120 × GH = 137；卡片宽高比 0.876，与网格比例一致。
GOAL = 2 L，STEP = 0.25 L（一杯 250 ml），FILL = 0.64（2 L 的刻度占卡片高度的比例）。
BUTTON_BOTTOM = 31（水柱落下的起始行），STREAM_X = 85（水柱所在列），STREAM_W = 5（水柱宽度）。
像素色：cream 0xfdfcf1、blue 0x195bcb、navy 0x0c1e50、cyan 0x6ecedc、orange 0xff6136、dark red 0xd5381a。
卡片与 HUD 用 CSS 变量：cream #f1ecd9、yellow #f3d63d、amber #e4be1d、navy #0c1e50、olive #5f5b2a；卡片本身是 yellow 底，画布叠在卡片上。
状态量：level（真实升数）、shown（动画中的显示值）、from / to / animStart / animDur / animDir（补间）、glasses（杯数）、splashes（水花粒子数组）、stream（水柱）、fish（红鱼）。
存档：键 pixel-water-tracker/v1，值是 {"date":"YYYY-MM-DD","level":升数}；读取时如果日期不是今天就当作新的一天，存储不可用时静默忽略。

【水面与水的着色】
水位换算成网格行：baseTop = round(GH × (1 - shown / GOAL × FILL))；卡片像素坐标下的水面 = 卡片高 × (1 - shown / GOAL × FILL)。
浪形：p = x / GW，波高 = round(sin(p × 3.05 + t × 0.52) × 2.7 + sin(p × 5.7 - t × 0.34) × 1.5 + sin(p × 1.55 + t × 0.19) × 2.1 + (noise(p × 2.6 + t × 0.15, 4.7) - 0.5) × 2.6)，并把水面行钳制在 1 到 GH - 1 之间；水面正上方那一行填 cream。
噪声：整数 hash 加双线性平滑与 smoothstep 的值噪声；fbm = 0.54 × noise + 0.29 × noise(2.07 倍频) + 0.17 × noise(4.13 倍频)；水体深浅场 field = fbm(x × 0.055, y × 0.055)，fieldLow = fbm(x × 0.028 + 40.5, y × 0.028 + 17.25)。
有序抖动用 4×4 Bayer 矩阵 [[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]]，抖动值取矩阵项加 0.5 再除以 16。深浅两档阈值：cyanAmt = clamp01((0.17 - depth) × 3.2 + (n - 0.5) × 1.7)，navyAmt = clamp01((depth - 0.44) × 2.35 + (nLow - 0.5) × 1.45)；抖动值小于阈值就把该像素换成 cyan 或 navy，于是浅水偏青、深水偏深蓝，最底下收成整片深蓝。
浪尖飞沫：水面以上第 2、3 行，随机场值大于 0.994 - k × 0.002 就点一个 navy 像素。

【红鱼】
一条 20 × 12 格的像素鱼，用三个字符表示：O 是身体（orange）、R 是背鳍（dark red）、W 是腹鳍与白边（cream），绘制时按游动方向左右翻转。
达标后生成一条鱼：初始 x = 14、y = GH - 18、vx = 0.42、朝右、状态 swim。巡游时贴着水面下方 7 + sin(bob) × 2.4，bob 每秒加 3.2；游到 x > GW - 26 或 x < 12 就掉头跃出水面（vy = -3.6），并在跃出点溅起 10 个水花；跃起期间重力 0.16，掉回水面再溅 12 个水花。

【水花粒子】
初速 vx = (随机 - 0.5) × 1.1，vy = -(0.4 + 随机 × 1.5)，寿命 0.3 + 随机 × 0.35 秒；每帧 vy 加 0.042、寿命减 0.022，寿命到头或飞出画面就删除；颜色一半 cream 一半 cyan。

【水柱】
点「+ 250 ml」时从 BUTTON_BOTTOM 往下画一道水柱：长度每帧增加 dt × 320，最多到水面高度；左右摆动 wob = sin(t × 9) × 0.8 加 sin((y + t × 40) × 0.35) × 0.9；宽 STREAM_W = 5 列，最左一列 cream、最右一列 blue、中间 cyan，第 3 列在随机值大于 0.82 时变 cream；落到水面时溅起 14 个水花；1.6 秒后水柱消失。

【HUD 与动画】
- 标题（Today / 今天 / 今日），副标题写还差几杯（1 glass to go、还差 1 杯、あと 1 杯），达标后写 Goal reached / 今日达标 / 目標達成。
- 大数字显示 shown 的两位小数，单位 L；数字字重 900，字号是卡片宽的 0.262 倍，单位 0.118 倍，标题 0.060 倍，副标题 0.032 倍。
- 水线穿过数字时，用一条上下分色的渐变裁切数字：上半段 navy、下半段卡片本身的黄，分界线取水线在数字盒里的位置。
- 右侧刻度：从 8 到 1 每 0.25 L 一格共 8 格；整格（偶数档）带数字标签，2 L 那档写「2 L」；刻度在水线之上是 olive，在水下是白色，正被水线切到时是 navy。
- 加一杯：level 加 0.25 并夹在 0 到 GOAL 之间，动画时长 620 毫秒；撤销一杯：level 减 0.25，动画时长 460 毫秒；缓动用 1 - (1 - p) 的 3 次方。
- 数字跳动时整个读数左右歪一下：角度 = sin(p × π × 3) × (1 - p) × 3.2 再乘以方向（加杯为正，撤销为负）。
- 旧数字以 0.75 的不透明度往上（加杯）或往下（撤销）淡出，30 毫秒内再淡到 0 并移开 34%。
- 读数块贴着水面浮：底边偏移 = 卡片高 - (卡片高 × (1 - shown / GOAL × FILL)) + 卡片宽 × 0.0975，再减去数字基线。

【界面】
卡片宽度取视口宽与 (视口高 - 24px) × 0.876 中较小的那个，宽高比 0.876，圆角是卡片宽的 0.062 倍，底色 #f3d63d，带一层淡阴影。撤销按钮是圆形，底色 #e4be1d，直径是卡片宽的 0.12 倍，内含一个描边逆时针箭头（SVG，stroke-width 2.5，无填充），没有可撤销的杯子时置灰。加杯按钮是深蓝胶囊 #0c1e50，白字，写「+ 250 ml」，字号是卡片宽的 0.055 倍，达标后禁用。标题与副标题在左上（左边距 7.2%，上边距 4.9%），撤销按钮在顶部中间（左边距 41%，上边距 12.4%），加杯按钮在右上（右边距 6.3%，上边距 12.1%），刻度条在右边距 4.3% 处占 26% 宽。

【键盘】
在 body 上按空格或回车，等同于点「+ 250 ml」。

【对外公开的状态】
在 window 上挂一个 pixelWaterTracker 对象：level（只读 getter，当前升数）、add()（等同点加杯）、undo()（等同撤销）。

【交付前自查，逐条确认】
1. 打开就能用：点「+ 250 ml」水位上涨一格，数字同步跳动。
2. 水面是像素格状的波浪，不是平滑曲线；放大后没有半像素毛边。
3. 浅水偏青、深水偏深蓝，底部收成整片深蓝。
4. 水线穿过大数字时，数字下半截变成卡片的黄，分界线跟着水面走。
5. 右侧刻度在水上是橄榄绿、水下是白色、被水线切到时变深蓝。
6. 撤销按钮能退回上一杯，没有可撤销时是禁用状态。
7. 喝满 2 L 之后缸里出现红鱼，它会游、会跃出水面、落水处有水花。
8. 刷新页面后当天饮水量还在；把日期改到昨天再刷新，计数归零。
9. 手机上按钮点得准、不误触滚动；键盘空格与回车也能加一杯。
10. 浏览器控制台没有任何报错。
```

## English prompt

```text
Build a single-file HTML page: a card-style pixel water tracker. The card is a water tank: a yellow card sits on a cream page, and inside it is a 120 × 137 low-resolution canvas of the tank. The surface rises one notch for every 250 ml glass you drink, and the waves move one notch at a time. A huge number in the middle of the card shows how much you have drunk; where the waterline crosses the digits, the lower half of the digits turns the card's own yellow. A column of marks on the right shows how many glasses deep the water is. Once you reach 2 L the tank gains a red fish that leaps out of the water.

Output exactly one complete index.html (HTML plus inlined CSS plus inlined JS in that one file). No explanation, just the code.

[HARD CONSTRAINTS — breaking any of these fails the job]
1. One file, zero dependencies: no JS or CSS library, no CDN, no build tool.
2. Zero assets: load no external image, font, audio or video file; draw everything yourself, pixel by pixel into the Canvas. Font: the system sans stack system-ui, -apple-system, Segoe UI, sans-serif (the original inlines four weights of Poppins as base64 inside the file; this rebuild uses a system font, so the look differs a little, but it must not reference any external font address).
3. Pixel discipline: water surface, dithering, splashes and the fish all land on the logical pixel grid; the canvas is scaled by an integer factor (CSS image-rendering: pixelated and crisp-edges); no half-pixel fringes.
4. Works on mobile: the card size is derived from the viewport height, with safe areas above and below; every tappable thing is a real button element with an aria-label; Space and Enter also add a glass.
5. Respect prefers-reduced-motion: reduce — when it matches, the add and undo buttons drop their transitions.
6. No network; only localStorage, key pixel-water-tracker/v1, to keep today's litres, cleared automatically across midnight.
7. Text in three languages: driven by the query parameter ?lang=, English by default; a value starting with zh uses Simplified Chinese, one starting with ja uses Japanese, anything else English.

[GEOMETRY AND STATE CONSTANTS]
Logical grid GW = 120 by GH = 137; the card aspect ratio is 0.876, the same as the grid.
GOAL = 2 L, STEP = 0.25 L (one glass is 250 ml), FILL = 0.64 (the 2 L mark covers that fraction of the card height).
BUTTON_BOTTOM = 31 (the row the pouring stream starts from), STREAM_X = 85 (the column the stream falls in), STREAM_W = 5 (how wide the stream is).
Pixel colours: cream 0xfdfcf1, blue 0x195bcb, navy 0x0c1e50, cyan 0x6ecedc, orange 0xff6136, dark red 0xd5381a.
Card and HUD use CSS variables: cream #f1ecd9, yellow #f3d63d, amber #e4be1d, navy #0c1e50, olive #5f5b2a; the card itself is yellow, with the canvas laid on top of it.
State: level (the true litres), shown (the value being animated), from / to / animStart / animDur / animDir (the tween), glasses (glass count), splashes (the splash particle array), stream (the pouring stream), fish (the red fish).
Save: key pixel-water-tracker/v1, value {"date":"YYYY-MM-DD","level":litres}; on read, a date that is not today counts as a new day; ignore storage failures silently.

[WATER SURFACE AND WATER COLOUR]
Water level as a grid row: baseTop = round(GH × (1 - shown / GOAL × FILL)); in card pixel coordinates the surface sits at cardHeight × (1 - shown / GOAL × FILL).
Wave shape: p = x / GW, wave height = round(sin(p × 3.05 + t × 0.52) × 2.7 + sin(p × 5.7 - t × 0.34) × 1.5 + sin(p × 1.55 + t × 0.19) × 2.1 + (noise(p × 2.6 + t × 0.15, 4.7) - 0.5) × 2.6), with the surface row clamped between 1 and GH - 1; the row directly above the surface is filled cream.
Noise: integer hash with bilinear smoothing and smoothstep — value noise; fbm = 0.54 × noise + 0.29 × noise(2.07 octave) + 0.17 × noise(4.13 octave); the depth fields are field = fbm(x × 0.055, y × 0.055) and fieldLow = fbm(x × 0.028 + 40.5, y × 0.028 + 17.25).
Ordered dithering uses the 4×4 Bayer matrix [[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]]; the dither value is the matrix entry plus 0.5 divided by 16. Two thresholds: cyanAmt = clamp01((0.17 - depth) × 3.2 + (n - 0.5) × 1.7), navyAmt = clamp01((depth - 0.44) × 2.35 + (nLow - 0.5) × 1.45); wherever the dither value is below the threshold the pixel becomes cyan or navy, so shallow water leans cyan, deep water leans deep blue, and the very bottom closes into solid deep blue.
Crest spray: in the 2nd and 3rd rows above the surface, wherever the random field exceeds 0.994 - k × 0.002, dot in one navy pixel.

[THE RED FISH]
One 20 × 12 pixel fish described by three characters: O is the body (orange), R the dorsal fin (dark red), W the belly fins and the white edge (cream); it is flipped left and right by swimming direction.
Once the goal is reached, spawn one fish: start x = 14, y = GH - 18, vx = 0.42, facing right, state swim. While cruising it hugs 7 + sin(bob) × 2.4 below the surface, bob increasing by 3.2 per second; when x > GW - 26 or x < 12 it turns around and leaps out (vy = -3.6), throwing 10 splashes at the take-off point; gravity during the leap is 0.16, and it throws 12 more splashes when it drops back in.

[SPLASH PARTICLES]
Initial velocity vx = (random - 0.5) × 1.1, vy = -(0.4 + random × 1.5), life 0.3 + random × 0.35 seconds; each frame vy increases by 0.042 and life drops by 0.022; delete a particle when its life runs out or it leaves the card; half of them are cream, half cyan.

[THE POURING STREAM]
Tapping "+ 250 ml" draws a stream down from BUTTON_BOTTOM: its length grows by dt × 320 per frame, up to the water height; the sideways wobble is wob = sin(t × 9) × 0.8 plus sin((y + t × 40) × 0.35) × 0.9; STREAM_W = 5 columns wide, the leftmost column cream, the rightmost blue, the middle cyan, and the 3rd column turns cream when the random value exceeds 0.82; reaching the surface throws 14 splashes; the stream disappears after 1.6 seconds.

[HUD AND ANIMATION]
- Title (Today / 今天 / 今日) and a subtitle saying how many glasses are still to go (1 glass to go / 还差 1 杯 / あと 1 杯), turning into Goal reached / 今日达标 / 目標達成 at the goal.
- The big number shows shown to two decimals with the unit L; digit weight 900, digit size 0.262 × card width, unit 0.118 ×, title 0.060 ×, subtitle 0.032 ×.
- Where the waterline crosses the digits, clip them with a split gradient: upper half navy, lower half the card's own yellow, the split taken at the waterline's position inside the digit box.
- Right-hand marks: 8 marks from 8 down to 1, one per 0.25 L; whole marks (even steps) carry a number label and the 2 L mark reads "2 L"; a mark above the waterline is olive, below it white, and navy where the waterline cuts through it.
- Add a glass: level rises by 0.25 and is clamped to 0..GOAL, animation 620 milliseconds; undo a glass: level drops by 0.25, animation 460 milliseconds; easing is 1 - (1 - p) cubed.
- While the number jumps, the whole readout tilts: angle = sin(p × π × 3) × (1 - p) × 3.2, multiplied by the direction (positive when adding, negative when undoing).
- The old number fades out upward (add) or downward (undo) at 0.75 opacity, then within 30 milliseconds fades to 0 and moves 34% further.
- The readout block floats on the water: bottom offset = cardHeight - (cardHeight × (1 - shown / GOAL × FILL)) + cardWidth × 0.0975, minus the digit baseline.

[INTERFACE]
Card width is the smaller of the viewport width and (viewport height - 24px) × 0.876; aspect ratio 0.876; corner radius 0.062 × card width; fill #f3d63d with a soft shadow. The undo button is round, fill #e4be1d, diameter 0.12 × card width, with a stroked counter-clockwise arrow inside (SVG, stroke-width 2.5, no fill), disabled when there is no glass to undo. The add button is a navy pill #0c1e50 with white text reading "+ 250 ml", font size 0.055 × card width, disabled once the goal is reached. Title and subtitle sit top left (left 7.2%, top 4.9%), the undo button top centre (left 41%, top 12.4%), the add button top right (right 6.3%, top 12.1%), and the marks bar at right 4.3% spanning 26% of the width.

[KEYBOARD]
Pressing Space or Enter on the body is the same as tapping "+ 250 ml".

[PUBLIC STATE]
Expose a pixelWaterTracker object on window: level (a read-only getter for the current litres), add() (same as tapping add), undo() (same as tapping undo).

[SELF-CHECK BEFORE DELIVERY]
1. Open it and it works: tapping "+ 250 ml" raises the water one notch and the number jumps in step.
2. The surface is a pixel-stepped wave, not a smooth curve; no half-pixel fringes when zoomed.
3. Shallow water leans cyan, deep water leans deep blue, the bottom closes into solid deep blue.
4. Where the waterline crosses the big number, its lower half turns the card's yellow and the split follows the surface.
5. The right-hand marks are olive above the water, white below it, and navy where the waterline cuts them.
6. The undo button steps back one glass and is disabled when there is nothing to undo.
7. Once 2 L is reached a red fish appears in the tank: it swims, leaps out of the water, and splashes where it lands.
8. After a reload today's litres are still there; change the stored date to yesterday, reload, and the count is back to zero.
9. On a phone the buttons are easy to hit and do not trigger stray scrolling; Space and Enter on a keyboard add a glass too.
10. The browser console shows no errors.
```

## 复刻件会跟原作有哪些差别

英文版与中文版同规格，数值一一对应；不含宫水.com 的嵌入协议（pause-shim / embed.js）与站点集成；原作把 Poppins 四个字重以 base64 内联在文件里，复刻件改用系统无衬线栈（中文提示词已写明）；README 里写的 120 × 120 画布是旧数据，源码与提示词都以 120 × 137 为准。

## 验收清单

照提示词末尾那份自查清单过一遍。复刻件与原作**不会逐像素相同**——渲染器、字体、
浏览器的实现，以及 AI 对「同样手感」的理解，都会有差别；但几何、音高、时间常量
这些硬指标应该对得上。

## 这份提示词是怎么维护的

- 唯一真源：`prompt.zh.txt` 与 `prompt.en.txt`（纯文本，可直接复制）。
- 规格清单：`spec.json`，列出提示词里写死的每一个常量，自动检查会拿它跟源码对账。
- 生成物：`prompt.js`（机器可读）、本文件、宫水.com 详情面板「复制提示词」按钮用的
  `prompts/pixel-water-tracker.json`。
- 改完提示词后运行 `python3 scripts/build_prompt.py` 重新生成，再跑 `python3 scripts/check_prompts.py` 对账。

## 出处

原作：像素喝水追踪器 · Pixel Water Tracker，宫水.com 出品，MIT 许可。
这份提示词由原作源码反推写成，规格数字与源码一一对应。
