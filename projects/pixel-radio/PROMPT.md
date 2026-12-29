# AI 提示词 · 像素收音机 · Pixel Radio

复制下面这段提示词，发给任何一个会写代码的 AI，它就会给你一件**规格与原作对齐**的作品：
同一个网格、同样的音高、同样的时间常量、同样的手感。

- 在线体验：<https://gsvegetable.github.io/gongshui-open-source/pixel-radio/>
- 源码：<https://github.com/GSvegetable/gongshui-open-source/tree/main/projects/pixel-radio>
- 许可：MIT（提示词随作品同许可发布）

## 怎么用

1. 复制整段提示词（一个代码块就是一整段，别拆开）。
2. 粘给你的 AI。如果它还没动手，就直接说「按这段提示词做，输出完整文件」。
3. 拿到产物自己打开跑一遍，对照提示词末尾的自查清单验收。

提示词里的数字不是估的，是从原作源码里逐条抠出来的：几何尺寸、配色色号、
音高与泛音权重、时间常量、交互键位，全部写死。只输出一个完整的 index.html（HTML + 内联 CSS + 内联 JS 全部塞进这一个文件）

## 中文提示词

```text
请写一个单文件 HTML 网页，做一台用代码画出来的像素收音机。整幅画面是一块 320 × 180 的低分辨率 Canvas 按整数倍放大：橄榄绿金属机身、点阵喇叭网、米色铭牌、琥珀色 CRT 屏幕、FM 刻度盘、频率窗、VU 表、电源键和音量旋钮，全部程序绘制。转动调频盘在五个电台之间滑动，屏幕上的节目和电台里的声音一起变。

只输出一个完整的 index.html（HTML + 内联 CSS + 内联 JS 全塞进这一个文件）。不要解释，直接给代码。

【硬约束，违反任意一条即算不合格】
1. 单文件零依赖：不引入 JS/CSS 库，不用 CDN，不用构建工具。
2. 零素材：不加载图片、字体、音频、视频文件。文字用自带的 3×5 像素字库画（字形 15 个 0/1 字符，行进 4 逻辑像素）；声音全部由 Web Audio 实时合成。
3. 像素风：坐标取整，按整数倍放大，不允许半像素毛边。画布位图 = CSS 尺寸 × devicePixelRatio，devicePixelRatio 上限 2。
4. 移动端可用：画布用 pointer 事件，CSS 设 touch-action: none，窗口变化时重新布局。
5. 尊重 prefers-reduced-motion: reduce —— 命中时画布不做过渡。
6. 不联网、不读外部数据，也不写 localStorage。
7. AudioContext 必须在第一次点击或按键后才创建并 resume，在此之前画面可以动但不能出声。

【画布与坐标（逻辑像素）】
设计尺寸 320 × 180。放大倍数 S = max(1, min(floor(cssWidth / 320), floor(cssHeight / 180)))，必须为整数，绘制时 setTransform(S × dpr)。桌面底色 #171b12。
布局常量：屏幕 x = 84、y = 22、w = 148、h = 84，外框 roundRect(78, 16, 160, 96, r = 5)；刻度盘 x = 78、y = 120、w = 160、h = 30，频率范围 86 到 110；频率窗 x = 244、y = 16、w = 62、h = 30；VU 槽 x = 244、y = 52、w = 62、h = 10；电源键 x = 244、y = 70、w = 28、h = 28；旋钮圆心 x = 289、y = 84，半径 15。
配色只用：#39422f 机身 / #4e5a3f 高光 / #222a1b 阴影 / #e7dcbe 铭牌 / #c6bb97 铭牌暗 / #e8a33c 琥珀 / #f4bd3c 金 / #cf4530 红 / #ffb340 荧光 / #8a5514 荧光暗 / #140f07 屏底 / #0c0f0a 墨 / #12160e 凹槽 / #20261a 面板。

【机身（静态层，只画一次）】
桌面铺 #171b12 后撒 420 个 1×1 颗粒，随机数用固定种子的线性同余，刷新后纹理一致。机身 roundRect(8, 8, 304, 164, r = 8) 填 #39422f，顶部与左侧 2px 用 #4e5a3f 打高光，底部 4px 与右侧 2px 用 #222a1b 压暗。横向拉丝纹：y 从 12 到 168 每 3px 一条 1px 横线。左侧铭牌 roundRect(16, 126, 58, 26, r = 4) 填 #e7dcbe，内含三根 3×14 的 #e8a33c 竖条（x = 20 / 26 / 32）和三条 #222a1b 短横线。喇叭点阵网 roundRect(16, 22, 58, 100, r = 4) 填 #222a1b，网点步长 7、每格 4×4 填 #161c11。刻度盘底板 roundRect(76, 118, 164, 34, r = 4) 填 #222a1b，盘面 #c6bb97。频率窗与 VU 槽填 #12160e，电源键座 (241, 67, 34, 34) 与旋钮座（半径 18）填 #20261a。品牌字 GS-88 用 #e8a33c 画在 x = 246、y = 108。

【屏幕画面（148 × 84 裁剪区）】
没对上电台（频率之差大于 0.3）时是逐像素雪花：种子取 (t × 60) 的整数，四档颜色 12,9,4 / 74,48,16 / 138,88,26 / 226,150,58，概率分档 26 / 62 / 88；再叠一条 3px 高的 rgba(0,0,0,.45) 横带，以 90 px/s 向下循环。对上时按台切换：
- TIDE 88.1：34 行天空由下往上渐暗，四段色 #191206 / #2a1d0a / #4a2c0b / #6b3f0d；太阳在 (x + 26, y + 15) 半径 8，内 #ffb340 外 #8a5514；地平线在 y + 33 画 1px #ffb340；海面 48 行、每 2 行一层波纹，越远越密越亮。
- CITY 92.3：夜色 #241a0c，9 栋楼剪影（宽 10 到 17，高 18 到 55），窗户 2×2 每 1.7 秒换一次亮灭。
- WAVE 96.7：示波器直接读分析器时域数据，纵向幅度 30；背景每 4 行一条 #241a0c 栅格线。
- ORBIT 101.5：同心圆点阵（半径 12 起每 12 一圈），扫描线 1.1 rad/s，尾迹 56 点，前 10 点 #ffb340。
- AURORA 107.9：60 颗星点，三道从顶部垂下的光幕，推进速度起始 0.18、每道加 0.14。
所有画面最后每 3 行叠一条 rgba(0,0,0,.28) 扫描线。

【刻度盘、频率窗、VU 表、旋钮、电源键】
刻度线从 87 到 109，每 1 MHz 一根，整 5 MHz 的线高 10、其余高 5，每 5 MHz 用像素字写数字。红针 2px 宽 16px 高，#cf4530 加 1px #ff7a5c 高光，位置按频率在 86 到 110 之间线性插值；对上电台时在该频率位置画 4×3 的 #f4bd3c 标记。频率窗上行写频率（一位小数，#ffb340），下行写台标（#f4bd3c）；没对上写 "  --.-" 与 "----"，颜色 #3a2d14。VU 表 12 段，每段 4 宽、间距 5，level = min(1, sqrt(时域均值) × 2.6)，末 3 段 #cf4530、其余亮起段 #e8a33c、熄灭段 #20260f。旋钮外圈半径 15 填 #2b3324、内圈半径 12 填 #46513a、12 个 2×2 刻点，指示点角度 = -0.75π + volume × 1.5π、在半径 6 处画 3×3 的 #f4bd3c。电源键开机 #cf4530 底、关机 #3a2018 底，右上 6×6 指示灯开机 #ff6a4a、关机 #3a1f18。关机时整幅压暗 rgba(6,8,4,.62)。

【声音：五个台共用一套实时合成器】
总线 master 增益 = 当前音量 → analyser（fftSize = 512）→ destination；stationBus 与 hissBus 增益 0 接在 master 上。电流声是 2 秒循环白噪声经 bandpass（中心 1500、Q = 0.6）。排程器 setInterval 每 25 毫秒跑一次，把未来 0.22 秒该响的音排进时间轴，起始时间 = 当前时间 + 0.12；beat = 60 / tempo（没对上电台时 tempo 按 90 算）；step 对 32 取模，每 4 拍换一次和弦。
- 和弦垫：每小节第 1 拍触发，时长 beat × 3.4，音量 0.045，三角波。
- 低音：每 4 步触发，时长 beat × 1.4，音量 0.13，音色按台。
- 主旋律：每 density 步触发，音高在音阶上随机走 1 到 2 级（随机数大于 0.82 时加一个八度），时长 beat × 0.9，音量 0.075。
- 鼓组：CITY 与 ORBIT 有鼓；底鼓在每小节第 1、9 步（正弦波 140 扫到 42，用时 0.12，音量 0.22，0.22 秒衰减），踩镲在奇数步（噪声经 highpass 6500，音量 0.06，0.05 秒衰减）。
- 音色处理：锯齿波与方波经低通（Q = 1.4，截止从 2800 指数降到 700）；FM 台用正弦调制器，调制频率 = 载波 × 2.51，调制指数从 1.4 衰减到 1。
每个音从 0.0001 在 0.014 秒内指数升到音量再指数衰减到底；音高用 440 × 2^((midi - 69) / 12) 换算。五台参数（根音为 MIDI 音高，音阶为相对级数，和弦为级数数组）：
- TIDE 88.1：tempo 58，根音 50，音阶 [0,2,3,5,7,9,10]，音色 三角波，低音 正弦波，density 4，和弦 [[0,3,7],[5,9,12],[7,10,14]]。
- CITY 92.3：tempo 104，根音 57，音阶 [0,3,5,7,10]，音色 方波，低音 三角波，density 2，和弦 [[0,3,7],[3,7,10],[5,8,12]]，有鼓。
- WAVE 96.7：tempo 52，根音 69，音阶 [0,2,4,7,9]，音色 正弦波，低音 正弦波，density 8，和弦 [[0,4,9],[2,7,11]]。
- ORBIT 101.5：tempo 126，根音 45，音阶 [0,2,3,5,7,8,10]，音色 锯齿波，低音 锯齿波，density 1，和弦 [[0,3,7],[0,3,10]]，有鼓。
- AURORA 107.9：tempo 42，根音 57，音阶 [0,2,4,7,11]，音色 FM，低音 正弦波，density 3，和弦 [[0,4,7],[2,7,9]]。

【交互】
指针：按电源键区域开关机；按旋钮（圆心距离不超过 半径 + 6）进入音量拖动，向上拖增大音量；按刻度盘（含 4px 外扩容差）立刻把频率设为指针 x 对应的频率；滚轮让频率每次 ± 0.1。
键盘：左右方向键频率 ± 0.1，按住 Shift 改成 ± 1.0；上下方向键音量 ± 0.06；空格开关机。初始状态：频率 92.3、音量 0.7、开机。
宿主命令：监听名为 gongshui:work:command 的事件，收到 tune-left 或 tune-right 时频率 ± 0.2，收到 volume-up 或 volume-down 时音量 ± 0.1，收到 power 时开关机。

【对外状态】
原作不把内部状态挂到 window 上，状态只能从画面读：红针位置与频率窗数字是当前频率，旋钮指示点角度是音量，电源键与整幅压暗是开关机状态，频率窗下行是台标（没对上写 ----）。复刻件同样不暴露全局对象。

【交付前自查，逐条确认】
1. 双击打开就能玩：画面立刻出现，点一下才发声。
2. 放大倍数始终是整数，没有半像素毛边。
3. 拖动刻度盘能连续换台，红针与频率窗数字同步。
4. 五个台各有各的画面与音乐，音高和速度明显不同。
5. 没对准任何台时是逐像素雪花加电流声。
6. WAVE 台的示波器跟着声音真实跳动，VU 表也在动。
7. 音量旋钮拖得动，方向键也能调音量。
8. 空格开关机，关机时画面整体压暗。
9. 手机上：手指能拖刻度盘和旋钮，页面不会跟着滚动。
10. 浏览器控制台没有任何报错。
```

## English prompt

```text
Build a single-file HTML page: a pixel-art radio. The whole scene is a 320 × 180 low-resolution Canvas scaled up by an integer factor: an olive metal case, a dot-matrix speaker grille, a beige nameplate, an amber CRT screen, an FM dial, a frequency window, a VU meter, a power key and a volume knob, all drawn programmatically. Turning the dial slides between five stations; the picture on the screen and the sound in the station change together.

Output exactly one complete index.html (HTML plus inlined CSS plus inlined JS in that one file). No explanation, just the code.

[HARD CONSTRAINTS — breaking any of these fails the job]
1. One file, zero dependencies: no JS or CSS libraries, no CDN, no build step.
2. Zero assets: load no image, font, audio or video file. All text is drawn with a built-in 3×5 pixel font (15 0/1 characters per glyph, advance 4 logical pixels); every sound is synthesised live with Web Audio.
3. Pixel discipline: round every coordinate, scale by an integer factor, never leave half-pixel fringes. Canvas bitmap = CSS size × devicePixelRatio, devicePixelRatio capped at 2.
4. Works on mobile: pointer events on the canvas, CSS touch-action: none, re-layout on resize.
5. Respect prefers-reduced-motion: reduce — the canvas makes no transition.
6. No network, no external data, no localStorage.
7. Create and resume the AudioContext only on the first click or key press; before that the picture may move but nothing may sound.

[CANVAS AND COORDINATES (logical pixels)]
Design size 320 × 180. S = max(1, min(floor(cssWidth / 320), floor(cssHeight / 180))), an integer; draw with setTransform(S × dpr). Desk colour #171b12.
Layout constants: screen x = 84, y = 22, w = 148, h = 84, bezel roundRect(78, 16, 160, 96, r = 5); dial x = 78, y = 120, w = 160, h = 30, range 86 to 110; frequency window x = 244, y = 16, w = 62, h = 30; VU slot x = 244, y = 52, w = 62, h = 10; power key x = 244, y = 70, w = 28, h = 28; knob centre x = 289, y = 84, radius 15.
Colours only: #39422f case, #4e5a3f highlight, #222a1b shadow, #e7dcbe plate, #c6bb97 plate dark, #e8a33c amber, #f4bd3c gold, #cf4530 red, #ffb340 phosphor, #8a5514 phosphor dark, #140f07 screen base, #0c0f0a ink, #12160e recess, #20261a panel.

[CASE (static layer, drawn once)]
Fill the desk #171b12, then scatter 420 one-pixel grains with a fixed-seed linear congruential generator so the texture survives a reload. Case roundRect(8, 8, 304, 164, r = 8) in #39422f; top and left edges 2px of #4e5a3f as highlight, bottom 4px and right 2px of #222a1b as shadow. Horizontal brushing: one 1px line every 3px from y = 12 to 168. Nameplate roundRect(16, 126, 58, 26, r = 4) in #e7dcbe holding three 3×14 #e8a33c bars (x = 20 / 26 / 32) and three short #222a1b lines. Grille roundRect(16, 22, 58, 100, r = 4) in #222a1b with 4×4 #161c11 dots on a step of 7. Dial backing roundRect(76, 118, 164, 34, r = 4) in #222a1b with a #c6bb97 face. Frequency window and VU slot in #12160e; power key seat (241, 67, 34, 34) and knob seat (radius 18) in #20261a. Brand text GS-88 in #e8a33c at x = 246, y = 108.

[SCREEN (148 × 84 clipped)]
Off station (frequency difference greater than 0.3): per-pixel snow — seed from the integer of (t × 60), four colour steps 12,9,4 / 74,48,16 / 138,88,26 / 226,150,58 at 26 / 62 / 88 — plus a 3px rgba(0,0,0,.45) band scrolling down at 90 px/s. On station, switch per station:
- TIDE 88.1: 34 rows of sky darkening upward, four bands #191206 / #2a1d0a / #4a2c0b / #6b3f0d; sun at (x + 26, y + 15), radius 8, #ffb340 inside and #8a5514 outside; horizon is a 1px #ffb340 line at y + 33; sea of 48 rows with a wave layer every 2 rows, denser and brighter far away.
- CITY 92.3: night sky #241a0c, 9 building silhouettes (width 10 to 17, height 18 to 55), 2×2 windows switching on and off every 1.7 seconds.
- WAVE 96.7: oscilloscope reads the analyser's time-domain data directly, vertical amplitude 30; background grid line every 4 rows in #241a0c.
- ORBIT 101.5: concentric dot rings (radius 12 upward, one every 12), sweep at 1.1 rad/s, 56-point trail with the first 10 points in #ffb340.
- AURORA 107.9: 60 stars, three curtains falling from the top, speed starting at 0.18 and stepping up by 0.14.
Every scene ends with a scanline rgba(0,0,0,.28) every 3 rows.

[DIAL, FREQUENCY WINDOW, VU METER, KNOB, POWER KEY]
Tick lines from 87 to 109, one per MHz; ticks on a multiple of 5 are 10 tall, the rest 5, and each multiple of 5 carries a pixel-font number. The red needle is 2 wide and 16 tall in #cf4530 with a 1px #ff7a5c highlight, placed by interpolating the frequency between 86 and 110; a locked station also gets a 4×3 #f4bd3c marker at its frequency. The window shows the frequency on the upper line (one decimal, #ffb340) and the station tag below (#f4bd3c); off station it shows "  --.-" and "----" in #3a2d14. The VU meter has 12 segments, 4 wide with a step of 5, level = min(1, sqrt(mean square) × 2.6), the last 3 segments #cf4530, the other lit segments #e8a33c, unlit #20260f. The knob is a radius 15 disc in #2b3324 with a radius 12 inner disc in #46513a and twelve 2×2 dots; its pointer angle = -0.75π + volume × 1.5π, drawn as a 3×3 #f4bd3c block at radius 6. The power key is #cf4530 when on and #3a2018 when off, with a 6×6 lamp #ff6a4a on and #3a1f18 off. When off, dim the whole picture with rgba(6,8,4,.62).

[SOUND — FIVE STATIONS SHARE ONE LIVE SYNTHESISER]
Bus: master gain = current volume → analyser (fftSize = 512) → destination; stationBus and hissBus both start at gain 0 and feed master. Static is a 2 second looping noise buffer through a bandpass (1500, Q = 0.6). The scheduler runs on setInterval every 25 milliseconds and queues the next 0.22 seconds, starting at current time + 0.12; beat = 60 / tempo (tempo counts as 90 when off station); step wraps at 32 and the chord changes every 4 beats.
- Chord pad: on beat 1 of each bar, duration beat × 3.4, gain 0.045, triangle wave.
- Bass: every 4 steps, duration beat × 1.4, gain 0.13, timbre per station.
- Melody: every density steps, walking 1 to 2 scale degrees at random (an octave up when the random draw is above 0.82), duration beat × 0.9, gain 0.075.
- Drums: CITY and ORBIT have them; kick on steps 1 and 9 of each bar (sine 140 sweeping to 42 over 0.12, gain 0.22, 0.22 second decay), hat on every odd step (noise through a highpass at 6500, gain 0.06, 0.05 second decay).
- Timbre: sawtooth and square pass a lowpass (Q = 1.4, cutoff falling from 2800 to 700); the FM station uses a sine modulator at carrier × 2.51 with the index decaying from 1.4 to 1.
Every note rises exponentially from 0.0001 to its gain in 0.014 seconds, then decays exponentially; pitch is 440 × 2^((midi - 69) / 12). Station table (root is a MIDI pitch, scale and chords are degree arrays):
- TIDE 88.1: tempo 58, root 50, scale [0,2,3,5,7,9,10], timbre triangle, bass sine, density 4, chords [[0,3,7],[5,9,12],[7,10,14]].
- CITY 92.3: tempo 104, root 57, scale [0,3,5,7,10], timbre square, bass triangle, density 2, chords [[0,3,7],[3,7,10],[5,8,12]], drums.
- WAVE 96.7: tempo 52, root 69, scale [0,2,4,7,9], timbre sine, bass sine, density 8, chords [[0,4,9],[2,7,11]].
- ORBIT 101.5: tempo 126, root 45, scale [0,2,3,5,7,8,10], timbre sawtooth, bass sawtooth, density 1, chords [[0,3,7],[0,3,10]], drums.
- AURORA 107.9: tempo 42, root 57, scale [0,2,4,7,11], timbre fm, bass sine, density 3, chords [[0,4,7],[2,7,9]].

[INTERACTION]
Pointer: pressing the power key toggles power; pressing the knob (within radius + 6 of the centre) starts a volume drag that rises as you drag up; pressing the dial (with 4px of slack) sets the frequency from the pointer x at once; the wheel moves the frequency by 0.1 per notch.
Keyboard: left and right arrows move the frequency by 0.1 (1.0 with Shift), up and down arrows move the volume by 0.06, space toggles power. Initial state: frequency 92.3, volume 0.7, powered on.
Host commands: listen for an event named gongshui:work:command; on tune-left or tune-right move the frequency by 0.2, on volume-up or volume-down move the volume by 0.1, on power toggle power.

[PUBLIC STATE]
The original does not hang its internal state off window; the state can only be read from the picture: the needle position and the window digits are the frequency, the knob pointer angle is the volume, the power key and the dimming are the power state, and the lower window line is the station tag (---- when off station). The copy exposes no global object either.

[CHECKLIST BEFORE SHIPPING]
1. Double-clicking opens a working page: the picture appears at once, sound only after a click.
2. The scale factor stays an integer and no half-pixel fringe appears.
3. Dragging the dial moves through stations continuously, needle and digits in sync.
4. Each of the five stations has its own picture and its own music, clearly different in pitch and speed.
5. Off station you get per-pixel snow plus static.
6. The WAVE oscilloscope really follows the sound and the VU meter moves.
7. The knob drags and the arrow keys also change the volume.
8. Space toggles power and the whole picture dims when off.
9. On a phone a finger can drag the dial and the knob without scrolling the page.
10. The browser console has no errors.
```

## 复刻件会跟原作有哪些差别

复刻件不含宫水.com 的嵌入协议脚本（pause-shim / work-commands）与 embed.js，那是站点集成层；原作没有把状态挂到 window 上，复刻件同样不暴露。

## 验收清单

照提示词末尾那份自查清单过一遍。复刻件与原作**不会逐像素相同**——渲染器、字体、
浏览器的实现，以及 AI 对「同样手感」的理解，都会有差别；但几何、音高、时间常量
这些硬指标应该对得上。

## 这份提示词是怎么维护的

- 唯一真源：`prompt.zh.txt` 与 `prompt.en.txt`（纯文本，可直接复制）。
- 规格清单：`spec.json`，列出提示词里写死的每一个常量，自动检查会拿它跟源码对账。
- 生成物：`prompt.js`（机器可读）、本文件、宫水.com 详情面板「复制提示词」按钮用的
  `prompts/pixel-radio.json`。
- 改完提示词后运行 `python3 scripts/build_prompt.py` 重新生成，再跑 `python3 scripts/check_prompts.py` 对账。

## 出处

原作：像素收音机 · Pixel Radio，宫水.com 出品，MIT 许可。
这份提示词由原作源码反推写成，规格数字与源码一一对应。
