# AI 提示词 · 像素八音盒 · Pixel Music Box

复制下面这段提示词，发给任何一个会写代码的 AI（Claude、ChatGPT、Cursor、DeepSeek 都行），
它就会给你一台**功能与手感一致的**纸带八音盒：一个单文件 HTML 网页，零素材、零依赖，
双击就能玩。

- 在线体验：<https://gsvegetable.github.io/gongshui-open-source/pixel-music-box/>
- 源码：<https://github.com/GSvegetable/gongshui-open-source/tree/main/projects/pixel-music-box>
- 许可：MIT（提示词随作品同许可发布）

## 怎么用

1. 复制整段提示词（一个代码块就是一整段，别拆开）。
2. 粘给你的 AI，说「按这段提示词做」——如果它还没动手，直接让它输出代码。
3. 拿到 index.html，**双击打开**就能玩，不需要服务器、不需要联网。

提示词里写死了这台机器的全部规格：网格 16 列 × 8 行、每格 6 逻辑像素、
音阶是 C 大调五声的 8 个频率、每根音齿的 5 个分音与衰减常数、走带的三档 BPM、
拨齿动画的三段时序。数字不是估的，是从原作源码里抄出来的，所以复刻件会长得
很像、听起来也像。

## 中文提示词

```text
请写一个单文件 HTML 网页，做一台像素风格的纸带八音盒（paper-tape music box）。整幅画面是一块低分辨率 Canvas 按整数倍放大的像素画：一条纸带从右边匀速走过，走过左侧音梳下方时，纸带上的孔把对应的音齿拨响。你可以直接在纸带上打孔——孔就是你写的乐谱。

只输出一个完整的 index.html（HTML + 内联 CSS + 内联 JS 全部塞进这一个文件）。不要解释，直接给代码。

【硬约束，违反任意一条即算不合格】
1. 单文件零依赖：不引入任何 JS/CSS 库，不用 CDN，不用构建工具。
2. 零素材：不加载任何图片、字体、音频、视频文件。图形全部由 Canvas 画出，声音全部由 Web Audio 实时合成。
3. 字体只用系统等宽：font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace。
4. 像素风：所有绘制坐标取整（用 Math.round），画面按整数倍放大，放大倍数 S 必须是整数，不允许出现半像素毛边。
5. 移动端可用：画布用 pointer 事件，CSS 设 touch-action: none；窗口尺寸变化时重新布局。
6. 尊重 prefers-reduced-motion: reduce —— 命中时不要自动播放，也不产生金屑粒子。
7. 不联网、不读取任何外部数据；只用 localStorage 保存图案。

【画布与坐标（逻辑像素）】
设计尺寸：宽 115、高 58 逻辑像素。
- 放大倍数 S = max(1, floor(min(cssWidth / 115, cssHeight / 58)))，必须为整数；画面在画布里居中。
- 画布位图尺寸 = CSS 尺寸 × devicePixelRatio（dpr 上限 3）；绘制时统一 scale = S × dpr。
- 纵向偏移 dy = floor((逻辑高度 - 58) × 0.4)：底板比上方留白重，整体略上移。
- 网格：COLS = 16 列（4 拍 × 4 个十六分音符），ROWS = 8 行（8 根音齿），CELL = 6 逻辑像素每格。
- GX = 10（当前列左缘），GY = 5（第一行顶缘），可见列数 VISIBLE = 17（当前列 + 右侧一整圈）。

【画面结构（自上而下）】
配色只用这几个：paper #f5ecd9 背景 / body #e9dcc0 机身底板 / strip #fffaf0 纸带 / ink #211d15 墨色 / line #e6dabd 普通格线 / beat #cbbd9c 每 4 步的拍线 / gold #f4bd3c 当前列与金屑 / steel #3a3630 音齿 / steel-hi #6a645a 音齿高光。

1. 音梳底座：左侧一条宽 6 逻辑像素的竖直钢块，顶端在纸带上方 5px，高 = 8×6 + 10；左缘留 1px 高光 #6a645a；上下各嵌一个 2×2 的金色铆钉。
2. 音齿：8 根，从底座右缘伸出到 x = 14，厚 2px；常态钢色 #3a3630，顶边 1px 高光 #6a645a。
3. 纸带：横贯整幅，高 = 8×6 + 4 = 52px；上、下边缘各一条 1px 墨线；带 16 列的列线（每 4 列一条用 beat 色，其余用 line 色），每条列线在纸带上下缘各配一对 2×1 的走纸孔（小墨点）；另有 7 条行线横贯全宽。
4. 孔：每个孔是 4×4 的墨色方块，左上角偏移 (1,1)，右下角再点 1×2 的深灰高光 #5a5145。
5. 当前列：音梳正下方那一列，纸带上缘与下缘各描 1px 金线，右缘描 1px 金线。
6. 键盘光标：1px 墨色四边框，中心 2×2 实心块——有孔时填金色，没孔时填纸色。
7. 机身底板：纸带下方铺 body 色 #e9dcc0，顶边一条 1px 墨线，板上每 8px 点一个 2×1 的浅色小点当纹理。

【声音：全部实时合成】
音阶：C 大调五声音阶，自上而下由高到低，8 个频率（Hz）：
1318.51, 1174.66, 1046.50, 880.00, 783.99, 659.25, 587.33, 523.25

音色：每根音齿在 AudioContext 里预渲染一段 1.7 秒的离线音频缓冲（用公式直接算样本，不要采样任何现成音频）。每齿由 5 个分音叠加，每个分音是「频率倍数, 幅度, 衰减时间常数 τ（秒）」：
[1, 1.0, 0.85], [2, 0.16, 0.45], [3.01, 0.05, 0.28], [6.27, 0.11, 0.06], [17.5, 0.03, 0.02]
单个样本值 = Σ 幅度 × exp(-t / τ) × sin(2π × 基准频率 × 倍数 × t)；若某个分音频率超过采样率 × 0.45 就跳过它。
开头 4 毫秒叠一层白噪声「咔哒」（幅度 0.22，线性衰减到 0）；结尾 30 毫秒整体淡出。

混音链：master 增益 0.42 → DynamicsCompressor（threshold -16dB、knee 12、ratio 6、attack 0.003s、release 0.2s）→ 扬声器。
每一声播放时：音量在 0.8~1.0 之间随机；播放速率 1 ± 0.002 随机；声像 pan = -0.28 + row / 7 × 0.56（高音声像偏左、低声偏右）；浏览器不支持 StereoPanner 时直连 master。

自动播放策略：第一次点击或按键时才创建 AudioContext 并 resume。页面刚打开时可以走带，但在声音解锁之前不要发声。

【走带与节奏】
- 速度三档：BPM 72 / 96 / 132。每步时长 = 60000 / bpm / 4 毫秒（一个十六分音符）。
- 换步时纸带从右往左滑一整格（CELL = 6px），滑动时长 tween = min(90ms, 步长 × 0.45)。
- 音齿的拨响时刻比换步晚 tween 毫秒（视觉上像是齿落进孔里才响）。
- 暂停只冻结走带：当前步、光标位置、拨齿时刻全部保留，继续播放时从暂停的那一步接着走。
- 页面被挂起又回来（距上次走带超过 4 步）不要补播，直接从当前步重新计时。

【拨齿动画】
某根音齿被拨响之后：
- 0~150ms：齿变金色 #f4bd3c，并向外多伸出 1px。
- 150~420ms：齿变亮钢色 #6a645a，并每 32ms 上下抖动 1px（余振）。
- 之后恢复钢色 #3a3630。
同时从齿尖（x = 14，该行格心）迸出 3 颗 1×1 的金色金屑：初速 vx = 6~20、vy = -(10~26) 逻辑像素/秒，受 60 px/s² 的重力，寿命 380~560ms。prefers-reduced-motion 时不产生金屑。

【交互】
指针：
- pointerdown 落在纸带格子上时，这一格取反（有孔变无孔，无孔变有孔）；按下期间走带暂停，格子不会从手指底下溜走。
- 按住拖动（pointermove）时，经过的格子按第一次按下的取反结果连续处理。
- pointerup / pointercancel 结束编辑，恢复走带。

键盘：
- 方向键：移动光标并显示光标；键盘编辑期间走带暂停。
- Enter：在光标处打孔 / 补孔，并立即拨响那根音齿。
- 空格：播放 / 暂停。
- R：随机图案。C：清空。S：切换速度档。

底部 HUD 一行，从左到右：「▶ 播放 / ❚❚ 暂停」按钮、「随机」、「清空」、「速度 · 慢/中/快」，最右边一行灰色小字提示（未解锁：「点纸带打孔 · 点一下开始发声」；已解锁：「点纸带打孔 · 拖动连续打孔 · 空格暂停」）。按钮样式：3px 纯黑描边、3px 圆角、硬投影 3px 4px 0 #000、金色底 #f4bd3c、字重 900 的 12px 等宽字；hover 变 #ffd36a；按下时投影缩成 1px 1px。窄屏（≤560px）时右侧提示隐藏。

【图案与存储】
- 图案是 8 行 × 16 列的布尔矩阵。
- localStorage 键名：pixel-music-box:pattern:v1，只存这个矩阵；读取失败要静默忽略。
- 初始图案（每行 16 个字符，x 表示有孔，从上到下依次是 E6 D6 C6 A5 G5 E5 D5 C5）：
................
...........x....
..............x.
....x...x.x.....
..x...x.....x...
....x...x.......
x...............
.......x...x....
- 随机图案：随机选起始行，列与列之间行号随机漂移 -2~+2（钳制在 0~7）；每列有 70% 概率在当前行打孔，另有 28% 概率在下方第 2 行再打一个；最后保证第 0 行至少有 1 个孔。

【对外只读状态（给自动化检查用）】
在 window 上挂一个 PixelMusicBox 对象，提供：version（版本号字符串）、pattern（返回矩阵副本）、holes（孔的数量）、playing（是否在走带）、step（当前步 0~15）、speed（当前 BPM）、audioState（locked / running / suspended）、scale（整数放大倍数 S）。全部只读。

【交付前自查，逐条确认】
1. 双击打开就能玩：页面一打开就在走带，点一下纸带开始发声。
2. 画面里没有任何半像素毛边，放大倍数始终是整数。
3. 16 列 × 8 行；每 4 列一条拍线；孔是 4×4 的墨色方块。
4. 空格能暂停与继续，暂停后从原来那一步接着走。
5. R / C / S 三个快捷键与对应按钮行为一致。
6. 刷新页面后图案还在。
7. 听感：8 根音齿音高明显不同、整体是五声音阶；连续快打不刺耳、不爆音。
8. 手机上：手指拖动能连续打孔，页面不会跟着滚动。
9. 浏览器控制台没有任何报错。
10. 全文搜不到任何 http(s) 外链。
```

## English prompt

```text
Build a single-file HTML page: a pixel-art paper-tape music box. The whole scene is a low-resolution Canvas scaled up by an integer factor: a paper strip travels steadily from the right, and as it passes under the comb on the left, the holes punched in the strip pluck the matching tine. You can punch holes in the strip yourself — the holes are your score.

Output exactly one complete index.html (HTML plus inlined CSS plus inlined JS in that one file). No explanation, just the code.

[HARD CONSTRAINTS — breaking any of these fails the job]
1. One file, zero dependencies: no JS or CSS libraries, no CDN, no build step.
2. Zero assets: load no image, font, audio or video file. Draw everything on the Canvas, synthesise every sound in real time with Web Audio.
3. System monospace only: font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace.
4. Pixel discipline: round every draw coordinate (Math.round), scale by an integer factor S, never leave half-pixel fringes.
5. Works on mobile: pointer events on the canvas, CSS touch-action: none, re-layout on resize.
6. Respect prefers-reduced-motion: reduce — do not autoplay and do not emit sparks when it matches.
7. No network, no external data. Only localStorage, to keep the pattern.

[CANVAS AND COORDINATES (logical pixels)]
Design size: 115 wide by 58 tall logical pixels.
- Scale S = max(1, floor(min(cssWidth / 115, cssHeight / 58))), an integer. Centre the scene in the canvas.
- Canvas bitmap size = CSS size × devicePixelRatio (dpr capped at 3); draw with scale = S × dpr.
- Vertical offset dy = floor((logical height - 58) × 0.4): the base plate is heavier than the headroom, so the scene sits slightly high.
- Grid: COLS = 16 columns (4 beats × 4 sixteenth notes), ROWS = 8 rows (8 tines), CELL = 6 logical pixels per cell.
- GX = 10 (left edge of the current column), GY = 5 (top edge of the first row), VISIBLE = 17 columns (the current column plus one full lap to the right).

[SCENE STRUCTURE (top to bottom)]
Use only these colours: paper #f5ecd9 background / body #e9dcc0 base plate / strip #fffaf0 paper strip / ink #211d15 ink / line #e6dabd ordinary grid line / beat #cbbd9c the downbeat line every 4 steps / gold #f4bd3c current column and sparks / steel #3a3630 tine / steel-hi #6a645a tine highlight.

1. Comb base: a vertical steel bar 6 logical pixels wide on the far left, its top 5px above the strip, height = 8×6 + 10. A 1px #6a645a highlight down its left edge; a 2×2 gold rivet at the top and one at the bottom.
2. Tines: 8 of them, reaching from the right edge of the base out to x = 14, 2px thick. Normally steel #3a3630 with a 1px #6a645a highlight along the top.
3. Paper strip: spans the full width, height = 8×6 + 4 = 52px, with a 1px ink line along its top and bottom edges. It carries one column line per step (every 4th column drawn in beat colour, the rest in line colour), and each column line has a pair of 2×1 sprocket dots at the top and bottom edges of the strip. Seven row lines run the full width.
4. Holes: each hole is a 4×4 ink square offset (1,1) inside its cell, with a 1×2 dark grey highlight #5a5145 in its lower-right corner.
5. Current column: the column directly under the comb — 1px gold lines along the top and bottom of the strip there, plus a 1px gold line on its right edge.
6. Keyboard cursor: a 1px ink rectangle frame with a 2×2 solid block in the middle — gold when the cell is punched, paper colour when it is not.
7. Base plate: fill below the strip with body #e9dcc0, a 1px ink line along its top edge, and a 2×1 pale dot every 8px as texture.

[SOUND — EVERYTHING SYNTHESISED LIVE]
Scale: C major pentatonic, high to low, eight frequencies (Hz):
1318.51, 1174.66, 1046.50, 880.00, 783.99, 659.25, 587.33, 523.25

Timbre: pre-render one 1.7 second offline audio buffer per tine inside the AudioContext, computing the samples from a formula — do not sample any existing audio. Each tine stacks 5 partials; a partial is (frequency multiplier, amplitude, decay time constant tau in seconds):
[1, 1.0, 0.85], [2, 0.16, 0.45], [3.01, 0.05, 0.28], [6.27, 0.11, 0.06], [17.5, 0.03, 0.02]
Sample value = sum over partials of amplitude × exp(-t / tau) × sin(2π × baseFrequency × multiplier × t); skip a partial whose frequency exceeds sampleRate × 0.45.
Add 4ms of white-noise "click" at the start (amplitude 0.22, decaying linearly to zero), and fade the last 30ms out.

Mixing chain: master gain 0.42 → DynamicsCompressor (threshold -16dB, knee 12, ratio 6, attack 0.003s, release 0.2s) → destination.
Per note: volume randomised in 0.8 to 1.0; playbackRate 1 ± 0.002; pan = -0.28 + row / 7 × 0.56 (high tines lean left, low tines lean right); if StereoPanner is unavailable, connect straight to master.

Autoplay policy: create and resume the AudioContext only on the first click or key press. The strip may start moving on load, but nothing should sound before audio is unlocked.

[TIMING]
- Three speeds: 72 / 96 / 132 BPM. One step = 60000 / bpm / 4 milliseconds (a sixteenth note).
- On every step the strip slides one whole cell to the left (CELL = 6px) over tween = min(90ms, step duration × 0.45).
- A tine plucks tween milliseconds after the step, so visually the tine falls into the hole before it sounds.
- Pausing freezes the transport only: keep the current step, the cursor and the pluck timing, and resume from that same step.
- If the page was suspended and comes back (more than 4 steps elapsed), do not catch up — restart the timer on the current step.

[TINE ANIMATION]
After a tine is plucked:
- 0–150ms: the tine turns gold #f4bd3c and extends 1px further out.
- 150–420ms: the tine turns light steel #6a645a and jitters 1px up and down every 32ms (the ring-down).
- Afterwards it returns to steel #3a3630.
At the same time, 3 one-pixel gold sparks fly from the tine tip (x = 14, vertical centre of that row): vx = 6 to 20, vy = -(10 to 26) logical pixels per second, gravity 60 px/s², lifetime 380 to 560ms. Emit no sparks when prefers-reduced-motion matches.

[INTERACTION]
Pointer:
- pointerdown on a strip cell toggles that cell (punched becomes empty, empty becomes punched). While the pointer is down the transport pauses, so a cell never slides out from under the finger.
- While dragging (pointermove), every cell you cross gets the same toggle state as the cell you pressed on.
- pointerup / pointercancel ends the edit and resumes the transport.

Keyboard:
- Arrow keys move a visible cursor; the transport pauses while you edit by keyboard.
- Enter punches or unpunches at the cursor and plucks that tine immediately.
- Space plays / pauses.
- R randomises the pattern, C clears it, S cycles the speed.

HUD: one row at the bottom, left to right: a "▶ Play / ❚❚ Pause" button, "Random", "Clear", "Speed · Slow/Mid/Fast", and a grey hint on the far right ("Tap the strip to punch · tap once for sound" before audio is unlocked, "Tap or drag to punch · Space pauses" after). Button style: 3px solid black border, 3px radius, hard shadow 3px 4px 0 #000, gold #f4bd3c fill, 12px monospace at weight 900; hover #ffd36a; on press the shadow shrinks to 1px 1px. Hide the hint below 560px.

[PATTERN AND STORAGE]
- The pattern is an 8 × 16 boolean matrix.
- localStorage key: pixel-music-box:pattern:v1, storing only that matrix. Ignore read failures silently.
- Starting pattern (16 characters per row, x means a hole; rows top to bottom are E6 D6 C6 A5 G5 E5 D5 C5):
................
...........x....
..............x.
....x...x.x.....
..x...x.....x...
....x...x.......
x...............
.......x...x....
- Random pattern: pick a random starting row; the row drifts by -2 to +2 from column to column (clamped to 0..7); each column has a 70% chance of a hole in the current row and a 28% chance of a second hole two rows below; guarantee at least one hole in row 0.

[READ-ONLY PUBLIC STATE (for automated checks)]
Expose a PixelMusicBox object on window with: version (string), pattern (a copy of the matrix), holes (number of holes), playing (boolean), step (current step 0..15), speed (current BPM), audioState (locked / running / suspended), scale (integer scale factor S). All read-only.

[SELF-CHECK BEFORE DELIVERY]
1. Double-click it and it plays: the strip moves on load, one tap on the strip starts the sound.
2. No half-pixel fringes anywhere; the scale factor is always an integer.
3. 16 columns × 8 rows; a downbeat line every 4 columns; holes are 4×4 ink squares.
4. Space pauses and resumes, and resuming continues from the step you paused on.
5. R, C and S do the same things as the three buttons.
6. The pattern survives a page reload.
7. By ear: the eight tines are clearly different pitches and together they sound pentatonic; hammering them fast never gets harsh or clips.
8. On a phone, dragging punches a continuous run of holes and the page does not scroll.
9. The browser console shows no errors.
10. The file contains no http(s) link to anything.
```

## 复刻件会跟原作有哪些差别

| 项目 | 原作 | 复刻件 |
|---|---|---|
| 画面 | 低分辨率 Canvas 整数倍放大 | 一样（提示词写死了 115×58 逻辑像素与放大规则） |
| 声音 | Web Audio 实时合成，无音频文件 | 一样（8 个音高与 5 个分音的权重、衰减常数都写死了） |
| 交互 | 指针打孔、方向键光标、空格播放、R/C/S | 一样 |
| 配色 | 米纸 #f5ecd9 + 墨色 #211d15 + 马里奥金 #f4bd3c | 一样（色号全部写死） |
| 细节 | 原作带站点嵌入协议（暂停 / 宿主按钮） | 不含——那是宫水.com 的集成层，不是作品本体 |

也就是说：**声音和画面应该非常接近，但不会逐像素相同**——Canvas 的字体渲染、
浏览器的合成器实现、AI 对「同样手感」的理解，都会有差别。

## 验收清单

复刻件交付前，照提示词末尾那份自查清单过一遍：整数倍放大、16×8 网格、4×4 的孔、
空格能暂停且从原步继续、R/C/S 与按钮一致、刷新后图案还在、手机上拖动不滚页面、
控制台无报错、文件里没有任何外链。

## 这份提示词是怎么维护的

- 唯一真源：`prompt.zh.txt` 与 `prompt.en.txt`（纯文本，可直接复制）。
- 生成物：`prompt.js`（给机器读）、本文件、宫水.com 详情面板的「复制提示词」按钮数据。
- 改完提示词后运行 `python3 scripts/build_prompt.py` 重新生成，三处同步。

## 出处

原作：像素八音盒 · Pixel Music Box，宫水.com 出品，MIT 许可。
这份提示词由原作源码逐条反推写成，规格数字与 `index.html` 一致。
