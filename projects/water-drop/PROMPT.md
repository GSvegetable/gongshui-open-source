# AI 提示词 · 一滴水 · Water Drop

复制下面这段提示词，发给任何一个会写代码的 AI，它就会给你一件**规格与原作对齐**的作品：
同一个网格、同样的音高、同样的时间常量、同样的手感。

- 在线体验：<https://gsvegetable.github.io/gongshui-open-source/water-drop/>
- 源码：<https://github.com/GSvegetable/gongshui-open-source/tree/main/projects/water-drop>
- 许可：MIT（提示词随作品同许可发布）

## 怎么用

1. 复制整段提示词（一个代码块就是一整段，别拆开）。
2. 粘给你的 AI。如果它还没动手，就直接说「按这段提示词做，输出完整文件」。
3. 拿到产物自己打开跑一遍，对照提示词末尾的自查清单验收。

提示词里的数字不是估的，是从原作源码里逐条抠出来的：几何尺寸、配色色号、
音高与泛音权重、时间常量、交互键位，全部写死。只输出一个完整的 index.html（WebGL2 + 内联着色器 + 内联 JS）

## 中文提示词

```text
这是一份高难度规格：这是重着色器的光线步进作品，提示词只能保证「三段管线、每段采样数、常量完全一致」，不能保证逐像素相同。请严格按下面每一段的采样数与常量实现，不要凭观感调参。

请写一个单文件 HTML 网页：一滴悬在黑底白线网格前的水。整幅画面由 WebGL2 实时算出——网格穿过水滴的地方被真实弯折，边缘镶出红蓝分开的彩边，地面上有一片随水滴流动的焦散。

只输出一个完整的 index.html（HTML + 内联 CSS + 内联 JS 全部塞进这一个文件）。不要解释，直接给代码。

【硬约束，违反任意一条即算不合格】
1. 单文件零依赖：不引入任何 JS/CSS 库，不用 CDN，不用构建工具。
2. 零素材：不加载任何图片、字体、音频、视频文件；网格、噪声、环境光全部程序生成。
3. 只能创建 WebGL2 上下文；拿不到就用 2D canvas 画黑底并写 WEBGL2 REQUIRED；着色器编译失败要显示 SHADER ERROR 而不是白屏。
4. 移动端可用：canvas 用 pointer 事件，CSS 设 touch-action: none；窗口尺寸变化时重建离屏目标。
5. 尊重 prefers-reduced-motion: reduce——命中时不做呼吸、不做自摆、不产生涟漪，指针跟随也要变慢。
6. 不联网、不读取任何外部数据，也不用 localStorage。
7. 不要引入站点的嵌入脚本（pause-shim、work-commands），那是站点集成层，不属于作品本体。

【画质档】
三档常量依次是「长边像素上限 / 光线步进步数 / 光子网格边长 / 焦散贴图边长」：
low 640 / 44 / 96 / 256
medium 832 / 60 / 160 / 384
high 1280 / 88 / 224 / 512
low 档关闭表面张力噪声扰动（perturb 为 0），medium 与 high 开启（perturb 为 1）。
默认档位 medium；GPU 名字里出现 swiftshader、llvmpipe、software 或 basic render 时直接用 low。
URL 参数 quality=low、quality=medium、quality=high 强制指定档位，此时不再自动调档；URL 参数 debug-caustic 让背景 pass 只显示焦散缓冲。
自动调档：帧间隔超过 42 毫秒降一档，距上次调档至少 1600 毫秒；帧间隔低于 19 毫秒升一档，距上次调档至少 5000 毫秒。设备像素比上限 2。

【场景常量】
相机位置 [0, 1.42, 3.05]，看向 [0, 0.92, 0]，视场角 30 度。近墙在 z = -2.20，远墙在 z = -9.00，网格边长 0.125。
主光方向 [-0.52, 0.66, 0.54]，补光 [0.62, 0.06, -0.55]。焦散图幅边长 2.20，焦散中心跟着水滴走，偏移 x +0.55、y -0.37。水滴初始高度 0.82。

【第一段：焦散】
渲染到一张正方形浮点贴图（优先 RGBA16F，没有半浮点就退回 RGBA8），用加法混合累积。
光子数等于光子网格边长的平方，用 GL_POINTS 画，点尺寸 4.0，单个光子权重等于 26.0 除以边长的平方。
在垂直于主光的圆盘上均匀采样，圆盘半径 0.70；每个光子的方向带固定抖动，不随时间变，避免焦散闪烁。
每个光子：对水滴 SDF 光线步进（最多 40 步，命中阈值 0.0010）找到入射点，用 1.3330 折射进水；在水里再步进（最多 40 步）找到出口面，再用 1.3330 折射出来；若出射方向没有朝背墙方向走就丢弃这个光子；否则把落点映射成焦散图坐标，落在 [0,1] 之外丢弃。

【第二段：背景】
黑底加白色线框网格，线色 0.74, 0.77, 0.82。
近墙一层：细线边长 0.125、线宽 0.0019、强度 0.34；粗线是 5 倍边长、线宽 0.0036、强度 0.80。
远墙一层：细线是 3 倍边长、线宽 0.0024、强度 0.30；粗线是 15 倍边长、线宽 0.0042。
抗锯齿用 fwidth：每一族线用自己方向的导数，线密过像素时在 0.26 到 0.78 之间淡出。
近墙叠一个光池 exp(-dot(dp, dp) * 0.150)，光池中心跟着水滴走（偏移 x -0.05、y +0.18）；远墙光池系数 0.055；近墙与远墙的距离衰减分别是 0.055 与 0.070。
焦散图以 5.5 的增益混进网格亮度，焦散本身再额外加 0.20；采样时中心点权重 0.4，上下左右四个邻点各 0.15。焦散图边缘做渐隐，不能露出矩形硬边。

【第三段：水滴】
先用水滴 SDF 做光线步进：最多 96 步，实际步数取画质档的步数，命中阈值 0.0010 随距离放大，最远 4.2；先用包围球把明显不相交的像素剔除。
法线用四面体差分，步长 0.0038；再叠一层低频噪声扰动法线（噪声频率 3.1、梯度步长 0.014、强度 6.5、沿 y 随时间漂移 0.22），让它像液面而不是玻璃球，low 档关闭。
菲涅尔用 Schlick：F = 0.02 + 0.98 乘 (1 - N·V) 的 5 次方。
反射：把网格也映在水滴上，与折射共用同一张背景贴图。
折射与色散：R、G、B 三个折射率 1.3316、1.3330、1.3348 各自完整穿过水滴（进入、内部行进、出口；出口全反射就在内部再弹一次，最多两次内部反弹），每个通道各自去背景贴图取它看到的那一小块。
背景取样不能只取一点：折射会把远处压得很密，用 uv 导数估出足迹，按足迹做五点模糊（中心 0.36，四个方向各 0.16，半径上限 0.03）。
高光：主光方向上用 0.022 到 0.078 的窄区间做高光，强度 2.30；补光用 0.14 到 0.40，强度 0.16。
边缘亮边：(1 - N·V) 的 3.2 次方，再乘 0.30 + 1.35 乘主光方向点积。环境底光 vec3(0.030, 0.034, 0.042)。
水里有四个小气泡（局部坐标固定，半径分别是 0.017、0.012、0.010、0.014），内部光路穿过时留下亮斑，系数 0.075。
输出前做 Reinhard 色调映射（分母 1.0 + col），再伽马 1.0 / 2.2。

【水滴几何】
SDF 是球（半径 0.42，中心在局部 y = -0.12）与圆锥（底半径 0.395、顶半径 0.016、高 0.76）的 smin 融合（k = 0.21），整体再内缩 0.020，得到上尖下圆的水滴。
呼吸：半径乘 1 加呼吸量乘 0.020，呼吸量 = sin(时间乘 0.62)。
涟漪：沿表面加 sin(径向距离乘 14.0 减 脉冲时间乘 9.0) 乘 脉冲幅度乘 0.016 乘 exp(-径向距离乘 1.6)；脉冲幅度每秒衰减 0.75。
自摆：x 方向 sin(时间乘 0.41) 乘 0.055，z 方向 cos(时间乘 0.33) 乘 0.045，整滴上下 sin(时间乘 0.23) 乘 0.035。
指针让水滴倾斜：水平 0.075、垂直 0.055。

【交互】
指针移动只让水滴微微倾斜，不改变位置。
按下并拖动：水滴跟到手指位置；越靠近画框边缘跟随越快，边缘增益最大 6 倍，离中心超过 0.55 之后开始增强。
点击、轻触、空格、回车：激起一圈涟漪。
方向键：每按一次移动 0.16 个世界单位，并把水滴夹回画框内。
R：把水滴放回画面中央，水平 0、垂直 0.82。

【状态与存储】
不使用 localStorage，不联网。
在 window 上挂一个只读状态对象 __dropStats，字段：fps、ms、gap、frames、tier、renderer、software、dropX、dropY、dropSpeed、edgeBoost、dropNdcX、dropNdcY、dragging。

【交付前自查，逐条确认】
1. 三段管线按顺序每帧都跑：焦散、背景、水滴。
2. 背景贴图里能看到网格，且水滴边缘的网格是被真实弯折的，不是把扭曲贴图贴上去。
3. 水滴边缘能看到红蓝分开的彩边，说明三个折射率各自生效。
4. 地面有一片随水滴移动的亮斑焦散；带 debug-caustic 参数能单独看到焦散图。
5. 把水滴拖到画布边缘，它仍完整可见，不会被裁掉。
6. 点击能激起涟漪；命中 prefers-reduced-motion 时不呼吸、不自摆、不起涟漪。
7. 帧率掉下来时画质档会自动降级并重建焦散贴图，画面不会卡死。
8. 手机上手指能拖动水滴，页面不跟着滚动。
9. 浏览器控制台没有任何报错；着色器编译失败时给出可见提示而不是白屏。
10. 全文搜不到任何 http(s) 外链，也不加载任何图片或字体。
```

## English prompt

```text
High-difficulty spec: it pins the pipeline, the sample counts and the constants, not the pixels. Execute every number below exactly; do not tune by eye.

Build one single-file index.html: a water drop hanging before a black field of white wireframe grid, computed live in WebGL2. The grid behind the drop is genuinely bent by refraction, red and blue fringes run along the rim, a caustic on the floor follows the drop. Output only the complete index.html (HTML plus inline CSS plus inline JS), no explanation.

HARD CONSTRAINTS
1 One file, zero dependencies, no CDN, no build step.
2 Zero assets: no image, font, audio or video. Grid, noise and environment are procedural.
3 WebGL2 only; without it draw black on a 2D canvas and print WEBGL2 REQUIRED; on shader error print SHADER ERROR.
4 Mobile ready: pointer events, CSS touch-action: none, rebuild offscreen targets on resize.
5 Respect prefers-reduced-motion: reduce - no breathing, no sway, no ripple, slower follow.
6 No network, no external data, no localStorage.
7 Do not load host embed scripts; they are site integration, not the work.

TIERS (max edge / march steps / photon side / caustic map side)
low 640 / 44 / 96 / 256
medium 832 / 60 / 160 / 384
high 1280 / 88 / 224 / 512
Noise perturbation off on low (perturb 0), on for medium and high (perturb 1). Default tier medium; use low if the GPU string matches swiftshader, llvmpipe, software or basic render. ?quality=low|medium|high forces a tier and disables auto switching; ?debug-caustic shows only the caustic map. Step down when frame gap > 42 (cooldown 1600 ms), up when gap < 19 (cooldown 5000 ms). Device pixel ratio cap 2.

SCENE
Camera [0, 1.42, 3.05] looking at [0, 0.92, 0], fov 30. Near wall z = -2.20, far wall z = -9.00, cell 0.125. Key light [-0.52, 0.66, 0.54], fill [0.62, 0.06, -0.55]. Caustic map side 2.20, its centre follows the drop at offset x +0.55, y -0.37. Drop rest height 0.82.

PASS 1 CAUSTIC
Square float target (RGBA16F, else RGBA8), additive blend. Photons = photon side squared, drawn as GL_POINTS, point size 4.0, photon weight 26.0 / (side * side). Sample a disc of radius 0.70 perpendicular to the key light, with a fixed per-photon direction jitter so the map does not flicker. Per photon: march the SDF (max 40 steps, epsilon 0.0010) to entry, refract in with 1.3330, march inside (max 40 steps) to exit, refract out with 1.3330, discard unless it travels toward the wall, map the landing point into the map and discard outside [0,1].

PASS 2 BACKDROP
Black field, white wireframe grid, line colour 0.74, 0.77, 0.82. Near wall: thin cell 0.125, width 0.0019, gain 0.34; thick 5x cell, width 0.0036, gain 0.80. Far wall: thin 3x cell, width 0.0024, gain 0.30; thick 15x cell, width 0.0042. Anti-alias with fwidth per axis, fading lines between 0.26 and 0.78 when they get denser than a pixel. Near wall light pool exp(-dot(dp, dp) * 0.150) centred on the drop (offset x -0.05, y +0.18); far pool coefficient 0.055; distance falloff 0.055 near, 0.070 far. Mix the caustic in at gain 5.5 plus 0.20 extra, sampling the centre at 0.4 and the four neighbours at 0.15. Fade the map edges so no rectangle shows.

PASS 3 DROP
March the SDF: max 96 iterations, tier step count, epsilon 0.0010 scaled by distance, far limit 4.2, bounding-sphere early out. Tetrahedral normals with epsilon 0.0038, then noise perturbation (frequency 3.1, gradient epsilon 0.014, strength 6.5, drift 0.22 along y), off on low. Schlick fresnel F = 0.02 + 0.98 * pow(1 - N.V, 5). Reflection samples the same backdrop texture. The indices 1.3316, 1.3330, 1.3348 each cross the whole drop (entry, interior, exit, up to two internal bounces on total internal reflection) and each samples its own backdrop patch. Blur the backdrop sampling by the uv-derivative footprint: five taps, centre 0.36, four neighbours 0.16, radius capped at 0.03. Specular: key lobe 0.022 to 0.078 at gain 2.30, fill lobe 0.14 to 0.40 at gain 0.16. Rim pow(1 - N.V, 3.2) times 0.30 + 1.35 times key dot. Ambient vec3(0.030, 0.034, 0.042). Four bubbles of radii 0.017, 0.012, 0.010, 0.014 leave a glint of 0.075 on the interior path. Output Reinhard (divisor 1.0 + col) then gamma 1.0 / 2.2.

DROP GEOMETRY
Sphere radius 0.42 (local centre y = -0.12) smin-blended with a round cone (base 0.395, tip 0.016, height 0.76), k = 0.21, then shrunk 0.020. Breath multiplies the radius by 1 + breath * 0.020, breath = sin(time * 0.62). Ripple adds sin(radius * 14.0 - pulseTime * 9.0) * pulseAmp * 0.016 * exp(-radius * 1.6); the amplitude decays 0.75 per second. Sway sin(time * 0.41) * 0.055 in x, cos(time * 0.33) * 0.045 in z, float sin(time * 0.23) * 0.035. Pointer lean 0.075 horizontal, 0.055 vertical.

INTERACTION
Pointer move only leans the drop. Drag moves it, faster near the edge, up to 6x, ramping in once it is past 0.55 from centre. Click, tap, Space or Enter fires a ripple. Arrow keys move it 0.16 per press and clamp it inside the frame. R returns it to x 0, y 0.82.

STATE
No localStorage, no network. One read-only window object __dropStats with fps, ms, gap, frames, tier, renderer, software, dropX, dropY, dropSpeed, edgeBoost, dropNdcX, dropNdcY, dragging.

SELF-CHECK
1 All three passes run every frame in order: caustic, backdrop, drop.
2 The grid behind the drop is really bent, not a warped bitmap.
3 Red and blue fringes show on the rim: the three indices really differ.
4 A bright caustic patch follows the drop; debug-caustic shows the map alone.
5 Dragged to the frame edge the drop stays fully visible.
6 Clicking ripples; prefers-reduced-motion gives no breath, sway or ripple.
7 A slow frame rate drops the tier and rebuilds the caustic map instead of freezing.
8 On a phone a finger drags the drop and the page does not scroll.
9 No console errors; a shader failure shows a message, not a blank page.
10 No http(s) link anywhere, and no image or font loaded.
```

## 复刻件会跟原作有哪些差别

复刻件不含宫水.com 的嵌入协议（pause-shim / work-commands）与站点运行时，那是集成层；着色器常量与三段管线按原作重写，浮点渲染目标与色散/焦散参数逐项对齐，但不同 GPU 上的浮点精度与噪声实现会有肉眼可见的差异。

## 验收清单

照提示词末尾那份自查清单过一遍。复刻件与原作**不会逐像素相同**——渲染器、字体、
浏览器的实现，以及 AI 对「同样手感」的理解，都会有差别；但几何、音高、时间常量
这些硬指标应该对得上。

## 这份提示词是怎么维护的

- 唯一真源：`prompt.zh.txt` 与 `prompt.en.txt`（纯文本，可直接复制）。
- 规格清单：`spec.json`，列出提示词里写死的每一个常量，自动检查会拿它跟源码对账。
- 生成物：`prompt.js`（机器可读）、本文件、宫水.com 详情面板「复制提示词」按钮用的
  `prompts/water-drop.json`。
- 改完提示词后运行 `python3 scripts/build_prompt.py` 重新生成，再跑 `python3 scripts/check_prompts.py` 对账。

## 出处

原作：一滴水 · Water Drop，宫水.com 出品，MIT 许可。
这份提示词由原作源码反推写成，规格数字与源码一一对应。
