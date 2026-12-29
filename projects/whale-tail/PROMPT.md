# AI 提示词 · 鲸尾 · Whale Tail

复制下面这段提示词，发给任何一个会写代码的 AI，它就会给你一件**规格与原作对齐**的作品：
同一个网格、同样的音高、同样的时间常量、同样的手感。

- 在线体验：<https://gsvegetable.github.io/gongshui-open-source/whale-tail/>
- 源码：<https://github.com/GSvegetable/gongshui-open-source/tree/main/projects/whale-tail>
- 许可：MIT（提示词随作品同许可发布）

## 怎么用

1. 复制整段提示词（一个代码块就是一整段，别拆开）。
2. 粘给你的 AI。如果它还没动手，就直接说「按这段提示词做，输出完整文件」。
3. 拿到产物自己打开跑一遍，对照提示词末尾的自查清单验收。

提示词里的数字不是估的，是从原作源码里逐条抠出来的：几何尺寸、配色色号、
音高与泛音权重、时间常量、交互键位，全部写死。只输出一个完整的 index.html（HTML + 内联 CSS + 内联 JS 全部塞进这一个文件）

## 中文提示词

```text
请写一个单文件 HTML 网页，做一条从深海垂下的蓝色鲸尾：尾鳍悬在画面下方，缓慢地左右摆动，可以拖动它、点它，或者用方向键推它一把。整幅画面是一个 Canvas：深海背景、悬浮颗粒、晃动的水光，中央只有一条尾巴，没有鲸身、没有眼睛、没有文字装饰。

只输出一个完整的 index.html（HTML + 内联 CSS + 内联 JS 全部塞进这一个文件）。不要解释，直接给代码。

【硬约束，违反任意一条即算不合格】
1. 单文件零依赖：不引入任何 JS/CSS 库，不用 CDN，不用构建工具。
2. 零素材：不加载任何图片、字体、音频、视频。
3. 不得内嵌、复制或引用任何品牌标志的矢量路径数据；鲸尾造型必须由你自己写的贝塞尔曲线画出来。下面给的是形状特征与实测尺寸，不是可复制的路径。
4. 不联网、不读取任何外部数据，也不使用 localStorage。
5. 移动端可用：画布用 pointer 事件，CSS 设 touch-action: none，devicePixelRatio 上限 2。
6. 尊重 prefers-reduced-motion: reduce。

【鲸尾造型（自绘，本地坐标：x 向右，y 向下指向叶尖，原点在鳍根接缝）】
- 两片尾叶向外张开，之间是一道向上的 V 形缺口，缺口顶点落在鳍根切口线附近；尾叶外缘从根部张开向下弯，末端收成圆钝的叶尖。
- 左右叶尖分别位于 x = -3.76 与 x = 3.76（叶尖间距 7.52，正好是跨度的一半），y = 6.8。
- 鳍根是一条水平切口线，在 y = 0.58；整条尾巴画到 y = 7.7 为止。
- 尾柄底边就是那条切口线，向上用三次贝塞尔收出腰线再放宽成尾干，顶端出画：尾干半宽 1.46，腰线半宽 0.86 与 0.98。
- 主色是品牌蓝 #4D6BFE。

【布局】
- 缩放：scale = min(0.46 * 画布宽 / 7.52, 0.086 * 画布高)。
- 接缝点落在 y = 0.9 * 画布高 - 6.8 * scale，水平居中；页面底色 #05070f。

【材质与光（先画一张形状遮罩，明暗最后统一裁进遮罩）】
- 底色是一条斜向受光的线性渐变，色标依次是 #081538 #0e2a7c #1c40bd #3659ef #4d6bfe #2b48d4。
- 体积光：左上主光斑、右叶次光斑、两片叶尖各一团冷青透光，全部用加色混合。
- 缺口与鳍根加环境遮蔽；鳍尖往上渗一层水下冷青回光。
- 6 条放射状棱线（每片叶 3 条），加 5 条竖向皮纹，笔画是圆头曲线，每条暗线旁描一条亮线。
- 沿轮廓一圈 fresnel 轮廓光：左上受光最亮，右下收暗。
- 外围再套一层柔和辉光，辉光颜色 #5f95ff；两片叶子表面各加一块柔光斑，做成湿润高光。

【深海背景】
- 竖直渐变，色标依次是 #03102a #04193c #031026 #020917 #01040c。
- 顶部一层水面波光；往下 16 行焦散横线，越深越淡；再加 6 道斜切下来的光柱。
- 悬浮颗粒：数量在 60 到 150 之间随机，深度决定大小与速度，其中一部分是气泡。
- 一张 128 见方的细颗粒贴图铺满整幅画面，透明度 0.42；最后压一层暗角。

【摆动】
- 尾巴按行水平位移绘制，拆成 170 条带。
- 振幅从根部到叶尖按 u^1.7 增长，根部振幅占叶尖的 0.17；相位沿轴滞后，相位系数 1.15；叶尖最大摆幅 0.78（本地单位）。
- 摆动周期 5.4 秒。
- 冲量与抖动都是欠阻尼弹簧，用解析解积分：冲量 ω₀ = 9.2、ζ = 0.16；抖动 ω₀ = 24、ζ = 0.32。

【交互】
- 横向拖动：顺着拖动方向给冲量，每像素 0.03。
- 点击（总位移小于 6 像素）：抖一下，给冲量 4.0、抖动 2.4，两片叶尖各溅出 9 粒白色小水珠。
- 方向键：左 -5、右 5。
- 水珠：初速 70 加 0 到 150 的随机量，重力 420，生命按每秒 0.85 衰减，颜色 #dce9ff。

【减少动效】
prefers-reduced-motion 命中时：摆幅降到四分之一（系数 0.25）、主相位速度减半、冲量强度乘 0.3、不产生水珠与气泡、背景光斑几乎静止。

【状态与存储】
- 不使用 localStorage，页面刷新后一切重置。
- 画布带 aria-label 说明画面与操作方式，另有一段仅供读屏的文本。
- 首帧渲染完成后在根元素上设置 data-whale-tail="ready"。
- 画布尺寸：宽不小于 320、高不小于 240（设备像素）。

【交付前自查，逐条确认】
1. 打开页面就有一条蓝鲸尾悬在深海里缓慢摆动，画面没有鲸身、没有眼睛、没有按钮文字。
2. 鲸尾是代码画出来的曲线，鳍根切口平齐，尾柄与尾叶之间没有接缝或暗缝。
3. 尾巴是逐行位移绘制的，根部几乎不动、尾尖摆幅最大，整体像在游。
4. 横向拖动能推动尾巴，松手后它会摆几下再慢慢停下来。
5. 点一下尾巴会抖一下，尾尖溅出白色小水珠。
6. 左右方向键能各推它一把。
7. 打开减少动效偏好后，摆幅明显变小，水珠与气泡都不出现。
8. 手机上拖动不会跟着页面滚动，控制台没有报错，全文没有任何外部网址。
```

## English prompt

```text
Build a single-file HTML page: a blue whale tail hanging in deep water, swinging slowly; drag it, tap it or push it with the arrow keys. One Canvas: deep sea background, particles, the tail alone.

Output exactly one index.html (HTML, CSS, JS inline). No explanation.

[HARD CONSTRAINTS]
1. One file, zero dependencies, no CDN, no build step.
2. Zero assets: no image, font, audio or video file.
3. Do not embed or reference any brand logo path data; draw the tail with your own bezier curves. What follows are shape features and measured sizes, not a path.
4. No network, no external data, no localStorage.
5. Mobile: pointer events, touch-action: none, devicePixelRatio capped at 2.
6. Respect prefers-reduced-motion: reduce.

[SHAPE, self drawn; local space x right, y down toward the tips, origin at the fin root]
- Two flukes with an upward V notch between them, apex near the root cut line; outer edges sweep out and down, blunt tips.
- Tips x = -3.76 and x = 3.76 (span 7.52), y = 6.8; root cut line at y = 0.58; tail drawn to y = 7.7.
- Stalk from that cut line, waist then trunk: half width 1.46 at top, waist 0.86 and 0.98. Brand blue #4D6BFE.
- Scale = min(0.46 * W / 7.52, 0.086 * H); joint at y = 0.9 * H - 6.8 * scale, centred. Page background #05070f.

[MATERIAL] Mask the shape, then clip all light into it.
- Base gradient stops #081538 #0e2a7c #1c40bd #3659ef #4d6bfe #2b48d4.
- Additive highlights upper left, right fluke, cyan at both tips; occlusion in notch and root; cool bounce from the tips.
- 6 radial ridges (3 per fluke), 5 vertical skin lines, round caps, a light stroke beside each dark one.
- Fresnel rim (bright upper left, dark lower right), outer halo #5f95ff, wet highlights on both flukes.

[DEEP SEA] Gradient stops #03102a #04193c #031026 #020917 #01040c. Surface band, 16 caustic lines, 6 slanted shafts, 60 to 150 particles (some bubbles), 128 square grain tile at alpha 0.42, vignette.

[SWAY] 170 horizontal strips shifted per row. Amplitude root to tip as u^1.7, root keeps 0.17 of tip amplitude, phase lag 1.15, tip amplitude 0.78, period 5.4 s. Impulse and jitter are analytic underdamped springs: omega 9.2 zeta 0.16, jitter omega 24 zeta 0.32.

[INTERACTION] Drag: impulse 0.03 per pixel. Tap (under 6 px): shake, impulse 4.0, jitter 2.4, 9 white droplets per tip. Arrow keys 5 left, 5 right. Droplets: speed 70 plus random 0 to 150, gravity 420, life 0.85 per second, colour #dce9ff.

[REDUCED MOTION] Sway scale 0.25, half phase speed, impulse times 0.3, no droplets or bubbles, nearly still background.

[STATE] No localStorage. Canvas has an aria-label and a screen reader only paragraph. After the first frame set data-whale-tail="ready" on the root. Canvas at least 320 by 240 device pixels.

[SELF-CHECK]
1. A blue tail hangs in deep water and swings; no body, eyes, buttons.
2. Curves only, flat root cut, no seam between fluke and stalk.
3. Root barely moves, tip swings most.
4. Dragging pushes it; it oscillates back and decays.
5. A tap shakes it and throws white droplets.
6. Arrow keys push it each way.
7. Reduced motion shrinks the sway; no droplets or bubbles.
8. No mobile page scroll, no console errors, no external URL.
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
  `prompts/whale-tail.json`。
- 改完提示词后运行 `python3 scripts/build_prompt.py` 重新生成，再跑 `python3 scripts/check_prompts.py` 对账。

## 出处

原作：鲸尾 · Whale Tail，宫水.com 出品，MIT 许可。
这份提示词由原作源码反推写成，规格数字与源码一一对应。
