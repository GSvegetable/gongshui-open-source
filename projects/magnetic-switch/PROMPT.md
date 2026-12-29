# AI 提示词 · 磁吸 · Magnetic Switch

复制下面这段提示词，发给任何一个会写代码的 AI，它就会给你一件**规格与原作对齐**的作品：
同一个网格、同样的音高、同样的时间常量、同样的手感。

- 在线体验：<https://gsvegetable.github.io/gongshui-open-source/magnetic-switch/>
- 源码：<https://github.com/GSvegetable/gongshui-open-source/tree/main/projects/magnetic-switch>
- 许可：MIT（提示词随作品同许可发布）

## 怎么用

1. 复制整段提示词（一个代码块就是一整段，别拆开）。
2. 粘给你的 AI。如果它还没动手，就直接说「按这段提示词做，输出完整文件」。
3. 拿到产物自己打开跑一遍，对照提示词末尾的自查清单验收。

提示词里的数字不是估的，是从原作源码里逐条抠出来的：几何尺寸、配色色号、
音高与泛音权重、时间常量、交互键位，全部写死。只输出一个完整的 index.html（WebGL2 + 内联着色器 + 内联 JS）

## 中文提示词

```text
请写一个单文件 HTML 网页：六块带磁极的果冻方块，磁荷模型把它们两两吸在一起，撞上时接触面被压出凹坑，松手后整块果冻晃两下再弹回原形。这是一版用原生 WebGL 手写的软体物理作品：磁荷是库仑式的点电荷，刚体碰撞是法向冲量加库仑摩擦，果冻的「软」来自比力、接触凹坑和弹簧-阻尼三件事叠在一起。

只输出一个完整的 index.html（HTML + 内联 CSS + 内联 JS 全塞进这一个文件）。不要解释，直接给代码。

【硬约束，违反任意一条即算不合格】
1. 单文件零依赖：不引入任何 JS/CSS 库，不用 CDN，不用构建工具。HTML + CSS + JS 全内联。
2. 零素材：不加载任何图片、模型、字体、音频文件；所有几何与纹理都在运行时生成。
3. 自己写渲染：不用 3D 库，用原生 WebGL 上下文，着色器用 GLSL ES 1.00 内联在字符串里（取 'webgl' 上下文即可；若改取 'webgl2' 上下文，着色器必须整体改写成 GLSL ES 3.00，attribute 改 in/out，texture2D 改 texture）。
4. 果冻质感：半透明外壳、看得见内部的红蓝磁铁、折射与吸收；不要卡通描边、不要半透明方块贴图。
5. 移动端可用：canvas 铺满视口并设 touch-action: none；用 pointer 事件；viewport 带 viewport-fit=cover；底部提示文字留出安全区。
6. 尊重 prefers-reduced-motion: reduce：命中时不要给果冻额外的自发抖动（交互造成的形变照常）。
7. 不联网、不读外部数据。

【场景与相机】
- 画布铺满视口，像素尺寸 = CSS 尺寸 × min(devicePixelRatio, 2)。
- 背景：径向渐变，中心 #2a2d33 过渡到边缘 #0d0e11。
- 相机是手写的透视：ca = 1/hypot(1, .45)，sa = .45 * ca，focal = 1/tan(PI/12)（垂直视角 30 度），相机眼点 (0, ca * dist, sa * dist)，看向场景前方；dist = max((竖屏 ? 2.25 : 4) * focal / aspect, (竖屏 ? 4.2 : 2.8) * focal)。
- 指针射线由 NDC 反算，拾取时对每块方块做局部 AABB 相交测试（半边长 .55）。

【方块与磁铁】
- 六块果冻，每块是一个圆角立方体：圆角半径 .18，网格沿每个圆角切 5 段；顶点由「内框点 + 归一化外偏移 × .18」生成。
- 每块果冻里封一枚长方体磁铁，半边长 .34，两端分别是红极（N，法向局部 x 大于 .5，颜色 (0.90, 0.19, 0.14)）与蓝极（S，局部 x 小于 -.5，颜色 (0.15, 0.34, 0.86)），侧壁是中性灰 (0.28, 0.29, 0.34)。磁铁是不透明的，先画进场景贴图。
- 六块果冻各有一种颜色与吸收系数：橙 (1.00, 0.55, 0.18)、草莓 (1.00, 0.34, 0.44)、青柠 (0.52, 0.92, 0.36)、蓝莓 (0.36, 0.66, 1.00)、葡萄 (0.74, 0.48, 1.00)、柠檬 (1.00, 0.86, 0.34)；吸收系数 absorb = (1 - 色分量) * 1.7 + 0.10。
- 初始摆放：竖屏时 x 交替 ±1.2、z 按 (floor(i/2) - 1) * 2.5；横屏时 x = (i % 3 - 1) * 2.5、z 前三块 -1.2 后三块 1.2；y 都是 .5；初始朝向是 [0, 0, 1, 2, 0, 3] 乘 PI/4。

【磁荷模型（和金属版一字不差）】
- 每块方块的 ±X 两个面上各有 9 个磁荷，位置 [s * .41, u / 3, v / 3]（s 取 1 与 -1，u 与 v 取 -1、0、1），共 18 个。
- 每帧把 18 个磁荷变换到世界坐标，再对 6 块方块两两组合、每对 18 × 18 个磁荷两两求力：
  k = -.7 * qa * qb / (r2 * sqrt(r2))，其中 r2 = 距离平方 + .0144（软化项，避免近距离爆掉）；力沿连线方向，同时给两体加上力矩。

【刚体与碰撞冲量】
- 重力 [0, -25, 0]；物理步长 DT = 1 / 480，一帧最多补 1/30 秒。
- 角速度对线速度的影响按 inv = 1 + 6 * dot(cross(r, n), cross(r, n)) 折算，角冲量乘 6。
- 方块对撞：包围球距离大于 1.74 直接跳过；否则用 26 个表面采样点（3 × 3 × 3 去中心）互相测试，接触法线取局部最小穿透轴。恢复系数 .45（仅当法向速度低于 -1.5 时生效）、摩擦系数 .25、穿透修正系数 .08。
- 与地面、墙面、顶棚碰撞：恢复系数 .3、摩擦系数 .65、穿透修正系数 .15，留 .002 的容差。
- 积分：线速度乘 (1 - 0.05 * DT)，角速度乘 (1 - 0.15 * DT)，速度上限 30，四元数按角速度积分并归一化。

【果冻形变：四件事叠起来】
1. 比力：每帧算出加速度，扣掉重力后剩下的就是接触力与磁力，沿方块的局部轴把方块拉长或压扁；形变目标 target = -0.015 * 局部比力 + 碰撞累计压缩量，压缩量每帧按 (1 - 0.8 * dt) 衰减。
2. 弹簧-阻尼：每个局部轴一个独立子系统，刚度 95、阻尼 2.7，位移钳制在 ±0.42。形变会过冲、来回晃两下才停。
3. 接触凹坑：碰撞冲量按高斯衰减分配到接触点附近的顶点，压出真的凹下去的一块而不是整块方块平移。凹坑幅度 = min(|冲量| * 0.012, 0.40)，中心取接触点的局部坐标，深度方向偏移量为局部法线乘 幅度 * 0.75，凹坑高斯半径 0.34，寿命每帧衰减 1.6（撞上时置 1）。
4. 二级摆动：另有一套刚度 130、阻尼 4.2 的子系统，比主体落后半拍，碰撞同时给两个方向相反的初始角速度（幅度 * 12），位移钳制在 ±0.34。

【形变怎么作用到顶点上】
- 顶点着色器里 q = uDef * p（uDef 是 3 × 3 的形变矩阵），再叠加凹坑偏移 uDent * exp(-dot(dd, dd) / uDentR^2)（dd = p - 凹坑中心）和摆动偏移 uJig * (0.5 + 0.8 * (p.y + 0.5))，最后世界坐标 = R * q + T。
- 法线用逆转置矩阵修正：N = normalize(R * (uInvT * n))，所以压扁之后的高光仍然正确。
- 形变矩阵由三个局部轴的缩放合成：每轴 1 + v，且 r0 混入 0.14 * v0 的剪切；乘积小于 1 时把差值 (1 - 乘积) / 2 均摊到第二、第三轴上，保证体积不掉。

【两趟渲染】
- 第一趟渲染到一张离屏纹理（RGBA 纹理 + DEPTH_COMPONENT16 深度缓冲，大小跟画布一致）：先画背景渐变，再画每块果冻的接触阴影（一个随高度缩放的贴地四边形，阴影中心叠加果冻自身颜色的彩光），最后画不透明的内部磁铁。
- 第二趟画到默认帧缓冲：先把第一趟的纹理铺满屏幕，再按到相机的距离从远到近画果冻。每块先画背面（剔除正面、加色混合，做出「里面有光」的底），再画正面（剔除背面、正常混合、alpha 0.88）。

【果冻正面的着色】
- 菲涅耳 fres = 0.04 + 0.96 * pow(1 - ndv, 5)。
- 折射：折射率 1.34（取 1.0 / 1.34），全反射时退回反射。用折射方向在局部坐标里求与盒子的交点，得到出射点与行程 tExit（钳制在 0.06 到 1.8），再把出射点投影回屏幕去采样场景贴图。
- 色散：红绿蓝三通道分别沿折射方向的 xy 偏移 0.07、再沿法线的 xy 偏移 0.004 后采样，采样坐标钳制在 0.01 到 0.99。
- 吸收：比尔-朗伯，trans = exp(-absorb * tExit * 1.25)，越厚越暗越偏色。
- 体积散射：wrap = max((dot(n, l1) + 0.62) / 1.62, 0)，scatter = tint * (0.18 + 0.50 * wrap) + tint * 0.18 * wrap2。
- 合成：body = 折射色 * 1.55 + 散射 * (0.30 + 0.56 * thin)（thin = 1 - clamp(tExit, 0, 1) * 0.60），再叠 tint * pow(ndv, 2.2) * 0.22；最后按 fres * 0.92 混入环境反射。
- 高光：两盏灯，半高光 pow(..., 170) * 2.9 加 pow(..., 22) * 0.20，另一盏 pow(..., 90) * 0.85；掠射角再补一层 tint * pow(1 - ndv, 4) * 0.58 的透亮边。

【交互】
- 拖动：按住任意方块把它拎起来。拖动用一根弹簧：F = (目标点 - 当前点) * 300 - 接触点速度 * 25，力上限 600。
- 判定「拖」与「点」：按下后位移超过 8 像素、或按住超过 220 毫秒，就算拖动；否则抬手时算轻点。
- 轻点：给方块一记向上的冲量，v += (随机 ±2, 11, 随机 ±2)，角速度 = (随机 ±10, 随机 ±4, 随机 ±10)，同时给摆动系统一记 (随机 ±1.4, 0.6, 随机 ±1.4)。
- 倾斜手机：读 devicemotion 的 accelerationIncludingGravity，按屏幕方向旋转后换算成重力方向，换算时加速度乘 25 / 9.81；首次读到的握持姿势当作水平基准；重力大小上限 90。桌面端没有陀螺仪时保持默认重力。

【声音】
- 撞击时发声：法向速度低于 -2 才触发；同一时间至少间隔 50 毫秒。
- 三个正弦分音：180 Hz 持续 .08 秒、2150 Hz 持续 .16 秒、3420 Hz 持续 .12 秒；音量 = min(力度 / 12, 1) * (低于 500 Hz 取 .25，否则取 .08) + .001，指数衰减到 0.001。
- 同时调用 navigator.vibrate，时长 min(25, round(力度 * 3)) 毫秒。
- 第一次点击时才创建 AudioContext 并 resume。

【状态与存储】
- 不做任何本地存储，不需要 localStorage。
- 对外不暴露全局状态对象；只支持宿主命令：收到 gongshui:work:command 时按 id 处理 reset（所有方块回到初始位姿、形变归零）、gather（朝中点 [0, 2.2, 0] 加速收拢）、scatter（反向散开）、poke（戳第一块，给它一记向上的速度并让摆动系统晃一下）。

【交付前自查，逐条确认】
1. 打开就是六块彩色果冻在深色背景上互相吸引，慢慢聚成一堆。
2. 每块果冻半透明，能看见里面的红蓝磁铁，并随转动改变朝向。
3. 撞到一起时接触面真的凹下去，而不是整块方块平移。
4. 松手后果冻会过冲、来回晃两下再停。
5. 拖动能把方块拎起来，轻点能把方块抛起来。
6. 倾斜手机（需授权）时整堆方块朝新的下方滚。
7. 撞击有清脆的金属声并伴随轻微震动。
8. 手机上单指拖动页面不滚动，底部提示文字不被安全区挡住。
9. 浏览器控制台没有报错，页面不联网。
10. 全文搜不到任何 http(s) 外链。
```

## English prompt

```text
Build a single-file HTML page: six magnetised jelly cubes that pull each other together, get dented where they touch, and wobble twice before springing back. Write the soft-body physics by hand in raw WebGL: the magnets are point charges with a Coulomb law, collisions are normal impulses plus Coulomb friction, and the softness of the jelly comes from three things stacked together - specific force, contact dents and a spring-damper per axis.

Output exactly one complete index.html (HTML plus inlined CSS plus inlined JS in that one file). No explanation, just the code.

[HARD CONSTRAINTS - any violation fails]
1. One file, zero dependencies: no JS or CSS libraries, no CDN, no build step. HTML, CSS and JS all inline.
2. Zero assets: no image, model, font or audio file. All geometry and textures are generated at runtime.
3. Write the renderer yourself: no 3D library, use a raw WebGL context with GLSL ES 1.00 shaders inlined as strings (a 'webgl' context is enough; if you take a 'webgl2' context instead, rewrite every shader in GLSL ES 3.00, attribute to in/out and texture2D to texture).
4. Jelly look: translucent shell, a visible red and blue magnet inside, refraction and absorption; no cartoon outlines, no translucent cube sprite.
5. Mobile-ready: canvas fills the viewport with touch-action: none, use pointer events, viewport with viewport-fit=cover, and keep the bottom hint clear of the safe area.
6. Respect prefers-reduced-motion: reduce: no extra idle wobble for the jelly (deformation caused by interaction still happens).
7. No network, no external data.

[SCENE AND CAMERA]
- The canvas fills the viewport, its bitmap size is the CSS size times min(devicePixelRatio, 2).
- Background: radial gradient, centre #2a2d33 to edge #0d0e11.
- Hand-written perspective camera: ca = 1/hypot(1, .45), sa = .45 * ca, focal = 1/tan(PI/12) (30 degrees vertical), eye at (0, ca * dist, sa * dist) looking down the scene; dist = max((portrait ? 2.25 : 4) * focal / aspect, (portrait ? 4.2 : 2.8) * focal).
- Pointer rays are unprojected from NDC; picking intersects each cube's local AABB with half extent .55.

[CUBES AND MAGNETS]
- Six jelly cubes, each a rounded box: corner radius .18, the mesh cuts 5 segments along every corner; a vertex is the inner box point plus the normalised outward offset times .18.
- Inside each cube sits a bar magnet with half extent .34: the red pole (N, local x above .5, colour (0.90, 0.19, 0.14)) and the blue pole (S, local x below -.5, colour (0.15, 0.34, 0.86)), the sides neutral grey (0.28, 0.29, 0.34). The magnet is opaque and is drawn into the scene texture first.
- Six colours and absorptions: orange (1.00, 0.55, 0.18), strawberry (1.00, 0.34, 0.44), lime (0.52, 0.92, 0.36), blueberry (0.36, 0.66, 1.00), grape (0.74, 0.48, 1.00), lemon (1.00, 0.86, 0.34); absorb = (1 - channel) * 1.7 + 0.10.
- Initial layout: in portrait x alternates ±1.2 and z = (floor(i/2) - 1) * 2.5; in landscape x = (i % 3 - 1) * 2.5 and z is -1.2 for the first three and 1.2 for the last three; y is .5 for all; initial orientation is [0, 0, 1, 2, 0, 3] times PI/4.

[MAGNETIC CHARGES (unchanged from the metal edition)]
- Each cube carries 9 charges on each of its ±X faces, at [s * .41, u / 3, v / 3] with s in 1 and -1 and u, v in -1, 0, 1: 18 charges.
- Every frame the 18 charges are moved to world space, then every pair of cubes and every 18 x 18 pair of charges is summed:
  k = -.7 * qa * qb / (r2 * sqrt(r2)) with r2 = distance squared + .0144 (a softening term so near contact does not explode); the force acts along the line and both bodies get the matching torque.

[RIGID BODY AND COLLISION IMPULSES]
- Gravity [0, -25, 0]; physics step DT = 1 / 480, a frame catches up at most 1/30 second.
- Angular effect is folded in with inv = 1 + 6 * dot(cross(r, n), cross(r, n)), and angular impulses are multiplied by 6.
- Cube against cube: skip when the bounding spheres are farther than 1.74; otherwise test 26 surface samples (3 x 3 x 3 without the centre) against the other cube in local space and take the axis of least penetration as the normal. Restitution .45 (only when the normal speed is below -1.5), friction .25, penetration correction factor .08.
- Against floor, walls and ceiling: restitution .3, friction .65, penetration correction factor .15, with a slop of .002.
- Integration: linear velocity times (1 - 0.05 * DT), angular velocity times (1 - 0.15 * DT), speed cap 30, quaternion integrated from angular velocity and normalised.

[JELLY DEFORMATION: FOUR STACKED EFFECTS]
1. Specific force: compute the acceleration each frame, subtract gravity and what is left is contact and magnetic force, stretching or squashing the cube along its local axes; the target is target = -0.015 * local specific force + accumulated collision squash, and the squash decays by (1 - 0.8 * dt) per frame.
2. Spring-damper: one independent subsystem per local axis, stiffness 95, damping 2.7, displacement clamped to ±0.42. The deformation overshoots and rocks twice before it settles.
3. Contact dents: the collision impulse is spread onto the vertices around the contact point with a gaussian falloff, pushing a real hollow into the surface instead of sliding the whole cube. Dent amount = min(|impulse| * 0.012, 0.40), centre at the local contact point, offset along the local normal by amount * 0.75, gaussian radius 0.34, life set to 1 on impact and decayed by 1.6 per frame.
4. Second-order wobble: a second subsystem with stiffness 130 and damping 4.2 lags half a beat behind the body; a collision also gives the two bodies opposite initial wobble velocities (amount * 12), clamped to ±0.34.

[HOW THE DEFORMATION REACHES THE VERTICES]
- In the vertex shader q = uDef * p (uDef is the 3 x 3 deformation matrix), then add the dent offset uDent * exp(-dot(dd, dd) / uDentR^2) with dd = p - dent centre, and the wobble offset uJig * (0.5 + 0.8 * (p.y + 0.5)); the world position is R * q + T.
- Normals use the inverse transpose: N = normalize(R * (uInvT * n)), so the highlight stays correct after squashing.
- The matrix is composed from the three axis scales: each axis 1 + v, with 0.14 * v0 shear mixed into the first row; when the product is below 1 the difference (1 - product) / 2 is spread over the second and third axes so the volume does not shrink.

[TWO PASS RENDERING]
- Pass one renders into an offscreen texture (RGBA texture plus a DEPTH_COMPONENT16 depth buffer, sized to the canvas): the background gradient, then a contact shadow per cube (a ground quad that scales with height, its core tinted with the cube's own colour), then the opaque inner magnets.
- Pass two renders to the default framebuffer: first blit the pass one texture over the screen, then draw the jelly back to front by distance to the camera. Each cube is drawn twice, back faces first (cull front, additive blend, the "light inside" base), then front faces (cull back, normal blend, alpha 0.88).

[SHADING THE JELLY FRONT FACE]
- Fresnel fres = 0.04 + 0.96 * pow(1 - ndv, 5).
- Refraction: index of refraction 1.34 (use 1.0 / 1.34), fall back to reflection on total internal reflection. In local coordinates intersect the refracted ray with the box to get the exit point and the path length tExit (clamped 0.06 to 1.8), then project the exit point back to the screen and sample the scene texture.
- Dispersion: the red, green and blue channels sample with an xy offset of 0.07 along the refracted direction plus 0.004 along the normal, uv clamped 0.01 to 0.99.
- Absorption: Beer-Lambert, trans = exp(-absorb * tExit * 1.25), thicker reads darker and more tinted.
- Volume scattering: wrap = max((dot(n, l1) + 0.62) / 1.62, 0), scatter = tint * (0.18 + 0.50 * wrap) + tint * 0.18 * wrap2.
- Composite: body = refracted * 1.55 + scatter * (0.30 + 0.56 * thin) with thin = 1 - clamp(tExit, 0, 1) * 0.60, plus tint * pow(ndv, 2.2) * 0.22; then mix in the environment reflection by fres * 0.92.
- Highlights: two lights, one giving pow(..., 170) * 2.9 plus pow(..., 22) * 0.20, the other pow(..., 90) * 0.85; add a translucent rim tint * pow(1 - ndv, 4) * 0.58 at grazing angles.

[INTERACTION]
- Drag: hold any cube and carry it. The drag is a spring: F = (target - current) * 300 - contact point velocity * 25, force capped at 600.
- Telling drag from tap: the press becomes a drag once it moves more than 8 pixels or after 220 milliseconds; otherwise releasing is a tap.
- Tap: give the cube an upward impulse, v += (random ±2, 11, random ±2), angular velocity = (random ±10, random ±4, random ±10), and kick the wobble system with (random ±1.4, 0.6, random ±1.4).
- Tilt the phone: read accelerationIncludingGravity from devicemotion, rotate it by the screen orientation and turn it into a gravity direction, the acceleration scaled by 25 / 9.81; the first reading is the horizontal reference; gravity magnitude is capped at 90. Without a gyroscope (desktop) keep the default gravity.

[SOUND]
- Impacts sound only when the normal speed is below -2, and never more often than every 50 milliseconds.
- Three sine partials: 180 Hz for .08 second, 2150 Hz for .16 second, 3420 Hz for .12 second; gain = min(power / 12, 1) * (.25 below 500 Hz, otherwise .08) + .001, decaying exponentially to 0.001.
- Also call navigator.vibrate for min(25, round(power * 3)) milliseconds.
- Create the AudioContext and resume it only on the first pointer down.

[STATE AND STORAGE]
- No local storage at all, no localStorage key.
- No global state object is exposed; the work only answers host commands: on gongshui:work:command act on the id - reset (every cube returns to its initial pose and its deformation clears), gather (accelerate all cubes toward the point [0, 2.2, 0]), scatter (push them apart), poke (jab the first cube with an upward velocity and a wobble).

[SELF-CHECK BEFORE DELIVERY]
1. Six coloured jelly cubes on a dark background attract each other and slowly pile up.
2. Each cube is translucent, the red and blue magnet inside is visible and turns with the cube.
3. Where two cubes touch the surface is really dented, not slid as a whole block.
4. After release the jelly overshoots, rocks twice and stops.
5. Dragging lifts a cube, tapping throws it up.
6. Tilting the phone (after permission) rolls the pile toward the new down direction.
7. Impacts play a bright metallic sound with a short vibration.
8. On a phone one finger drag does not scroll the page and the bottom hint is clear of the safe area.
9. The browser console shows no errors and the page never goes online.
10. The file contains no http(s) link.
```

## 复刻件会跟原作有哪些差别

复刻件只做当前版 3.0 果冻版（磁荷模型与刚体冲量沿用 2.0 金属版，只换身体）；2.0 金属版在 index.html，是站点默认页。复刻件不含宫水.com 的嵌入暂停协议与宿主按钮桥，只有 reset / gather / scatter / poke 四个动作命令。

## 验收清单

照提示词末尾那份自查清单过一遍。复刻件与原作**不会逐像素相同**——渲染器、字体、
浏览器的实现，以及 AI 对「同样手感」的理解，都会有差别；但几何、音高、时间常量
这些硬指标应该对得上。

## 这份提示词是怎么维护的

- 唯一真源：`prompt.zh.txt` 与 `prompt.en.txt`（纯文本，可直接复制）。
- 规格清单：`spec.json`，列出提示词里写死的每一个常量，自动检查会拿它跟源码对账。
- 生成物：`prompt.js`（机器可读）、本文件、宫水.com 详情面板「复制提示词」按钮用的
  `prompts/magnetic-switch.json`。
- 改完提示词后运行 `python3 scripts/build_prompt.py` 重新生成，再跑 `python3 scripts/check_prompts.py` 对账。

## 出处

原作：磁吸 · Magnetic Switch，宫水.com 出品，MIT 许可。
这份提示词由原作源码反推写成，规格数字与源码一一对应。
