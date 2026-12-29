# AI 提示词 · Liquid Mercury Toggle / 水银液态开关

复制下面这段提示词，发给任何一个会写代码的 AI，它就会给你一件**规格与原作对齐**的作品：
同一个网格、同样的音高、同样的时间常量、同样的手感。

- 在线体验：<https://gsvegetable.github.io/gongshui-open-source/liquid-toggle/>
- 源码：<https://github.com/GSvegetable/gongshui-open-source/tree/main/projects/liquid-toggle>
- 许可：MIT（提示词随作品同许可发布）

## 怎么用

1. 复制整段提示词（一个代码块就是一整段，别拆开）。
2. 粘给你的 AI。如果它还没动手，就直接说「按这段提示词做，输出完整文件」。
3. 拿到产物自己打开跑一遍，对照提示词末尾的自查清单验收。

提示词里的数字不是估的，是从原作源码里逐条抠出来的：几何尺寸、配色色号、
音高与泛音权重、时间常量、交互键位，全部写死。只输出一个完整的 index.html（HTML + 内联 CSS + 内联 JS 全部塞进这一个文件）

## 中文提示词

```text
请写一个单文件 HTML 网页，做一个水银液态开关：一根水平胶囊轨道里装着一颗水银液滴，液滴被弹簧、拖拽和飞溅推动，停在左边是关，停在右边是开。主渲染用 WebGL2 的 metaball 场，WebGL2 不可用时降级到 Canvas 2D。

只输出一个完整的 index.html（HTML + 内联 CSS + 内联 JS 全部塞进这一个文件）。不要解释，直接给代码。

【硬约束，违反任意一条即算不合格】
1. 单文件零依赖：不引入任何 JS/CSS 库，不用 CDN，不用构建工具。
2. 零素材：不加载任何图片、字体、音频、视频，几何全部由代码生成。
3. 不联网、不读取任何外部数据，也不使用 localStorage。
4. 移动端可用：用 pointer 事件，宿主元素设 touch-action: pan-y；devicePixelRatio 上限 2.5。
5. 尊重 prefers-reduced-motion: reduce，命中时冲量与拖拽力度都要减弱。
6. 自定义元素标签名必须是 mercury-switch-v4。

【场景几何（逻辑像素）】
- 场景 240 宽 × 112 高；画布四周各留 40 逻辑像素余量。
- 轨道是一条水平胶囊：中心线 y = 56，胶囊半高 56；沟槽半高 45。
- 液滴主体基准半径 43；左止点 x = 58，右止点 x = 182，中点 x = 120。
- 轨道两端在 x = 11 与 x = 229 处收口。
- 势垒参数 62：两端是稳定平衡，中点是势垒最低点，最难翻越。
- 尾迹 5 节；metaball 数量上限 30；metaball 指数核系数 0.115。

【物理（固定步长 1/120 秒，每帧最多追 10 步，超出就丢弃累加器）】
- 弹簧势垒：令 u = x - 120，力 F = -260 * u * (u*u - 62*62) / (2*62*62)，刚度 260、势垒参数 62。
- 阻尼：线性阻尼 2.4，二次阻尼 0.0014；倾斜重力项为 4200 * gx。
- 每次状态翻转给一次切换冲量 640；拖拽时改用拖拽弹簧 820 与拖拽阻尼 44：F = 820 * (target - x) - 44 * v。
- 形状随速度拉长、随挤压压扁、随鼓包涨大，纵向半径始终不超过 44。
- 撞到端壁：位置钳到边界，法向速度乘以壁面恢复 0.22；撞击速度超过飞溅阈值 170 时溅出小液滴，冷却 0.25 秒。
- 脱离的液滴：质量 m = r*r，主体动量按 M*V = (M-m)*V' + m*v 交出；受重力 1100、毛细拉回力 420 加短程接触力 2200（按 exp(-gap/14) 衰减）；脱离质量上限为主质量的 0.3，同时最多 24 颗独立液滴；液滴相撞恢复系数 0.3。
- 尾迹：主体速度超过 130 时发射小液滴，半径介于 2.3 与 6.2 之间。
- 状态由物理位置决定：相对中点 x 超过 0.15*62 算开，低于 -0.15*62 算关。
- 静止判定（用于停帧）：速度小于 2.5、合力小于 14、尾迹全部贴回主体、没有独立液滴时停止动画循环。

【渲染】
- 一个全屏三角形 + 片元着色器：胶囊 SDF 求轨道，metaball 场 exp(-0.115 * (d - r)) 求液滴表面，法线由场梯度得到。
- 材质是镜面导体：一半天空渐变、一半地面渐变，加一块柔光箱、一条条形光、一块压暗旗卡的环境反射。
- 加高光瓣、菲涅耳边缘、随速度耦合的表面波纹与毛细波纹。
- 降级渲染（Canvas 2D）：每个 blob 用 7 段径向渐变，色标依次是 #f8fafc #aab5c3 #303a48 #f4f7fa #171d27 #8793a2 #242c37。

【性能自适应】
预热 15 帧后开始统计帧时；帧时超过 0.028 秒且质量系数高于 0.62 时，质量系数每次下调 0.13（最低 0.62）并重建画布。

【交互】
- pointerdown 捕获指针，进入拖拽态并把压痕设为 1；横向移动超过 4 像素才算拖动，目标位置 = 起手位置 + 位移。
- pointerup：拖动过则按主体位置与速度决定停在左还是右；没拖动则翻转状态并给冲量。
- 键盘：空格或 Enter 翻转；ArrowRight 或 End 打开；ArrowLeft 或 Home 关闭。
- 陀螺仪：把设备方向角按屏幕方向补偿后映射成 gx，除以 35 钳制在 -1 到 1，再以 0.2 的系数平滑逼近。

【无障碍与对外状态】
- 角色 role="switch"，同步 aria-checked 与 aria-disabled；禁用时 tabIndex 设为 -1；用 ElementInternals 关联表单。
- 派发 input 与 change 事件，detail 里带 checked 布尔值。
- 元素上公开 checked、disabled、value、toggle()、enableTilt()、disableTilt()；window 上公开 gongshuiLiquidToggle，内含 enableGyro、disableGyro、setMode。

【交付前自查，逐条确认】
1. 打开页面就是一个能点的开关，点一下水银会冲过去并停在另一端。
2. 拖拽水银时它跟手，松手后落在哪一侧就决定开或关。
3. 空格、Enter、左右方向键都能切换，且与点击结果一致。
4. 快速连点或甩动时不会穿出轨道，液滴始终留在胶囊里。
5. 液滴高速撞到端壁会溅出小液滴，小液滴会落回或并回主体。
6. 关掉 WebGL2 后页面仍然可用，出现 2D 降级渲染。
7. 手机上拖动不会误触发页面滚动或长按菜单。
8. 关闭动效偏好时动作明显变轻而不是消失；控制台没有报错；全文没有任何外部网址。
```

## English prompt

```text
Build a single-file HTML page: a liquid mercury toggle. A mercury droplet slides in a horizontal capsule track, moved by a spring, dragging and splashes. Left is off, right is on. WebGL2 metaball field, Canvas 2D fallback.

Output exactly one index.html (HTML, CSS, JS inline). No explanation.

[HARD CONSTRAINTS]
1. One file, zero dependencies, no CDN, no build step.
2. Zero assets: no image, font, audio or video file.
3. No network, no external data, no localStorage.
4. Mobile: pointer events, host touch-action: pan-y, devicePixelRatio capped at 2.5.
5. Respect prefers-reduced-motion: reduce, weaker kicks and drag.
6. Custom element tag must be mercury-switch-v4.

[GEOMETRY, logical pixels]
Scene 240 x 112, padding 40. Track: capsule, centre y 56. Base radius 43. Stops x 58 and x 182, midpoint x 120, track ends at x 11 and x 229. Barrier distance 62 (midpoint is the barrier floor). Trail segments 5, metaball limit 30, kernel 0.115.

[PHYSICS] fixed step 1/120, 10 substeps max.
u = x - 120; F = -260 * u * (u*u - 62*62) / (2*62*62). Damping linear 2.4, quadratic 0.0014; tilt 4200 * gx; a flip adds kick 640. Dragging: F = 820 * (target - x) - 44 * v. Wall hit: clamp position, normal speed times 0.22, above 170 splash, locked 0.25. Droplets: m = r*r, slug momentum M*V = (M-m)*V' + m*v, gravity 1100, capillary 420 plus contact 2200 * exp(-gap/14); mass cap 0.3, max beads 24, restitution 0.3. Trail droplets above speed 130, radius 2.3 to 6.2. Past 0.15*62 right of x 120 is on, left is off. Settled: speed under 2.5, force under 14, trail back on the slug.

[RENDER] One triangle plus fragment shader: capsule SDF for the track, metaball field exp(-0.115 * (d - r)), normals from gradient. Chrome conductor: sky and floor gradients, three studio cards (soft box, strip light, dark flag), specular lobe, fresnel edge. Fallback (Canvas 2D): radial gradient per blob, stops #f8fafc #aab5c3 #303a48 #f4f7fa #171d27 #8793a2 #242c37.

[PERF] after 15 warmup frames, frame time above 0.028 s drops the quality factor by 0.13 (floor 0.62) and rebuilds the canvas.

[INTERACTION] pointerdown captures the pointer, sets drag and press 1; over 4 px of movement counts as a drag, target = start + delta. pointerup: after a drag the side comes from position plus velocity, else it flips with a kick. Keys: Space or Enter flip, ArrowRight or End on, ArrowLeft or Home off. Gyro: orientation to gx, divide by 35, clamp -1..1, smooth by 0.2.

[STATE] role="switch", aria-checked, aria-disabled, tabIndex -1 when disabled, form value via ElementInternals. Fire input and change with checked in detail. Expose on the element: checked, disabled, value, toggle(), enableTilt(), disableTilt(); on window: gongshuiLiquidToggle with enableGyro, disableGyro, setMode.

[SELF-CHECK]
1. A tap sends the mercury across; it stays.
2. Dragging tracks the pointer; release side decides on or off.
3. Space, Enter and arrow keys match the tap.
4. Flicking never pushes liquid out of the capsule.
5. A fast wall hit throws droplets that fall back.
6. Without WebGL2 the page still runs with the 2D fallback.
7. On a phone dragging does not scroll.
8. Reduced motion weakens the action; no console errors.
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
  `prompts/liquid-toggle.json`。
- 改完提示词后运行 `python3 scripts/build_prompt.py` 重新生成，再跑 `python3 scripts/check_prompts.py` 对账。

## 出处

原作：Liquid Mercury Toggle / 水银液态开关，宫水.com 出品，MIT 许可。
这份提示词由原作源码反推写成，规格数字与源码一一对应。
