# AI 提示词 · 红 / Red

复制下面这段提示词，发给任何一个会写代码的 AI，它就会给你一件**规格与原作对齐**的作品：
同一个网格、同样的音高、同样的时间常量、同样的手感。

- 在线体验：<https://gsvegetable.github.io/gongshui-open-source/red/>
- 源码：<https://github.com/GSvegetable/gongshui-open-source/tree/main/projects/red>
- 许可：MIT（提示词随作品同许可发布）

## 怎么用

1. 复制整段提示词（一个代码块就是一整段，别拆开）。
2. 粘给你的 AI。如果它还没动手，就直接说「按这段提示词做，输出完整文件」。
3. 拿到产物自己打开跑一遍，对照提示词末尾的自查清单验收。

提示词里的数字不是估的，是从原作源码里逐条抠出来的：几何尺寸、配色色号、
音高与泛音权重、时间常量、交互键位，全部写死。只输出一个完整的 index.html（HTML + 内联 CSS + 内联 JS 全部塞进这一个文件）

## 中文提示词

```text
请写一个单文件 HTML 页面，这件作品的全部内容就是一整幅纯黑的画面。

只输出一个完整的 index.html（HTML + 内联 CSS 全部塞进这一个文件）。不要解释，直接给代码。

【硬约束，违反任意一条即算不合格】
1. 单文件零依赖：不引入任何 JS/CSS 库，不用 CDN，不用构建工具。
2. 零素材：不加载任何图片、字体、音频、视频；不要用 canvas 画任何东西。
3. 纯黑必须是作品自己显式画出来的：html、body 和承载画面的大容器三处背景都要显式写成纯黑，不能靠透明透出宿主页面的底色。把它放进白底 iframe 里，也必须是黑的。
4. 没有纹理、没有渐变、没有噪点、没有滤镜、没有阴影、没有高光。
5. 没有动画、没有过渡、没有闪烁，页面从打开到关闭完全静止。
6. 没有任何控件：没有按钮、没有文字、没有标题、没有图标、没有表单，连一个可见的光标变化都不要有。
7. 不联网、不读取任何外部数据、不使用 localStorage；页面里不需要任何脚本。
8. 同时适配独立打开、嵌在 iframe 里、手机竖屏横屏这三种情况。

【画面规格】
- 全片只有一种颜色：纯黑 #000000（CSS 里写 #000 也行）。
- 根元素写 color-scheme: dark；viewport meta 写成 width=device-width, initial-scale=1, viewport-fit=cover；theme-color 写成 #000000。
- html 与 body 宽高都是 100%，margin 归零，overflow 设为 hidden；body 再补一条 min-height: 100svh。
- 承载画面的大容器用 position: fixed 加 inset: 0，宽高 100%，背景显式为 #000000。
- 容器可以带一个 aria-label="红 / Red：纯黑" 的无障碍标注，它不渲染任何可见内容。
- 页面标题写 红 / Red。
- 页面在浏览器标签页、iframe 槽位、手机全屏里都应该无缝铺满：没有滚动条、没有白边、没有系统深色模式造成的色差，也没有刘海屏安全区露出的其它颜色。

【交互】
没有任何交互。不需要 pointer、click、keydown 等任何事件监听，也不放任何可聚焦元素。

【声音】
没有声音，不创建 AudioContext。

【状态与存储】
没有状态，没有存储。整份文件是一个静态页面，刷新之后没有任何变化。

【交付前自查，逐条确认】
1. 打开后整屏是纯黑 #000000，不是深灰，也不是透明。
2. 把页面放进白底 iframe 里，四周依然是纯黑，没有白边、没有滚动条。
3. html、body、容器三处都显式写了背景色。
4. 放大截图看每一个角落，RGB 都是 0 0 0，没有任何渐变、噪点或纹理。
5. 页面完全静止，没有任何动画、过渡或闪烁。
6. 页面上找不到任何可见的文字、按钮、图标或光标变化。
7. 手机上竖屏横屏都满屏纯黑，安全区不露出别的颜色。
8. 全文搜不到任何网址或远程引用。
9. 页面里没有脚本请求，也没有 localStorage，完全离线可用。
10. 浏览器控制台没有任何报错。
```

## English prompt

```text
Write a single-file HTML page whose entire content is one sheet of pure black.

Output exactly one complete index.html (HTML plus inlined CSS). No explanation, just the code.

[HARD CONSTRAINTS]
1. One file, zero dependencies: no JS or CSS libraries, no CDN, no build step.
2. Zero assets: load no image, font, audio or video file, and draw nothing on a canvas.
3. The black must be painted by the work itself: the html element, the body element and the container that holds the picture must each declare the black background explicitly. Never let a transparent page reveal the host page colour; inside a white iframe it still has to be black.
4. No texture, no gradient, no noise, no filter, no shadow, no highlight.
5. No animation, no transition, no flicker; the page is completely still.
6. No controls at all: no button, no text, no heading, no icon, no form, and not even a visible cursor change.
7. No network, no external data, no localStorage; the page needs no script at all.
8. It must work standalone, inside an iframe, and on a phone in both orientations.

[SCREEN SPEC]
- Exactly one colour on the whole page: pure black #000000 (writing #000 in CSS is fine).
- The root element sets color-scheme: dark; the viewport meta reads width=device-width, initial-scale=1, viewport-fit=cover; the theme-color meta is #000000.
- html and body are 100% wide and tall, margin 0, overflow hidden; body also sets min-height: 100svh.
- The picture container uses position: fixed with inset: 0, 100% width and height, and an explicit #000000 background.
- The container may carry aria-label="红 / Red：纯黑" for accessibility; it renders nothing visible.
- The document title reads 红 / Red.
- In a browser tab, in an iframe slot and on a phone full screen the page fills every pixel: no scrollbar, no white edge, no colour shift from the system dark theme, and nothing else showing through the notch safe area.

[INTERACTION]
No interaction. Do not register pointer, click or keydown listeners and do not place any focusable element.

[SOUND]
No sound, no AudioContext.

[STATE AND STORAGE]
No state, no storage. The file is a static page and a reload changes nothing.

[SELF-CHECK BEFORE DELIVERY]
1. The whole screen is pure black #000000, not dark grey, not transparent.
2. Dropped into a white iframe it is still pure black on every side, with no white edge and no scrollbar.
3. html, body and the container each declare the background colour explicitly.
4. Zoom into every corner: RGB is 0 0 0 everywhere, no gradient, no noise, no texture.
5. The page is perfectly still, with no animation, transition or flicker.
6. There is no visible text, button, icon or cursor change anywhere.
7. On a phone, portrait and landscape both fill the screen with black and the safe area shows no other colour.
8. The file contains no URL or remote reference.
9. No script request and no localStorage: the page works fully offline.
10. The console shows no errors.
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
  `prompts/red.json`。
- 改完提示词后运行 `python3 scripts/build_prompt.py` 重新生成，再跑 `python3 scripts/check_prompts.py` 对账。

## 出处

原作：红 / Red，宫水.com 出品，MIT 许可。
这份提示词由原作源码反推写成，规格数字与源码一一对应。
