# AI 提示词 · 荆棘玫瑰 · Thorn Rose

复制下面这段提示词，发给任何一个会写代码的 AI，它就会给你一件**规格与原作对齐**的作品：
同一个网格、同样的音高、同样的时间常量、同样的手感。

- 在线体验：<https://gsvegetable.github.io/gongshui-open-source/thorn-switch/>
- 源码：<https://github.com/GSvegetable/gongshui-open-source/tree/main/projects/thorn-switch>
- 许可：MIT（提示词随作品同许可发布）

## 怎么用

1. 复制整段提示词（一个代码块就是一整段，别拆开）。
2. 粘给你的 AI。如果它还没动手，就直接说「按这段提示词做，输出完整文件」。
3. 拿到产物自己打开跑一遍，对照提示词末尾的自查清单验收。

提示词里的数字不是估的，是从原作源码里逐条抠出来的：几何尺寸、配色色号、
音高与泛音权重、时间常量、交互键位，全部写死。只输出一个完整的 index.html（HTML + 内联 CSS + 内联 JS 全部塞进这一个文件）

## 中文提示词

```text
请写一个单文件 HTML 网页，做一枚「荆棘玫瑰」花球开关：一颗由玫瑰花与荆棘藤蔓缠绕成的球体，坐在一块泥土上。每次拨动它，花朵就朝枯萎走一步，共 7 步——花瓣逐片脱落、荆棘刺入泥土、地面留下凹坑与断刺，直到彻底枯死；此时浮出「重来」按钮，点它可以重新开始。

只输出一个完整的 index.html（HTML + 内联 CSS + 内联 JS 全部塞进这一个文件），以及放在同目录、用相对路径引用的 three.js r128 本地副本。不要解释，直接给代码。

【硬约束】
1. 页面零外部素材：不加载任何图片、字体、音频文件。几何、贴图、颜色全部在代码里算出来。
2. three.js 必须是 r128，用仓库内置的那一份，禁止 CDN。
3. 不联网、不读外部数据；文件里搜不到任何外部网址。
4. 移动端可用：画布设 touch-action: none，只用 pointer 事件。
5. 泥土声必须实时合成，不许加载音频文件；震动用 navigator.vibrate，不支持就静默跳过。
6. 键盘：空格或回车也能拨动。

【可调参数】
SOUND=true、NCANE=34、SHADOW=2048、EXPOSURE=1.15、TILT=0.3、PMAX=700。

【世界】
- 逻辑世界宽 320、高 160，相机 fov 9。
- 泥土是一块可变形高度场：网格 273x109，半宽 136x54，平面 z = 2.5。
- 球体碰撞半径 37.5，球心静止在 z 37.5；它在 x 从 -82 到 82 之间滑动。
- 画布 CSS 宽 min(94vw, 640px)，固定 2:1；渲染像素比上限 2。

【泥土与形变】
- 基础高度由两层 fbm 噪声叠加；球压过时中心下陷 1.3，两侧隆起 0.55。
- 刺扎进土里压出凹坑并让贴图变暗，坑深上限 4。
- 泥土贴图 1024x512：湿土 36,25,18，干土 112,94,74；干土另加一层裂纹。

【花球本体】
- 荆棘藤 34 根，每根由 26 个控制点随机游走生成，采样成 118 段、每段 5 边。
- 刺沿藤螺旋排布，粗细不一，最长的刺 6.5 起步；叶子 90 片。
- 蔷薇 22 朵，每朵 6 层花瓣，每层 7,7,6,5,4,3 片，合计 32 片；花瓣网格 14x14，花心分布用黄金角 2.39996。
- 颜色随枯萎度 d 插值（d = 已拨次数 / 7，最大 1）：花瓣 #8e1428 到 #1f1a19；藤 #3d3c26 到 #221d1a；刺 #7a3b2b 到 #1b1613；叶 #2c4a2b 到 #26201c；边框 #8c6c3c 到 #4e4638；背景 #120d0b 到 #0f0f0f；花瓣自发光 #3a0510。

【2.0 追加】
- 泥土随拨动起伏、断裂的刺留在土里（上限 700 根）、枯萎的花瓣逐片飘落、镜头俯角 0.3、程序合成的泥土声与触觉反馈、飘动的花粉与灰烬。

【交互与声音】
- 点击画布拨动一次；拖动可以直接把球拖到另一侧，松手若落在不同侧也算一次拨动。
- 泥土声：主增益 0.55，噪声缓冲 0.5 秒，两次声音至少间隔 0.025 秒，每声在 0.09 秒内指数衰减；扎土声 0.09，断刺声 0.22。
- 触觉：每次拨动震动 12 毫秒，断刺震动 8 毫秒。

【状态与存储】
不写 localStorage。对外状态字段：state,d,dT,toggles,x。

【交付前自查，逐条确认】
1. 拨七次，花从鲜活走到完全枯死，出现「重来」按钮，点它能复位。
2. 花瓣逐片脱落、飘落、沿球面滑开并停在泥土上。
3. 刺扎进土里留下凹坑和暗斑，有些刺会折断留在土里。
4. 七步之内颜色从 #8e1428 走到 #1f1a19。
5. 把球拖到另一侧松手，同样算一次拨动。
6. 空格和回车都能拨动。
7. 泥土声在扎土与断刺时响，两声之间不叠成噪音，手机上有震动。
8. 画布是 2:1，整个作品在手机屏内可见。
9. 控制台没有报错。
10. 文件里搜不到任何外部网址。
```

## English prompt

```text
Build a single-file HTML page: a thorny rose that works as a switch. A ball of rose blooms and thorny vines sits on soil; every throw advances it one step towards withering, seven steps in all - petals fall one by one, thorns punch into the ground, pits and snapped spines are left behind, until it is dead. Then a restart button brings it back.

Output exactly one index.html (HTML plus inlined CSS plus inlined JS) plus a local three.js r128 copy beside it. No explanation, just the code.

[HARD CONSTRAINTS]
1. Zero assets: no image, font or audio file; every mesh, texture and colour is computed.
2. three.js must be r128, the vendored copy, never a CDN.
3. No network, no external data, no external URL in the file.
4. Mobile: touch-action: none on the canvas, pointer events only.
5. Soil sound is synthesised live, never loaded; vibration uses navigator.vibrate, skipped when unsupported.
6. Space or Enter also throws the switch.

Key switches: SOUND=true, NCANE=34, SHADOW=2048, EXPOSURE=1.15, TILT=0.3, PMAX=700.

[WORLD]
Logical world 320 by 160, fov 9 lens. The soil is a deformable height field on a 273x109 grid, half extents 136x54, at plane z 2.5. The ball has radius 37.5 and rests at z 37.5, sliding between x = -82 and x = 82. Canvas CSS width min(94vw, 640px), fixed 2:1, pixel ratio capped at 2.

[SOIL AND DEFORMATION]
Base height sums two fbm fields. The ball presses a 1.3 deep dent with 0.55 ridges beside it. A thorn punching in leaves a pit that also darkens the texture, depth clamped at 4. Soil textures are 1024x512: wet soil 36,25,18, dry soil 112,94,74, the dry layer gets cracks.

[BALL]
34 thorny canes, each a 26-point random walk resampled into 118 segments of 5 sides. Spines spiral along them, from fine hooks up to 6.5 long; 90 leaves. 22 roses, each 6 petal layers of 7,7,6,5,4,3 petals, so 32 per bloom, on a 14x14 grid, placed by the golden angle 2.39996. Colours interpolate with the wither amount d = throws / 7: petals #8e1428 to #1f1a19, canes #3d3c26 to #221d1a, spines #7a3b2b to #1b1613, leaves #2c4a2b to #26201c, rim #8c6c3c to #4e4638, background #120d0b to #0f0f0f, petal emissive #3a0510.

[WHAT 2.0 ADDS]
Soil that deforms as it is worked, snapped spines left in the ground (up to 700), withered petals fluttering down, camera tilt 0.3, a synthesised soil sound with haptics, drifting pollen and ash.

[INTERACTION AND SOUND]
Click the canvas to throw the switch; drag pulls the ball aside, and releasing on a new side counts as a throw. The soil sound runs at master gain 0.55 from a 0.5 second noise buffer, at least 0.025 between sounds; each hit decays over 0.09 seconds; puncture level 0.09, snap level 0.22. Haptics: 12 ms per throw, 8 ms per snap.

[STATE]
No localStorage. Public state fields: state,d,dT,toggles,x.

[SELF-CHECK BEFORE DELIVERY]
1. Seven throws wither the bloom completely.
2. Restart appears and resets the scene.
3. Petals fall layer by layer and settle.
4. Spines punch soil, leave pits, some snap.
5. Colour runs #8e1428 to #1f1a19.
6. Drag to the far side and release throws.
7. Space and Enter both throw.
8. Soil sound and vibration on impact.
9. Canvas is 2:1, fits a phone.
10. Console clean, no external URL.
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
  `prompts/thorn-switch.json`。
- 改完提示词后运行 `python3 scripts/build_prompt.py` 重新生成，再跑 `python3 scripts/check_prompts.py` 对账。

## 出处

原作：荆棘玫瑰 · Thorn Rose，宫水.com 出品，MIT 许可。
这份提示词由原作源码反推写成，规格数字与源码一一对应。
