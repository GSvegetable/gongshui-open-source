# AI 提示词 · 收藏长廊 · The Bookmark Hall

复制下面这段提示词，发给任何一个会写代码的 AI，它就会给你一件**规格与原作对齐**的作品：
同一个网格、同样的音高、同样的时间常量、同样的手感。

- 在线体验：<https://gsvegetable.github.io/gongshui-open-source/bookmark-hall/>
- 源码：<https://github.com/GSvegetable/gongshui-open-source/tree/main/projects/bookmark-hall>
- 许可：MIT（提示词随作品同许可发布）

## 怎么用

1. 复制整段提示词（一个代码块就是一整段，别拆开）。
2. 粘给你的 AI。如果它还没动手，就直接说「按这段提示词做，输出完整文件」。
3. 拿到产物自己打开跑一遍，对照提示词末尾的自查清单验收。

提示词里的数字不是估的，是从原作源码里逐条抠出来的：几何尺寸、配色色号、
音高与泛音权重、时间常量、交互键位，全部写死。只输出一个完整的 index.html（HTML + 内联 CSS + 内联 JS 全部塞进这一个文件）

## 中文提示词

```text
请写一个单文件 HTML 网页：一座像素风 3D「收藏长廊」。不要用 three.js，自己写一个一维射线投射器：走廊是一段段线段（墙、柱、横梁、光之门），每列射线求最近交点再回填像素；一条金线贴着地面领着你走，每个拐角正对面的墙上挂着你的收藏。

只输出一个完整的 index.html（HTML + 内联 CSS + 内联 JS）。零素材零依赖：不加载任何图片、字体、音频，画框里的像素画全部用 Canvas 现画。

【硬约束，违反任意一条即算不合格】
1. 单文件、零依赖、零素材：imageSmoothingEnabled = false，画面全部手写光栅化。
2. 不联网、不写 localStorage、不写 cookie：收藏数据只从外部传入（见「数据契约」）。
3. 下采样：内部分辨率 = CSS 尺寸 ÷ P，P 为整数；min(cssW, cssH) ≥ 700 起步 2 否则 1，再取 max(P, ceil(sqrt(cssW × cssH / 360000)))，iw、ih 下限 96；渲染耗时 EMA 超过 20ms 且连续 24 帧就把 P 加一（最多加 3）。
4. prefers-reduced-motion: reduce 时不要上下摆、不要侧倾、不要速度虚线、不要 FOV 变形。
5. 移动端 pointer 事件 + touch-action: none，拖动不滚页面。

【世界规格】
- 走廊半宽 HW = 6（宽 12）；檐口 EAVE_H = 10.8、屋脊 RIDGE_H = 14.15（双坡屋面）；视高 EYE = 2.1；看画时离墙 VIEW_D = 13。
- 路线格 CELL = 38，拐角圆角 FILLET = 3.2；雾 FOG_K = 0.0185，雾色 22, 15, 12；柱距 12；宫灯高 8.55，光照半径平方 58（累加 1/(1+d²/58)，上限 1.5）。
- 路线：固定种子 0x51f15e 的 mulberry32 加自回避 DFS（每段 1 到 3 格，第一段 2 到 3 格）；段数 = 收藏数 + 1，最后一段通向光之门。
- 画框：宽 10.4，贴图 152×105（画面 144×97 加 8px 阴影），像素到世界按 10.4/144 换算，底边离地 1.7；墨 #080808、金框 #f4bd3c、高光 #ffd96a、暗边 #b58f00、纸 #f5ecd9；空位槽换 #4b4234 与 #6b5d47。
- 视角：竖直 FOV 按宽高比——≥1.5 取 86°、≤0.6 取 58°，中间线性；随速度最多放大 1 + 0.22 × speedN；地平线 cy = ih × 0.55 + 摆动。

【光照与引导线】
- 画框聚光 clamp(1 - (距离 - 16) / 60, 0.22, 1)。
- 引导线：地面离线 d < 3.4 发光，线芯 d < 0.12；脉冲 0.5 + 0.5cos((s - phase) × 0.7)；phase 每帧 += dt × (8 + 70 × speedN)。
- 速度感：speedN > 0.22 时画 22 条放射虚线；天空从 #05070c 渐变到 #2e1c12，背景 #171512。

【运动与镜头】
- 最高速 88，加速 170，减速 140；弯道降到 0.6 倍；到点判定距离 < 0.03 且速度 < 1.2。
- 水平摆 sin(走过的距离 × 0.85) × speedN × 1.6，过弯再叠 sin(now × 55) × 1.4；侧倾 clamp(转向速度 × 0.95, -5, 5)，画布用 rotate 加 scale 补边。
- 目标站下标钳在 [当前 - 2, 当前 + 3]；在终点再点一次就是 320ms 黑场回到起点。

【交互】
- 抬起时位移 < 12px 且用时 < 700ms 算点击：停稳时点到画框（容差 14px）就打开作品，否则前进一站。
- 上下滑 |dy| > 46 且 |dy| > 1.4|dx| 就前进或后退；滚轮 320ms 节流、|deltaY| < 4 忽略。
- 键盘：空格、上、右、PageDown 前进；下、左、PageUp、Backspace 后退；Enter 停站时打开当前作品、否则前进；Esc 关查看器。
- HUD：右上角「01 / 05」编号块（#ffd400 底、#1b2146 字）；底部票签 #f2eee4，带 NO.01 编号、标题与金色按钮；行进中 HUD 淡出，停稳回来。

【数据契约】
- 画面零素材；唯一外部依赖是收藏条目和它指向的作品页面。每条：id、title 必填；可选 en、desc、src（作品地址，安全连接或站内相对路径）、github、ratio（默认 1.6439）、folder；上限 300 条。
- 世界签名 = 所有 id 与 folder 拼串，一变就重建；空数组摆 2 个空位槽并显示「长廊还是空的」。
- 打开作品：iframe 载入 src，按 ratio 定宽高比；有 github 才给链接；没有 src 就只显示文字。
- 画框贴图：id 为 pixel-daylight-switch、pixel-orbit 时手绘，其余用 id 的 FNV 哈希生成。

【交付前自查，逐条确认】
1. 打开就有画面：长廊、金线、朱红柱，不依赖任何外部文件。
2. 点一下：镜头沿圆角拐到下一站，停稳时正对墙面。
3. 每个拐角正对面墙上正好一幅画框，编号与票签同步。
4. 墙面、柱、屋面、宫灯、光之门都在对的高度，不穿模。
5. 快跑时有速度虚线并轻微晃动，停下恢复平静。
6. 点画框打开查看器，Esc 或点空白关闭。
7. 传入 0 条显示两个空位，传入 3 条显示三幅画框。
8. 键盘能前进后退、打开当前作品；手机上滑动不滚页面。
9. prefers-reduced-motion 下没有抖动与倾斜。
10. 控制台无报错，全文没有外部网址。
```

## English prompt

```text
One single-file HTML page: a pixel-art 3D bookmark hall. No three.js - your own 1D ray caster over line segments (walls, pillars, lintels, light gate); a gold floor line leads to your saved works.

Output one index.html with inlined CSS and JS. Zero assets, zero libraries: no image, font or audio; frame art painted on canvas.

[HARD CONSTRAINTS]
1. One file, no library, no assets: imageSmoothingEnabled = false, pixels rasterised by hand. No network, no localStorage, no cookies.
2. Downscale: internal = CSS ÷ P (P integer), 2 above 700px min side else 1, max(P, ceil(sqrt(cssW × cssH / 360000))), iw, ih >= 96.
3. prefers-reduced-motion: reduce - no bob, no roll, no streaks, no FOV pump.
4. pointer events, touch-action: none; dragging never scrolls.

[WORLD]
- Corridor half width HW = 6 (12 wide); eave EAVE_H = 10.8, ridge RIDGE_H = 14.15; eye EYE = 2.1; view distance VIEW_D = 13.
- Grid CELL = 38, fillet FILLET = 3.2; fog FOG_K = 0.0185, colour 22, 15, 12; pillar gap 12; lantern 8.55 high, light radius² 58 (sum 1/(1+d²/58), cap 1.5).
- Route: mulberry32 seed 0x51f15e, self-avoiding DFS (legs 1 to 3 cells, first 2 to 3); legs = works + 1, last ends at the light gate.
- Frames: 10.4 wide, texture 152×105 (144×97 + 8px shadow), 10.4/144 px scale, bottom 1.7; ink #080808, gold #f4bd3c, highlight #ffd96a, shade #b58f00, paper #f5ecd9.
- View: vertical FOV 86° at aspect 1.5+, 58° at 0.6-, linear; up to 1 + 0.22 × speedN; horizon cy = ih × 0.55 + bob.

[LIGHT, MOTION]
- Spotlight clamp(1 - (distance - 16)/60, 0.22, 1); guide glow d < 3.4, core d < 0.12, pulse 0.5 + 0.5cos((s - phase) × 0.7), phase += dt × (8 + 70 × speedN); sky #05070c→#2e1c12; bg #171512.
- Top speed 88, acceleration 170, deceleration 140; 0.6 in corners; arrive at distance < 0.03, speed < 1.2; bob sin(distance × 0.85) × speedN × 1.6 + sin(now × 55) × 1.4; roll clamp(yawRate × 0.95, -5, 5); target clamped to [current - 2, current + 3].

[INPUT]
- Tap = under 12px and 700ms: at rest opens the frame under it (14px padding), else advances; swipe |dy| > 46, |dy| > 1.4|dx| goes back; wheel throttled 320ms, |deltaY| < 4 ignored.
- Keys: Space/Up/Right/PageDown forward; Down/Left/PageUp/Backspace back; Enter opens at rest; Escape closes.
- HUD: "01 / 05" chip (#ffd400 on #1b2146), #f2eee4 placard, gold button; fades while moving.

[DATA]
- No artwork assets: only the saved list comes from outside. Items: id and title required; optional en, desc, src, github, ratio (default 1.6439), folder; 300 max.
- Signature = joined id and folder; any change rebuilds; empty array shows 2 empty slots.
- Frame art: painted for pixel-daylight-switch and pixel-orbit, else hashed by id (FNV).

[SELF-CHECK]
1. Opens into the corridor, gold line, vermilion pillars.
2. One tap: camera rounds the corner, stops square to the wall.
3. One frame per corner; chip and placard agree.
4. Walls, pillars, roof, lanterns, gate at the right heights.
5. At speed: streaks and sway; at rest calm.
6. Frame tap opens the viewer; Escape closes.
7. 0 items: two empty slots; 3 items: three frames.
8. Keyboard walks and opens; dragging never scrolls.
9. prefers-reduced-motion: no bob, no roll.
10. Console clean, no external URL.
```

## 复刻件会跟原作有哪些差别

复刻件只做长廊本体（射线投射渲染 + HUD + 作品查看器）。原作零图片素材，画框像素画全部现画，所以画面部分可以完整复刻；缺的是外部数据——收藏清单由宿主传入（postMessage 或 setItems），复刻件需要自己喂一份条目数组，否则只有两个空位槽。pixel-daylight-switch 与 pixel-orbit 两幅手绘画框对应站点已有作品，其余画框是 id 哈希生成的通用像素画。宫水.com 的嵌入协议、实验室页与站点底部导航不属于作品本体。

## 验收清单

照提示词末尾那份自查清单过一遍。复刻件与原作**不会逐像素相同**——渲染器、字体、
浏览器的实现，以及 AI 对「同样手感」的理解，都会有差别；但几何、音高、时间常量
这些硬指标应该对得上。

## 这份提示词是怎么维护的

- 唯一真源：`prompt.zh.txt` 与 `prompt.en.txt`（纯文本，可直接复制）。
- 规格清单：`spec.json`，列出提示词里写死的每一个常量，自动检查会拿它跟源码对账。
- 生成物：`prompt.js`（机器可读）、本文件、宫水.com 详情面板「复制提示词」按钮用的
  `prompts/bookmark-hall.json`。
- 改完提示词后运行 `python3 scripts/build_prompt.py` 重新生成，再跑 `python3 scripts/check_prompts.py` 对账。

## 出处

原作：收藏长廊 · The Bookmark Hall，宫水.com 出品，MIT 许可。
这份提示词由原作源码反推写成，规格数字与源码一一对应。
