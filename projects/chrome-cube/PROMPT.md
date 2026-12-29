# AI 提示词 · 铬立方 · Chrome Cube

复制下面这段提示词，发给任何一个会写代码的 AI，它就会给你一件**规格与原作对齐**的作品：
同一个网格、同样的音高、同样的时间常量、同样的手感。

- 在线体验：<https://gsvegetable.github.io/gongshui-open-source/chrome-cube/>
- 源码：<https://github.com/GSvegetable/gongshui-open-source/tree/main/projects/chrome-cube>
- 许可：MIT（提示词随作品同许可发布）

## 怎么用

1. 复制整段提示词（一个代码块就是一整段，别拆开）。
2. 粘给你的 AI。如果它还没动手，就直接说「按这段提示词做，输出完整文件」。
3. 拿到产物自己打开跑一遍，对照提示词末尾的自查清单验收。

提示词里的数字不是估的，是从原作源码里逐条抠出来的：几何尺寸、配色色号、
音高与泛音权重、时间常量、交互键位，全部写死。只输出一个完整的 index.html（HTML + 内联 CSS + 内联 JS 全部塞进这一个文件）

## 中文提示词

```text
请写一个单文件 HTML 网页：一块实时反射的铬立方体（chrome cube）。立方体不是普通 BoxGeometry，而是用「超椭球 + 域扭曲噪声 + 一道流动折痕」的半径函数把表面推出来的软边方块，法线用有限差分解析求出，所以镜面反射完全平滑、没有一点颗粒。周围是程序生成的摄影棚环境：顶部大柔光箱、两条条形灯、前后补光、黑旗挡板、渐变背景幕与带地平线的地板，方块下方还有一层随距离渐隐的地面倒影和接触阴影。

只输出一个完整的 index.html（HTML + 内联 CSS + 内联 JS 全塞进这一个文件）。不要解释，直接给代码。

【硬约束，违反任意一条即算不合格】
1. 单文件：除 3D 库外全部内联。3D 库用仓库自带的 three.js r128，从相对路径加载离线副本（如 vendor/three.min.js），不要写网址、不要连 CDN、不要构建工具。
2. 零素材：不加载任何图片、模型、字体、音频；环境贴图与阴影贴图都用运行时 canvas 生成。页面底噪若要加，用内联的 SVG feTurbulence data URI（内联，不算外链）。
3. 写实风：PBR 金属（metalness 1、roughness 0.025）、ACES 色调映射、真实环境反射；不要卡通描边、不要假高光贴图。
4. 移动端：canvas 用 pointer 事件并设 touch-action: none，光标 grab / grabbing；viewport 带 viewport-fit=cover。
5. 尊重 prefers-reduced-motion: reduce：命中时不要自动自转（把自转速度置 0，其余交互保留）。
6. 不联网、不读外部数据；本作品不需要保存任何状态。

【渲染器与相机】
- WebGLRenderer({antialias:true, alpha:true})；setPixelRatio 取 min(devicePixelRatio, 2)；outputEncoding = sRGBEncoding；toneMapping = ACESFilmicToneMapping；toneMappingExposure = 1.05。
- PerspectiveCamera(26, 1, 0.1, 100)；相机位置 (0, 0.7, 9 * Math.max(1, 0.9 / aspect))，看向 (0, -0.1, 0)；窗口尺寸变化时重算。

【摄影棚环境：用 PMREMGenerator.fromScene 生成 envMap】
- 背景幕：canvas 16 × 512 的竖直渐变，色标 0.00 #d4d7dd、0.42 #aeb1b8、0.50 #9a9da4、0.56 #6e7178、1.00 #41434a，贴在半径 60 的球体内侧（BackSide）。
- 地板：canvas 256 × 256 的径向渐变 #8e9096 → #767980 → #5d6067，贴在半径 40 的圆盘上，置于 y = -1.0，专门在倒影里造出地平线。
- 灯板（平面、双面、颜色 = 白色乘以亮度系数、全部 lookAt 原点）：顶部大柔光箱 (-3, 8, 3)，9 × 5，系数 5；左侧条灯 (-8, 2, -2)，1.2 × 9，系数 14；右侧条灯 (8, 3, -3)，1.0 × 10，系数 10；正面柔补 (6, 1, 7)，3 × 6，系数 1.6；后方轮廓光 (0, 6, -8)，12 × 2，系数 3。
- 黑旗挡板（系数 0）：(7, 0, 2) 2 × 10、(4, 1, 8) 2.5 × 9、(-4, -0.5, 9) 1.5 × 8。系数大于 1 的灯板就是真正的高光 HDR 区域，铬面靠它们拉出高光条。

【软方块几何】
- 先建 BoxGeometry(2, 2, 2, 64, 64, 64) 作为参数域，每个顶点归一化成方向 w，再沿 w 求半径得到表面点。
- 基础形状是 n = 8 的超椭球：base = (x^8 + y^8 + z^8)^(-0.125)。
- 域扭曲 Perlin 噪声：置换表用种子 1337 的线性同余发生器打乱，渐隐函数 fade(t) = t*t*t*(t*(t*6-15)+10)；取样点 p = w*1.25 + (3.1, 1.7, 5.3)，先用 3 个噪声采样做 warp，warp 幅度 0.9；位移 d = 0.20*noise(p') + 0.05*noise(p'*2.1 + 偏移)。
- 每个面中心压一个浅碟：d -= 0.09 * (x^8*x^2 + y^8*y^2 + z^8*z^2)，碟边会翻起一圈圆边。
- 一道流动折痕：法向 N = (-0.597, -0.697, 0.398)，遮罩 M = (-0.251, -0.251, 0.935)；dn = w·N - 0.05，mk = exp(-3 * (1 - w·M))；d += mk * (0.075*tanh(dn/0.17) - 0.04*exp(-(dn+0.03)^2/0.0036))，即肩部一道平滑隆起加脚下一道窄槽。
- 法线用有限差分解析求出：沿两个切向各偏移 0.0015 求表面点，叉乘归一化后写回顶点法线，反射里因此看不到任何面的接缝。

【材质】
MeshStandardMaterial({color:0xf4f5f7, metalness:1, roughness:0.025, envMap:环境贴图, envMapIntensity:1.15})。

【地面倒影与接触阴影】
- 倒影：复制一份几何体，材质改成 transparent、depthWrite = false；用 onBeforeCompile 把世界坐标高度传成 vWY，片元里 alpha *= 0.40 * exp(-dd * 1.6) * smoothstep(0, 0.05, dd)，其中 dd = -1.0 - vWY，越远越淡。整组放在 y = 2 * (-1.0) 并 scale.y = -1，renderOrder = 1。
- 接触阴影：canvas 256 × 256 的径向渐变 rgba(0,0,0,0.60) → 0.34 → 0.10 → 全透明，贴在 4.4 × 4.4 的平面上，置于 y = -1.0 + 0.005，renderOrder = 0。

【交互与动画】
- 空闲自转 AUTO = 0.16 rad/s，初始 yaw = 0.5。
- 指针移动只做悬停倾斜：tgtY = (clientX / innerWidth - 0.5) * 0.35，tgtX = (clientY / innerHeight - 0.5) * 0.3；hoverX 与 hoverY 每帧以 0.06 系数向目标靠拢。
- 拖动：yaw += dx * 0.01；甩动速度 vel = clamp(dx * 0.01 * 60, -6, 6)；上下拖动额外给 offX += dy * 0.006。
- 每帧：dt 取 min(时钟增量, 0.05)；未拖动时 yaw += vel * dt，vel 以 (1 - exp(-dt * 0.8)) 向 AUTO 回归，offX *= exp(-dt * 3)；最终 cube.rotation = (0.14 + hoverX + offX, yaw + hoverY, 0.03)，倒影同步复制这份旋转。

【交付前自查，逐条确认】
1. 打开就是一块悬在摄影棚里的铬色软方块，地面有倒影和接触阴影。
2. 表面是连续的软方块：棱角倒圆、每个面中心有浅碟、有一道流动折痕，没有硬边立方体那种直线棱。
3. 反射里能看到柔光箱、条形灯、地平线，以及黑旗挡出来的深色块。
4. 反射里没有任何网格接缝或三角面折痕（法线是解析求的）。
5. 拖动时方块跟手，松手有惯性并缓慢回到自转。
6. 鼠标在画面上移动时方块有轻微的悬停倾斜。
7. 改变窗口大小后相机距离自动调整，比例不塌。
8. 手机上能拖动旋转，页面不滚动。
9. 浏览器控制台没有报错。
10. 全文搜不到任何 http(s) 外链。
```

## English prompt

```text
Build a single-file HTML page: a real-time reflective chrome cube. The cube is not a plain BoxGeometry - its surface is pushed out by a radius function built from a superellipsoid, a domain-warped Perlin noise and one flowing fold, and its normals are solved analytically by finite difference, so the mirror-like reflection is perfectly smooth with no grain. Around it sits a procedurally generated photo studio: a big overhead softbox, two strip lights, a front fill, a rear rim, black flags, a gradient backdrop and a floor disc that puts a horizon into the reflection. Below the cube there is a distance-faded floor reflection and a contact shadow.

Output exactly one complete index.html (HTML plus inlined CSS plus inlined JS in that one file). No explanation, just the code.

[HARD CONSTRAINTS - any violation fails]
1. One file: everything inline except the 3D library, which is the repository's vendored three.js r128 loaded from a relative path such as vendor/three.min.js. No URLs, no CDN, no build step.
2. Zero assets: no image, model, font or audio file; the environment map and the shadow map are drawn on runtime canvases. If you add page grain, use an inlined SVG feTurbulence data URI (inline, not a link).
3. Realistic: PBR metal (metalness 1, roughness 0.025), ACES tone mapping, real environment reflections; no cartoon outlines, no fake highlight maps.
4. Mobile-ready: pointer events on the canvas, touch-action: none, cursor grab / grabbing, viewport with viewport-fit=cover.
5. Respect prefers-reduced-motion: reduce: no idle auto spin (zero the spin speed, keep the rest of the interaction).
6. No network, no external data, and nothing to persist.

[RENDERER AND CAMERA]
WebGLRenderer({antialias:true, alpha:true}); setPixelRatio min(devicePixelRatio, 2); outputEncoding = sRGBEncoding; toneMapping = ACESFilmicToneMapping; toneMappingExposure = 1.05.
PerspectiveCamera(26, 1, 0.1, 100); camera at (0, 0.7, 9 * Math.max(1, 0.9 / aspect)) looking at (0, -0.1, 0); recompute on resize.

[STUDIO ENVIRONMENT - envMap built with PMREMGenerator.fromScene]
- Backdrop: a 16 x 512 canvas with a vertical gradient, stops 0.00 #d4d7dd, 0.42 #aeb1b8, 0.50 #9a9da4, 0.56 #6e7178, 1.00 #41434a, mapped on the inside of a sphere of radius 60 (BackSide).
- Floor: a 256 x 256 canvas with a radial gradient #8e9096 to #767980 to #5d6067 on a disc of radius 40 placed at y = -1.0, purely to create the horizon seen in the reflection.
- Light panels (planes, DoubleSide, colour = white times a brightness factor, all lookAt the origin): overhead softbox (-3, 8, 3), 9 x 5, factor 5; left strip (-8, 2, -2), 1.2 x 9, factor 14; right strip (8, 3, -3), 1.0 x 10, factor 10; soft front fill (6, 1, 7), 3 x 6, factor 1.6; rear rim (0, 6, -8), 12 x 2, factor 3.
- Black flags (factor 0): (7, 0, 2) 2 x 10, (4, 1, 8) 2.5 x 9, (-4, -0.5, 9) 1.5 x 8. Factors above 1 are real HDR highlights; the chrome picks up their bright bars.

[SOFT CUBE GEOMETRY]
- Start from BoxGeometry(2, 2, 2, 64, 64, 64) as the parameter domain; per vertex normalise the position to a direction w and evaluate the radius along w.
- Base shape is a superellipsoid with n = 8: base = (x^8 + y^8 + z^8)^(-0.125).
- Domain-warped Perlin noise: the permutation table is shuffled with a seed 1337 linear congruential generator, fade(t) = t*t*t*(t*(t*6-15)+10); sample point p = w*1.25 + (3.1, 1.7, 5.3), warp with 3 noise samples at amplitude 0.9; displacement d = 0.20*noise(p') + 0.05*noise(p'*2.1 + offset).
- Press a shallow dish into every face centre: d -= 0.09 * (x^8*x^2 + y^8*y^2 + z^8*z^2); the rim rolls up around it.
- One flowing fold: normal N = (-0.597, -0.697, 0.398), mask M = (-0.251, -0.251, 0.935); dn = w dot N - 0.05, mk = exp(-3 * (1 - w dot M)); d += mk * (0.075*tanh(dn/0.17) - 0.04*exp(-(dn+0.03)^2/0.0036)), a smooth shoulder with a narrow groove at its foot.
- Normals are analytic: offset the surface point by 0.0015 along two tangents, cross the difference vectors, normalise and write back, so no face seam shows in the reflection.

[MATERIAL]
MeshStandardMaterial({color:0xf4f5f7, metalness:1, roughness:0.025, envMap:environment texture, envMapIntensity:1.15}).

[FLOOR REFLECTION AND CONTACT SHADOW]
- Reflection: clone the geometry, make the material transparent with depthWrite = false; in onBeforeCompile pass world height as vWY and in the fragment stage multiply alpha by 0.40 * exp(-dd * 1.6) * smoothstep(0, 0.05, dd) with dd = -1.0 - vWY, so it fades with distance. The group sits at y = 2 * (-1.0) with scale.y = -1, renderOrder = 1.
- Contact shadow: a 256 x 256 canvas with a radial gradient rgba(0,0,0,0.60) to 0.34 to 0.10 to fully transparent, on a 4.4 x 4.4 plane at y = -1.0 + 0.005, renderOrder = 0.

[INTERACTION AND ANIMATION]
- Idle spin AUTO = 0.16 rad/s, initial yaw = 0.5.
- Pointer movement only tilts on hover: tgtY = (clientX / innerWidth - 0.5) * 0.35, tgtX = (clientY / innerHeight - 0.5) * 0.3; hoverX and hoverY chase their targets with a factor of 0.06 per frame.
- Dragging: yaw += dx * 0.01; fling speed vel = clamp(dx * 0.01 * 60, -6, 6); vertical drag adds offX += dy * 0.006.
- Per frame: dt = min(clock delta, 0.05); when not dragging yaw += vel * dt, vel eases back to AUTO with (1 - exp(-dt * 0.8)), offX *= exp(-dt * 3); final cube.rotation = (0.14 + hoverX + offX, yaw + hoverY, 0.03), and the reflection copies that rotation.

[SELF-CHECK BEFORE DELIVERY]
1. A chrome soft cube floats in the studio, with a floor reflection and a contact shadow.
2. The surface is one continuous soft cube: rounded edges, a dish in every face centre, one flowing fold, no straight cube edges.
3. The reflection shows the softbox, the strip lights, the horizon and the dark shapes cut by the flags.
4. The reflection shows no grid seam or triangle facet crease (the normals are analytic).
5. Dragging follows the pointer, releasing leaves inertia that settles back into the spin.
6. Moving the pointer over the page tilts the cube slightly.
7. Resizing the window rescales the camera distance without distortion.
8. On a phone the cube can be dragged and the page does not scroll.
9. The browser console shows no errors.
10. The file contains no http(s) link.
```

## 复刻件会跟原作有哪些差别

复刻件只做当前版 V4（studio lighting + smooth surface）；原作另有 versions/v3 与 versions/v5 两版，V3 用等距环境贴图与较硬的表面，V5 是带噪点褶皱与凹陷面心的短实验版。复刻件不含宫水.com 的嵌入协议，three.js r128 由相对路径离线加载。

## 验收清单

照提示词末尾那份自查清单过一遍。复刻件与原作**不会逐像素相同**——渲染器、字体、
浏览器的实现，以及 AI 对「同样手感」的理解，都会有差别；但几何、音高、时间常量
这些硬指标应该对得上。

## 这份提示词是怎么维护的

- 唯一真源：`prompt.zh.txt` 与 `prompt.en.txt`（纯文本，可直接复制）。
- 规格清单：`spec.json`，列出提示词里写死的每一个常量，自动检查会拿它跟源码对账。
- 生成物：`prompt.js`（机器可读）、本文件、宫水.com 详情面板「复制提示词」按钮用的
  `prompts/chrome-cube.json`。
- 改完提示词后运行 `python3 scripts/build_prompt.py` 重新生成，再跑 `python3 scripts/check_prompts.py` 对账。

## 出处

原作：铬立方 · Chrome Cube，宫水.com 出品，MIT 许可。
这份提示词由原作源码反推写成，规格数字与源码一一对应。
