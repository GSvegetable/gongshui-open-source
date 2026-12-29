# AI 提示词 · 刀光 · Blade Flash

复制下面这段提示词，发给任何一个会写代码的 AI，它就会给你一件**规格与原作对齐**的作品：
同一个网格、同样的音高、同样的时间常量、同样的手感。

- 在线体验：<https://gsvegetable.github.io/gongshui-open-source/blade-flash/>
- 源码：<https://github.com/GSvegetable/gongshui-open-source/tree/main/projects/blade-flash>
- 许可：MIT（提示词随作品同许可发布）

## 怎么用

1. 复制整段提示词（一个代码块就是一整段，别拆开）。
2. 粘给你的 AI。如果它还没动手，就直接说「按这段提示词做，输出完整文件」。
3. 拿到产物自己打开跑一遍，对照提示词末尾的自查清单验收。

提示词里的数字不是估的，是从原作源码里逐条抠出来的：几何尺寸、配色色号、
音高与泛音权重、时间常量、交互键位，全部写死。只输出一个完整的 index.html（HTML + 内联 CSS + 内联 JS 全部塞进这一个文件）

## 中文提示词

```text
请写一个单文件 HTML 网页，做一道划过屏幕的月牙刀光。手指或鼠标划过画布，拉出一条蓝白色的流光月牙，飞沫四溅并照亮地面；松手时沿原轨迹追加一记重斩。整幅画面是一个手写 WebGL 程序：刀身是带噪声的条带网格，飞沫是几千颗在显卡上按出生时间推算的点，地面的石板反光、冲击环与色差都在合成着色器里画出来。声音全部实时合成。

只输出一个完整的 index.html（HTML + 内联 CSS + 内联 JS 全部塞进这一个文件）。不要解释，直接给代码。

【硬约束】
1. 单文件零依赖：不引入任何 JS/CSS 库，不用 CDN，不用构建工具。
2. 零素材：不加载任何图片、字体、音频、视频文件。图形全部由 WebGL 画，声音全部实时合成。
3. 用 WebGL 上下文（不是 WebGL2），关掉抗锯齿；不支持时显示中文提示。
4. 移动端可用：画布设 touch-action: none，用 pointer 事件；尊重 prefers-reduced-motion: reduce，命中时关掉镜头抖动与闪光。
5. 不联网、不读外部数据；文件里搜不到任何外部网址。

【刀身：网格，不是贴图】
- 手势轨迹先等距重采样到 40 点并平滑，再重采样到 128 点；重采样本身做 5 遍三点平滑。
- 刀身宽度 = min(175, 34 + 轨迹长度 * 0.13)；3.0 版改成速度驱动：min(220, 36 + 长度 * 0.16 + 平均速度 * 40)，每点速度用位移除以时间差再除以 2500 归一化。
- 急弯处按曲率收窄：下限 14，上限取当前宽度，再做 24 遍平滑。
- 刃口、内芯、刀身分三层：刃口宽度随速度从 0.03 收到 0.018，内芯从 0.15 收到 0.1，刀身衰减从 1.4 收到 2.0。
- 侵蚀量在 0.9 的窗口内从刀尖推向刀尾，刀身颜色随速度由青蓝转白热。
- 轨迹总长不足 70 像素就不出刀。

【飞沫、命中与冲击】
- 粒子池上限 14000 颗（3.0 版 8000），位置在顶点着色器里按出生时间推算，CPU 只写出生参数。
- 拖动时每次移动撒 14 颗；命中瞬间额外爆出飞沫片与细雾。
- 命中点取刀身中段，触发 35 毫秒震动、镜头抖动 0.22 秒、缩放 1.03。
- 冲击环半衰 0.45 秒，命中闪光半衰 0.3 秒；地面在 y < 0.46 处画石板，并按模糊纹理反光。
- 3.0 版命中时爆出星形爆裂、体积光柱与一圈方向性冲击环，镜头朝冲击方向抖动。

【合成】
- 场景渲染进半浮点离屏纹理，不支持时退回 RGBA8；两级可分离高斯模糊，采样倍率分别是 4 与 16。
- 合成着色器里做色差、暗角 0.35、ACES 色调映射与胶片颗粒。
- 页面底色 #05040c，提示文字颜色 #cfc4ee。

【2.0 追加】
- 快速划一个「G」字：时间定格、裂纹蔓延、空间碎开露出深空、再猛然合拢。定格 1.65 秒，碎裂瞬间爆出 46 颗玻璃声，另有低频闷响。
- 识别条件：轨迹包围盒的宽与高都至少 80，且宽不超过高的 2.2 倍；碎块是边长 0.34 的 Worley 网格。
- 色调可在蓝白与墨黑之间切换。

【3.0 追加】
- 拖动时按实时速度驱动一层风声：噪声带通中心频率随速度从 400 升到 3400，增益上限 0.25。
- 整笔轨迹保留上限 600 点；实时拖尾只取最近 0.28 秒，重采样成 32 点。

【声音：全部实时合成】
- 主增益 0.7，混响 1.8 秒、湿度 0.3，噪声缓冲 2 秒。
- 破风：带通噪声从 500 扫到 5200 再回到 300。
- 金属鸣响：基频 1750 随刀长下降，泛音比 1,1.51,2.76,4.07,5.4，每个分音时长随序号缩短。
- 斩击瞬间在 0.07 秒之后触发。
- 飞沫碎响 8 声起步、按刀长系数增加，落在 2500 到 9000 之间。
- 长刀收尾三声低鸣 55,82.6,110.4。
- 刀长归一化用 (长度 - 120) / 1300。

【交互】
- 按住划过拉出刀光，松手沿原轨迹追加一记重斩。
- 页面打开 600 毫秒后自动演示一次弧线，任意触摸即取消演示。
- 没有键盘交互。

【状态与存储】
不写 localStorage，没有对外状态对象。

【交付前自查，逐条确认】
1. 鼠标或手指划过屏幕能拉出一道完整的月牙刀光。
2. 松手时同一轨迹上追加一记更亮的重斩。
3. 刀身有噪声纹理、锋利刃口和明显的蓝白配色。
4. 飞沫四溅并照亮地面石板。
5. 命中点有冲击环、色差与一次轻微镜头抖动。
6. 划动时是破风声，命中时是金属鸣响与碎响。
7. 2.0 里划一个 G 字能触发定格与空间碎裂。
8. 2.0 里色调能在蓝白与墨黑之间切换。
9. 手机上单手划动流畅，页面不会滚动，命中不闪屏。
10. 控制台没有报错；文件里搜不到任何外部网址。
```

## English prompt

```text
Build a single-file HTML page: a crescent blade flash across the screen. Dragging pulls a blue-white crescent and throws spray; releasing adds a heavier cut on the same path. The blade is a noisy triangle strip, the spray GPU-solved points, the floor and impact ring a composite shader. All sound is synthesised live.

Output exactly one index.html (HTML plus inlined CSS plus inlined JS). No explanation, just the code.

[HARD CONSTRAINTS]
1. One file, zero dependencies: no library, no CDN, no build step.
2. Zero assets: no image, font, audio or video file; graphics in WebGL, sound live.
3. WebGL context (not WebGL2), antialiasing off; Chinese message if WebGL is missing.
4. Mobile: touch-action: none, pointer events; honour prefers-reduced-motion: reduce.
5. No network, no external data, no external URL in the file.

[BLADE - A MESH, NOT A TEXTURE]
Path resampled to 40 points, smoothed, resampled to 128; the resampler runs 5 smoothing passes. Width = min(175, 34 + length * 0.13); 3.0 is speed-driven: min(220, 36 + length * 0.16 + average speed * 40), speed normalised by 2500. Curvature narrowing: floor 14, ceiling the width, 24 smoothing passes. Three layers - edge 0.03 to 0.018 with speed, core 0.15 to 0.1, body falloff 1.4 to 2.0. Erosion runs tip to tail over 0.9; paths under 70 pixels make no cut.

[SPRAY, IMPACT, RING]
Pool of 14000 points (8000 in 3.0), positions solved in the vertex shader from birth time. Each move drops 14 particles; impact throws sheets and mist. Mid-blade impact triggers 35 ms vibration, a 0.22 second shake and a 1.03 zoom. The ring decays over 0.45 seconds, the hit flash over 0.3 seconds; floor below y 0.46 is stone slabs lit by the blurred texture. The 3.0 edition adds a star burst, volumetric shafts and a directional ring.

[COMPOSITE]
Half-float offscreen target, RGBA8 fallback; two separable gaussian passes at downscale factors 4 and 16. The composite does chromatic aberration, a 0.35 vignette, ACES tone mapping and grain. Background #05040c, hint text #cfc4ee.

[2.0 ONLY]
A quick G freezes time, cracks spread, space shatters into deep space and snaps shut: freeze 1.65 seconds, 46 glass hits. Recognition needs a box at least 80 wide and 80 tall, width no more than 2.2 times height; shards are cells of 0.34. The palette toggles blue-white and ink black.

[3.0 ONLY]
Dragging drives a wind layer: band-passed noise, centre frequency 400 to 3400 with speed, gain capped at 0.25. The stroke keeps up to 600 points; the live trail renders the last 0.28 seconds resampled to 32 points.

[SOUND - ALL LIVE]
Master gain 0.7, reverb 1.8 seconds at wet 0.3, noise buffer 2 seconds. Wind is band-passed noise swept 500 to 5200 and back to 300. The metal ring has a base of 1750 falling with blade length and partials 1,1.51,2.76,4.07,5.4, each shorter than the last; the cut lands 0.07 seconds in. The spray crackle starts at 8 hits and scales with blade length. A long blade ends on three low tones 55,82.6,110.4. Length is normalised as (length - 120) / 1300.

[INTERACTION]
Hold and drag to pull the flash, release to add the heavy cut. One demo arc plays 600 milliseconds after load, cancelled by any touch. No keyboard control.

[STATE]
No localStorage, no public state object.

[SELF-CHECK BEFORE DELIVERY]
1. Dragging pulls a full crescent.
2. Release adds a brighter cut on the same path.
3. The blade shows noise, a sharp edge, blue-white.
4. Spray flies and lights the floor.
5. Impact has a ring, fringe, light shake.
6. Dragging hisses, the impact rings.
7. The 2.0 edition recognises a G and shatters space.
8. The 2.0 edition toggles blue-white and ink black.
9. Smooth on a phone, no scrolling.
10. Console clean, no external URL in the file.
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
  `prompts/blade-flash.json`。
- 改完提示词后运行 `python3 scripts/build_prompt.py` 重新生成，再跑 `python3 scripts/check_prompts.py` 对账。

## 出处

原作：刀光 · Blade Flash，宫水.com 出品，MIT 许可。
这份提示词由原作源码反推写成，规格数字与源码一一对应。
