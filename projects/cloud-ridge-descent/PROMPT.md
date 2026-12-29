# AI 提示词 · 云脊滑降 · Cloud Ridge Descent

复制下面这段提示词，发给任何一个会写代码的 AI，它就会给你一件**规格与原作对齐**的作品：
同一个网格、同样的音高、同样的时间常量、同样的手感。

- 在线体验：<https://gsvegetable.github.io/gongshui-open-source/cloud-ridge-descent/>
- 源码：<https://github.com/GSvegetable/gongshui-open-source/tree/main/projects/cloud-ridge-descent>
- 许可：MIT（提示词随作品同许可发布）

## 怎么用

1. 复制整段提示词（一个代码块就是一整段，别拆开）。
2. 粘给你的 AI。如果它还没动手，就直接说「按这段提示词做，输出完整文件」。
3. 拿到产物自己打开跑一遍，对照提示词末尾的自查清单验收。

提示词里的数字不是估的，是从原作源码里逐条抠出来的：几何尺寸、配色色号、
音高与泛音权重、时间常量、交互键位，全部写死。只输出一个完整的 index.html（HTML + 内联 CSS + 内联 JS 全部塞进这一个文件）

## 中文提示词

```text
请写一个网页作品：一场无尽的下坡滑行。一颗在程序化生成的高山雪沟里越滚越大的雪球，沿着永远向下的山脊线一路滚下去，逆光金色时刻。没有一张图片、一个模型、一个音频文件：山脊、雪面、天空、云海、树木、光线全部由代码算出。

只输出一个完整的 index.html（HTML + 内联 CSS + 内联 JS 全在这一个文件里）。不要解释，直接给代码。

【硬约束，违反任意一条即算不合格】
1. 单文件零依赖：不引入任何 JS/CSS 库，不用 CDN，不用构建工具。
2. 零素材：不加载任何图片、字体、模型、音频文件。几何、表面与光照全部由着色器与顶点缓冲现场生成。
3. 移动端可用：画布铺满视口，CSS 设 touch-action: none，viewport 写 viewport-fit=cover，窗口尺寸变化时重算渲染分辨率。
4. 尊重 prefers-reduced-motion: reduce：命中时关闭相机抖动与径向速度模糊，不影响玩法与计分。
5. 不联网、不读任何外部数据；本作没有存档，不写 localStorage。
6. 作品内不得出现任何按钮：玩法只用滑动与键盘。

【工程结构：合并进同一个 HTML，或按同样职责分模块】
00-core 数学、整数哈希、Perlin 噪声、fbm、ridged 与 JS 高度场；10-shaders-core GLSL 版噪声与高度场（与 00-core 逐行镜像）、光照片段、大气散射；20-shaders-scene 地形、道具、天空、粒子、雪槽着色器；30-shaders-post 亮部提取、降采样、升采样、径向光条、合成；40-engine 渲染器、地形 LOD、天空 LUT、道具实例化、阴影贴图；45-engine-fx 雪球网格、粒子、雪槽网格、后期管线；50-hd 画质补丁；55-physics 覆写高度场为雪球版窄雪沟、滚动物理、镜头与 HUD；60-game 输入、调度、计分、相机、HUD、主循环。全局命名空间 window.CR。

【地形高度场：JS 与 GLSL 必须成对出现且逐行一致】
centre(z) = 34*sin(z/150) + 14*sin(z/57+1.7)
width(z) = 22 + 6*sin(z/93)
height(x,z) = -0.36*z + 5*min(dx*dx/(W*W),1) + pnoise(x*0.045,z*0.045)*0.7
  + (dx>0 ? 1 : 0.55) * (d*0.25 + 45*smoothstep(0,55,d))
  + smoothstep(0,45,d) * (ridged(x*0.012,z*0.012,4)*42 - 18)
  + smoothstep(60,420,d) * ridged(x*0.0022,z*0.0022,5) * 260
  - smoothstep(700,2600,d) * 1500
其中 dx = x - centre(z)，d = max(|dx| - W, 0)，恒定坡度 0.36，没有台阶。哈希用 0x7feb352d 与 0x846ca68b 混合，hash2i 用 1597334677 与 3812015801 两个乘数、24 位结果除以 16777216；Perlin 取 8 个梯度方向；fbm 倍频 2.03 偏移 (17.1, 9.7)，ridged 倍频 2.07 偏移 (3.7, 11.3)，每层振幅减半再归一化。

【渲染管线】
- 透视相机 fov 62、near 1.2、far 26000。
- 三层地形 LOD 跟随雪球，每层只含 xz 平面的方格网格，高度在顶点着色器现算：近层步距 2.5、半边长 76、y 偏移 0.00；中层步距 10.0、半边长 420、y 偏移 0.50；远层步距 96.0、半边长 7000、y 偏移 1.40。粗网格在细网格覆盖范围内 discard。
- HDR 渲进 HalfFloat 目标，高画质开 4 次 MSAA；天空与 LUT 半分辨率单独渲染。
- 后期：亮部提取（阈值 5.00、拐点 0.60）→ 5 级降采样与升采样泛光 → 16 次采样径向光条（密度 0.62、衰减 0.94）→ 合成。合成含 ACES 色调映射（曝光 0.40）、径向色散、速度径向模糊、暗角 0.34、胶片颗粒 0.006，最后 1/2.2 gamma。
- 阴影：正交阴影相机跟随雪球，正交半径 130、太阳距离 560、far 1500，阴影图 4096，3x3 PCF；地形、树、雪球都投影。查询串 q=low 时换更粗的 LOD、1024 阴影图与更低像素比。

【光照与大气】
- 太阳仰角 20 度、方位角 -20 度；太阳色 (4.6, 3.5, 2.45)，天空色 (0.17, 0.27, 0.56)，地面色 (0.08, 0.10, 0.14)。
- 天空用 Rayleigh/Mie 单次散射（地球半径 6360000、大气半径 6420000、BETA_R = (5.8e-6, 13.5e-6, 33.1e-6)、BETA_M 21e-6、标高 8000 与 1200），10 步视线乘 4 步光线，烘焙进 512x256 equirect 查找表，只算一次。
- 云海：视线低于地平线时按云顶高度场步进 24 步求交，远距离降噪、交点插值；云顶高度 = -0.36*z - 520。
- 雾：指数雾，密度 0.00009，雾基准高度 = 雪球高度 - 260；远山按 0.00015 空气透视系数向雾色漂移。
- 雪面 albedo (0.800, 0.838, 0.910)，岩石 (0.075, 0.070, 0.066) 按坡度混合；雪面叠加解析法线风成雪纹，粗糙度冰壳处 0.16、岩石处 0.78。
- 粒子：环境飘雪 700 个雪点（风速 (-1.6, -0.55, 0.9)，随相机包裹）；雪雾池上限 900，寿命 0.7 到 1.8 秒，重力 11。雪槽最多 230 段，淡出 14.0 秒。

【玩法：滚雪球】
- 初始半径 0.45，增长 r = min(3.6, r + speed*dt*0.0022)；球心高度 = 地面高度 + r*0.92。
- 纵向 v.z = clamp(v.z + (9.8*0.36 + stick*9 - v.z*0.13)*dt, 7, 34)；横向 v.x += -steer*55*dt 后乘 exp(-1.7*dt)，再减 14 倍横向坡度梯度。
- 横向超出雪沟半宽加 9 米时夹回，v.x 反弹到 -0.3 倍。
- 撞树：判定圈 0.6 + r*0.8；撞上后 v.x 反弹到 13、v.z 乘 0.55、半径缩到 0.72 倍、1.2 秒无敌，并喷雪雾。
- 计分：pts 每秒累加 speed*dt*r，HUD 显示取整分数；speed01 = clamp((speed-12)/26, 0, 1) 驱动视场角与后期强度。
- 相机跟在球后，俯角约 15 度，fov 从 60 随 speed01 增到 74，抖动按 pow(0.02, dt) 衰减。

【交互】
- 按住不放：steer = clamp((x - x0)/90, -1, 1)，stick = clamp((y0 - y)/78, -1, 1)，向上滑为正，松手回中。
- 键盘：ArrowUp 或 W 每秒 2.2 拉满 stick，ArrowDown 或 S 每秒 2.2 反向，ArrowLeft 或 A 与 ArrowRight 或 D 每秒 2.4 改 steer；松键后按 exp(-dt/0.55) 衰减回中。键盘只作桌面测试。
- 单帧步长上限 0.05 秒，掉帧不追赶。

【HUD 与启动】
右上角竖排：大号速度（km/h 取整）加单位小字、一条 1px 分隔线、两行小字——「雪球直径」（2r，m，一位小数）与「得分」（千分位）；原设计的「离地高度」一行改成球径，「连击」一行直接隐藏。启动先盖渐变遮罩，生成完毕后淡出；底部提示「左右滑动 控制滚向 · 上下滑动 加速 / 减速」，5.2 秒后淡出。

【对外只读状态】
window.__game 提供 S.pos、S.vel、S.speed、S.heading、S.r、S.pts、S.dist、S.stick、S.steer、S.airborne、score、combo、crashT、quality、renderScale，全部只读。

【交付前自查，逐条确认】
1. 双击就能玩：没有按钮，滑动手指即可转向与加速。
2. 高度场 JS 与 GLSL 各写一遍且逐行一致，抽查采样点高度相同。
3. 三层 LOD 的步距、半边长、y 偏移按上面写，粗网格在细网格范围内必须 discard。
4. 雪球从 0.45 长到 3.6，速度稳定在 7 到 34 米/秒之间，不会无限加速。
5. 撞树会被弹开并短暂无敌，不卡住也不原地打转。
6. HUD 三行数字都更新，连击行确实不显示。
7. 相机不穿地，视场角随速度变化，抖动快速衰减。
8. 手机上单指滑动不触发页面滚动，画面不拉伸。
9. 控制台无报错，prefers-reduced-motion 下不再抖动。
10. 全文搜不到任何 http(s) 外链。
```

## English prompt

```text
Build a single-file HTML work: an endless downhill run. A snowball grows as it rolls down a procedural alpine snow gully on a ridge that never stops falling, at golden hour with the sun behind. Everything - ridge, snow, sky, cloud sea, trees, light - is computed in code: no image, model or audio file. Output exactly one index.html (HTML plus inlined CSS plus inlined JS). No explanation, just the code.

[HARD CONSTRAINTS]
1. One file, zero dependencies: no library, CDN or build step.
2. Zero assets: no image, font, model or audio file.
3. Mobile: full-viewport canvas, touch-action: none, viewport-fit=cover, re-resolve on resize.
4. Honour prefers-reduced-motion: reduce - no camera shake, no radial speed blur.
5. No network, no external data, no localStorage.
6. No buttons anywhere: gestures and keyboard only.

[MODULES - merge into one file or keep the split]
Nine modules, in this order: 00-core, 10-shaders-core, 20-shaders-scene, 30-shaders-post, 40-engine, 45-engine-fx, 50-hd, 55-physics, 60-game. They cover the maths and height field, the mirrored GLSL field plus lighting and atmosphere, the scene shaders, the post chain, the renderer with terrain LOD and shadows, the ball and particles, the quality patches, the rolling physics and HUD, and the game loop. Namespace window.CR.

[TERRAIN FIELD - in JS and in GLSL, line for line]
centre(z) = 34*sin(z/150) + 14*sin(z/57+1.7)
width(z) = 22 + 6*sin(z/93)
height(x,z) = -0.36*z + 5*min(dx*dx/(W*W),1) + pnoise(x*0.045,z*0.045)*0.7
 + (dx>0 ? 1 : 0.55) * (d*0.25 + 45*smoothstep(0,55,d))
 + smoothstep(0,45,d) * (ridged(x*0.012,z*0.012,4)*42 - 18)
 + smoothstep(60,420,d) * ridged(x*0.0022,z*0.0022,5) * 260
 - smoothstep(700,2600,d) * 1500
dx = x - centre(z); d = max(|dx| - W, 0).

[PIPELINE]
Camera fov 62. Three LOD rings follow the ball, xz-only grids, height in the vertex shader: spacing 2.5 / 10.0 / 96.0, half size 76 / 420 / 7000, y bias 0.00 / 0.50 / 1.40; coarse rings discard inside the fine one. HDR HalfFloat, 4x MSAA. Post: bright threshold 5.00 knee 0.60, 5-level bloom, 16-sample god rays density 0.62, ACES exposure 0.40, chromatic split, speed blur, vignette 0.34, grain 0.006. Shadow: ortho light camera on the ball, radius 130, distance 560, map 4096, 3x3 PCF. Sun elevation 20 degrees, azimuth -20 degrees; Rayleigh/Mie sky baked once into a 512x256 equirect LUT. Cloud sea below the course, deck at -520. Fog exponential, density 0.00009, reference height ball height - 260.

[GAMEPLAY]
Radius starts 0.45, grows to 3.6 (r = min(3.6, r + speed*dt*0.0022)), centre rides 0.92 above ground. v.z = clamp(v.z + (9.8*0.36 + stick*9 - v.z*0.13)*dt, 7, 34). v.x += -steer*55*dt, damped by exp(-1.7*dt). Leaving the gully clamps back with v.x reflected to -0.3. A tree (radius 0.6 + r*0.8) bounces v.x to 13, scales v.z by 0.55, shrinks the ball to 0.72x, 1.2 s immunity. Score accumulates speed*dt*r; speed01 = clamp((speed-12)/26, 0, 1) drives fov and post. Camera trails 15 degrees down, fov 60 to 74, shake decaying as pow(0.02, dt).

[INPUT]
Hold to steer: steer = clamp((x - x0)/90, -1, 1); stick = clamp((y0 - y)/78, -1, 1), up positive. Keys: ArrowUp/W push stick at 2.2 per second, ArrowDown/S reverse, ArrowLeft/A and ArrowRight/D steer at 2.4 per second; released input decays as exp(-dt/0.55). Frame step clamped to 0.05 s.

[HUD AND STATE]
Top right: speed km/h, a 1px rule, ball diameter (2r metres, one decimal) and score; no combo row. window.__game exposes S.pos, S.vel, S.speed, S.heading, S.r, S.pts, S.dist, S.stick, S.steer, score, quality, renderScale.

[SELF-CHECK]
1. No buttons; drag steers.
2. JS and GLSL fields agree.
3. Rings use the given spacing, half size, y bias; coarse rings discard inside the fine one.
4. The ball grows 0.45 to 3.6, speed 7 to 34.
5. Tree hits bounce off with 1.2 s immunity.
6. HUD updates, no combo row.
7. The camera never clips the ground.
8. One-finger drag on a phone, no page scroll.
9. Console clean; reduced motion stops the shake.
10. No http(s) link in the file.
```

## 复刻件会跟原作有哪些差别

复刻件按提示词规格重做；渲染器、字体与手感细节可能与原作有出入。

## 验收清单

照提示词末尾那份自查清单过一遍。复刻件与原作**不会逐像素相同**——渲染器、字体、
浏览器的实现，以及 AI 对「同样手感」的理解，都会有差别；但几何、音高、时间常量
这些硬指标应该对得上。

## 这份提示词是怎么维护的

- 唯一真源：`prompt.zh.txt` 与 `prompt.en.txt`（纯文本，可直接复制）。
- 规格清单：`spec.json`，列出提示词里写死的每一个常量，自动检查会拿它跟源码对账。
- 生成物：`prompt.js`（机器可读）、本文件、宫水.com 详情面板「复制提示词」按钮用的
  `prompts/cloud-ridge-descent.json`。
- 改完提示词后运行 `python3 scripts/build_prompt.py` 重新生成，再跑 `python3 scripts/check_prompts.py` 对账。

## 出处

原作：云脊滑降 · Cloud Ridge Descent，宫水.com 出品，MIT 许可。
这份提示词由原作源码反推写成，规格数字与源码一一对应。
