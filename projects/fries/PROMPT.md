# AI 提示词 · 薯条 360° · Fries 360

复制下面这段提示词，发给任何一个会写代码的 AI，它就会给你一件**规格与原作对齐**的作品：
同一个网格、同样的音高、同样的时间常量、同样的手感。

- 在线体验：<https://gsvegetable.github.io/gongshui-open-source/fries/>
- 源码：<https://github.com/GSvegetable/gongshui-open-source/tree/main/projects/fries>
- 许可：MIT（提示词随作品同许可发布）

## 怎么用

1. 复制整段提示词（一个代码块就是一整段，别拆开）。
2. 粘给你的 AI。如果它还没动手，就直接说「按这段提示词做，输出完整文件」。
3. 拿到产物自己打开跑一遍，对照提示词末尾的自查清单验收。

提示词里的数字不是估的，是从原作源码里逐条抠出来的：几何尺寸、配色色号、
音高与泛音权重、时间常量、交互键位，全部写死。只输出一个完整的 index.html（HTML + 内联 CSS + 内联 JS 全部塞进这一个文件）

## 中文提示词

```text
请写一个单文件 HTML 网页《薯条 360° · Fries 360》：一盘薯条的 360° 展示。绕着一盘薯条转一圈，看清每一面焦脆的棱和上面的盐粒。薯条本体是代码算出来的多面体，表皮的焦斑与盐粒在运行时生成。

只输出一个完整的 index.html（HTML + 内联 CSS + 内联 JS 全部塞进这一个文件）。不要解释，直接给代码。

【硬约束，违反任意一条即算不合格】
1. 单文件：不引任何 JS/CSS 库，不连任何 CDN。three.js 必须本地提供（把 three.min.js 放在页面同级的 vendor/ 目录，用相对路径引）。
2. 零素材：不加载任何图片、字体、音频文件；薯条贴图与盐粒都是运行时生成的。
3. 页面铺满视口：html、body 的 margin 0、height 100%、overflow hidden；canvas 铺满视口，touch-action: none，cursor: grab。
4. 交互只用 pointer 事件；不联网。
5. 相机：透视相机，视角 22 度，近裁 .5、远裁 400。拖动绕着薯条转，滚轮或双指捏合拉近拉远，上下拖动抬高或压低视点；放着不动时慢慢自转。

【薯条是怎么长出来的】
一根薯条是一根长方体，被噪声切过：把顶点 (x, y) 映射到一个值噪声上（格子按对角线插值，两个方向的哈希值决定角点高度），再叠一层更细的噪声做起伏。一根薯条 = N 段，每段沿长度方向切一刀，所以棱是斜的、参差的。焦斑用噪声阈值取出来：噪声高的位置颜色更焦更暗。
表面还要有横纹：沿长边叠一层周期性的颜色变化。盐粒是撒在棱上的小晶体。

【贴图与盐】
- 噪声贴图 64 × 8，一张 512 × 512 的贴图，格点按对角线插值。
- 薯条贴图在运行时用 canvas 画：底色按噪声在浅黄到深焦之间插值，叠横纹，再点出更深的焦斑。
- 盐：InstancedMesh 一次画完，每颗盐是一个小四面体（半径 .017），随机朝向、随机缩放，位置取自薯条棱上高于某个高度的点。
- 数量扫描一次用完全部角度，不用逐个 mesh。

【布光】
半球光打底 + 一盏暖色主光（开阴影，PCFSoftShadowMap）+ 一盏冷色轮廓光从右后方勾边；再加一点雾。桌面用一块带反射的平面，反射用「关于台面镜像相机 + 纹理矩阵采样」的做法，不翻转绕序（双面材质也不会翻面）。

【后期链（手写着色器，不用 examples）】
SSAO → 景深 → 辉光 → 调色 / 颗粒。
- SSAO：从深度贴图重建视空间位置，用半球方向采样比较深度，遮蔽项做一次模糊。
- 景深：按焦距算弥散圆，26 个抽样沿黄金角螺旋分布，权重随距离衰减。
- 辉光：先按阈值取亮部并降采样，再做两次可分离的高斯模糊。
- 调色与颗粒：轻微的暖调色，加一点随时间变化的胶片颗粒。

【自适应画质】
默认 dpr 取设备像素比但不超过 2，开启 msaa 4 倍、SSAO、辉光与反射；像素总量超过上限时按比例降 dpr。运行时盯住帧时间：连续掉帧就依次降级——先降 dpr，再关 SSAO，再关 msaa 与辉光，最后把景深抽样数减半。画质开关也可以用 URL 参数覆盖：dpr / msaa / ssao / bloom / refl。

【自查清单】
- 画面里是一盘薯条，不是一根棍子：有厚度、有棱、有焦斑、有盐粒。
- 拖动能绕着转，滚轮能缩放，上下拖动能改变视点高度；停手会慢慢自转。
- 桌面上能看到薯条的反射，背景有雾。
- 页面只加载本地的 three.js。
```

## English prompt

```text
Write a single-file HTML page called Fries 360: a plate of fries seen from every side. Turn around the plate and look at every crisp edge and every grain of salt. The fries are multi-faceted solids computed in code; the scorch marks and the salt are generated at runtime.

Output one complete index.html (HTML, inline CSS, inline JS in that one file). No explanation, just code.

[Hard constraints - breaking any one fails the work]
1. Single file: no JS or CSS library, no CDN. three.js must be provided locally (put three.min.js in a vendor/ folder next to the page and load it with a relative path).
2. Zero assets: load no image, font or audio file; the fry texture and the salt are generated at runtime.
3. Fill the viewport: html and body margin 0, height 100%, overflow hidden; the canvas fills the viewport, touch-action: none, cursor: grab.
4. Input uses pointer events only; no network.
5. Camera: a perspective camera with a 22 degree field of view, near .5, far 400. Drag to turn around the fries, wheel or two-finger pinch to zoom, drag up and down to raise or lower the eye; when you stop, it turns slowly by itself.

[How a fry grows]
A fry is a box cut by noise: map the vertex (x, y) onto a value noise (the grid interpolates along the diagonal, two hashed corner values give the heights) and add a finer noise on top for the wobble. One fry = N segments, each cut once along its length, so the edges are slanted and ragged. Scorch marks come out of a noise threshold: where the noise is high the colour is browner and darker.
The surface also carries horizontal banding: a periodic colour change along the long edge. Salt crystals sit on the edges.

[Texture and salt]
- The noise texture is 64 × 8, expanded into a 512 x 512 map, its grid interpolated along the diagonal.
- Paint the fry texture on a canvas at runtime: the base colour interpolates from pale yellow to dark scorch following the noise, add the banding, then dab in the darker scorch spots.
- Salt: draw it all in one InstancedMesh; each grain is a small tetrahedron (radius .017) with a random orientation and a random scale, positioned at the points on the fry edges that sit above a certain height.
- Bake the whole arrangement once for every angle; do not make one mesh per grain.

[Light]
A hemisphere light for the base, a warm key light with shadows (PCFSoftShadowMap), and a cool rim light from behind the right that outlines the edges; plus a little fog. The table is a reflective plane: reflect the camera across the table and sample with a texture matrix, without flipping the winding order (so double-sided materials stay correct).

[Post chain - hand-written shaders, no examples]
SSAO, then depth of field, then bloom, then grading and grain.
- SSAO: rebuild the view-space position from the depth texture, compare depths against hemisphere directions, then blur the occlusion term once.
- Depth of field: derive the circle of confusion from the focus distance, 26 taps along a golden-angle spiral, weights falling off with distance.
- Bloom: threshold the bright parts and downsample, then two separable gaussian blurs.
- Grading and grain: a gentle warm grade plus a little film grain that changes over time.

[Adaptive quality]
By default dpr is the device pixel ratio capped at 2, with 4x msaa, SSAO, bloom and reflection on; when the pixel count goes over the limit, dpr drops proportionally. Watch the frame time at runtime: when frames keep dropping, step down - first dpr, then SSAO off, then msaa and bloom off, finally halve the depth-of-field tap count. The switches can also be forced from the URL: dpr / msaa / ssao / bloom / refl.

[Self check]
- The picture is a plate of fries, not a stick: it has thickness, edges, scorch and salt.
- Dragging turns the view, the wheel zooms, dragging up and down changes the eye height; when you let go it turns slowly by itself.
- The table reflects the fries and the background has haze.
- The page loads only the local three.js.
```

## 复刻件会跟原作有哪些差别

一盘薯条的 360° 展示。薯条本体是代码算出来的多面体，表皮的焦斑与盐粒在运行时生成。2.0 换成了完整的桌面场景：次表面散射的薯条材质、环境遮蔽、景深、辉光与桌面反射，并按帧率自动降级。

## 验收清单

照提示词末尾那份自查清单过一遍。复刻件与原作**不会逐像素相同**——渲染器、字体、
浏览器的实现，以及 AI 对「同样手感」的理解，都会有差别；但几何、音高、时间常量
这些硬指标应该对得上。

## 这份提示词是怎么维护的

- 唯一真源：`prompt.zh.txt` 与 `prompt.en.txt`（纯文本，可直接复制）。
- 规格清单：`spec.json`，列出提示词里写死的每一个常量，自动检查会拿它跟源码对账。
- 生成物：`prompt.js`（机器可读）、本文件、宫水.com 详情面板「复制提示词」按钮用的
  `prompts/fries.json`。
- 改完提示词后运行 `python3 scripts/build_prompt.py` 重新生成，再跑 `python3 scripts/check_prompts.py` 对账。

## 出处

原作：薯条 360° · Fries 360，宫水.com 出品，MIT 许可。
这份提示词由原作源码反推写成，规格数字与源码一一对应。
