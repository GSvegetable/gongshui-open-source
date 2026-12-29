# AI 提示词 · 投稿者地球 · Contributors Globe

复制下面这段提示词，发给任何一个会写代码的 AI，它就会给你一件**规格与原作对齐**的作品：
同一个网格、同样的音高、同样的时间常量、同样的手感。

- 在线体验：<https://gsvegetable.github.io/gongshui-open-source/contributors-globe/>
- 源码：<https://github.com/GSvegetable/gongshui-open-source/tree/main/projects/contributors-globe>
- 许可：MIT（提示词随作品同许可发布）

## 怎么用

1. 复制整段提示词（一个代码块就是一整段，别拆开）。
2. 粘给你的 AI。如果它还没动手，就直接说「按这段提示词做，输出完整文件」。
3. 拿到产物自己打开跑一遍，对照提示词末尾的自查清单验收。

提示词里的数字不是估的，是从原作源码里逐条抠出来的：几何尺寸、配色色号、
音高与泛音权重、时间常量、交互键位，全部写死。只输出一个完整的 index.html（WebGL2 + 内联着色器 + 内联 JS）

## 中文提示词

```text
请写一个单文件 HTML 网页，做一颗像素风的 3D「投稿者地球」：球体由 globe.gl（three.js）渲染，每位投稿者是一枚插在坐标上的头像或国旗图钉；地球贴图不用照片，而是拿国界数据在 Canvas 上现画成 720×360 的小图，再靠像素化放大和片元着色器抖动做出像素画质感。

只输出一个完整的 index.html（HTML + 内联 CSS + 内联 JS）。globe.gl 与 three.js 运行库整段内联。不要解释，直接给代码。

【硬约束，违反任意一条即算不合格】
1. 单文件、零远程依赖：文件里不许出现任何外部网址，运行时不联网。
2. 画面素材必须外置且可替换（见下节），缺了就降级：不许白屏、不许报错卡死，必须给说明文字。
3. 像素风两步：renderer 的 pixelRatio 设成 1/3（画布宽小于 600 时 1/2），CSS 加 image-rendering: pixelated；再在球面材质片元着色的 #include <dithering_fragment> 之后接 2×2 有序抖动 + 7.0 阶量化（抖动幅度 0.7）。两步各自 try/catch，失败只少点味道。
4. 没有 WebGL 或运行库加载失败：隐藏画布，退化成纯投稿者名单 + 一行说明。
5. 名字、备注、城市一律用 textContent 写入，禁止 innerHTML 拼接。
6. prefers-reduced-motion: reduce 时不自动旋转、不接陀螺仪倾斜。
7. 不写 localStorage、不存 cookie，状态全在内存。

【素材与数据（离不开外部素材，逐条落实并写清降级）】
1. 国界：Natural Earth 1:110m admin-0 countries 的 GeoJSON（177 个 feature，约 820 KB），属性里能取到 ISO_A2_EH 或 ISO_A2。缺失就切照片地球（第 5 条）。
2. 国旗：61 面按 ISO 两位国家码命名的扁平 SVG（900×600，3:2，如 CN.svg / JP.svg），来源类别是开放授权的旗帜图标集。单面加载失败用国家码首字母方块顶上，不留破图。
3. 头像：可选的安全连接图片地址（默认按 GitHub 用户名拼 96px 头像）。加载失败就撤掉图片、露出姓氏首字母；没头像的投稿者自动改用国旗图钉。
4. 坐标表：内置 61 条国家码到 [纬度, 经度] 的中心点表；数据没写经纬度就用它，既不在表里又没坐标的条目静默丢弃。
5. 照片地球（只在没有国界数据时用）：2048×1024 的四张公有领域影像——白天真彩、夜光城市灯光、灰度地形起伏、星空底。

【地球与贴图】
- 球半径 GLOBE_R = 100；图钉 htmlAltitude 0.012，落点按 1.01 倍球半径算。
- 像素贴图 720×360：x = (lng + 180) / 360 × W，y = (90 - lat) / 180 × H；画 Polygon / MultiPolygon 的每个环，evenodd 填充。
- 有投稿者的国家（ISO_A2_EH 或 ISO_A2 命中）最后再画一遍：亮色填充、边线 1.2；普通国家边线 0.7、颜色 rgba(40,58,30,.55)。
- 白天盘：海 #1b2452 → #273381 → #1b2452；陆地 #eef3ec → #dde7da → #6b8a58 → #7c9a4e → #a3a655 → #6e9444 → 折回；命中国家填 #f0a52c、边 #ffd36a。
- 夜晚盘：海 #0a0e2a → #121a44；陆地 #59648f → #46517e → #1f2b55 → #25326a → 折回；命中国家填 #ffd36a、边 #fff2b8。
- 星空底 2048×1024：底色 #0b1030，固定种子 20261113 的线性同余随机撒 520 颗，8% 金 #ffd36a、22% 蓝 #8fb8ff、其余纸白，尺寸 2 或 3 像素。
- 大气 atmosphereColor #8fb8ff，altitude 有边界数据时 0.12、照片模式 0.18。

【相机与图钉】
- 开场：点到 lat 22、lng = 投稿者平均经度（空数据时 105）、altitude 4；80ms 后 2200ms 飞到 altitude 2.3。
- 选中：飞到该点 altitude 1.5 用 1100ms，同时停自动旋转；取消选中 1500ms 后恢复，拖动结束 5000ms 后恢复。
- controls：autoRotateSpeed 0.4，minDistance 160，maxDistance 600。
- 图钉：头像 44×44、纯国旗 42×30；有头像时右下角再压一枚 22×15 小旗；3px 墨框 #080808、纸底 #f5ecd9、硬阴影 3px 3px 0 #080808；hover 与选中放大 1.12。
- 背面隐藏：余弦大于半径比加 0.015 才算朝向镜头，其余透明度 0 且不接点击。
- 同坐标重叠：按四舍五入后的经纬度分组，半径 r = min(4, 1.4 + 人数 × 0.35)，均分到圆周上，纬度钳到 ±85。
- 信息卡：56×56 头像加姓名，只展示不可点；点空白收起（位移 8px 以上算拖动不算点击）；Esc 也收起。
- 陀螺仪：相对倾角除 18 归一，幅度 3.2° 与 2.2°，阻尼 0.08 每帧，scale 1.05，1500ms 无事件就停。
- 搜索栏在左下：模糊匹配（去空白、按顺序找字符）name / github / countryName / city / note；有输入才弹名单；拖动地球时收起，15000ms 后展开。

【数据契约】
- JSON 形如 contributors 数组：必填 name、country（ISO 两位）；可选 github（1 到 39 位 A-Za-z0-9-）、avatar、city、lat、lng（保留两位小数，约 1km）、pin（avatar 或 flag，无头像默认 flag）、works（最多 8 条字符串）、note（截到 120 字）；name 截到 40。缺必填、国家码非法或落不到坐标的条目静默跳过。
- 国名优先用 Intl.DisplayNames 本地化，失败回退内置中文表。

【交付前自查，逐条确认】
1. 打开先出加载条，随后球从 altitude 4 飞到 2.3。
2. 贴图是现画的像素世界：命中投稿者的国家亮成琥珀色并有 1.2 边线。
3. 放大后是方块像素、无半像素毛边；明暗是 7 级色阶加网点。
4. 点图钉：相机飞过去、信息卡升起、自动旋转停住。
5. 球背面的图钉消失，转回来重现。
6. 同一城市的两人围成一圈，不互相压住。
7. 搜索框输入两个字母能命中对应作者；空输入时名单不显示。
8. 删掉国界 GeoJSON：自动切照片地球且不报错。
9. 删掉某面国旗：该图钉显示首字母方块，无破图。
10. 全文没有外部网址，控制台无报错。
```

## English prompt

```text
One single-file HTML page: a pixel-art 3D contributors globe. globe.gl (three.js) draws the sphere; pins are avatars or flags; the texture is painted on canvas from boundary data at 720×360.

Output one index.html, runtime inlined, no explanation.

[HARD CONSTRAINTS]
1. One file, zero remote dependency: no external URL, no network. Assets are external and swappable; when missing, degrade - never a blank page.
2. Pixel look: pixelRatio 1/3 (1/2 under 600 wide) + image-rendering: pixelated; 2×2 dither + 7.0-level quantization (0.7) after #include <dithering_fragment>; try/catch.
3. No WebGL or load failure: canvas hidden, contributor list as text plus one line.
4. textContent only, never innerHTML; prefers-reduced-motion: reduce - no rotation, no gyro; no localStorage.

[ASSETS AND FALLBACKS]
1. Natural Earth 1:110m admin-0 countries GeoJSON (177 features, about 820 KB) with ISO_A2_EH or ISO_A2. Missing: photo globe (5).
2. 61 flat flag SVGs named by ISO code (900×600, 3:2, e.g. CN.svg) from an openly licensed set; a failed one shows the initial tile.
3. Avatar: optional secure image address (default 96px GitHub avatar); on error the initial letter; none means a flag pin.
4. A built-in table of 61 country centres; entries without lat/lng use it, others dropped.
5. Photo globe (no GeoJSON): four 2048×1024 public-domain images - day, night lights, relief, stars.

[GLOBE AND TEXTURE]
- Radius GLOBE_R = 100; pins at htmlAltitude 0.012, on 1.01 × radius.
- Texture 720×360: x = (lng+180)/360×W, y = (90-lat)/180×H, evenodd fill.
- Contributor countries (ISO_A2_EH or ISO_A2) painted last, bright, stroke 1.2; others 0.7.
- Day: sea #1b2452→#273381→#1b2452; land #eef3ec→#dde7da→#6b8a58→#7c9a4e→#a3a655→#6e9444→back; matched #f0a52c, stroke #ffd36a.
- Night: sea #0a0e2a→#121a44; land #59648f→#1f2b55→#25326a→back; matched #ffd36a, stroke #fff2b8.
- Stars 2048×1024 on #0b1030, seed 20261113, 520, 8% #ffd36a, 22% #8fb8ff; atmosphere #8fb8ff at 0.12 (0.18 photo).

[CAMERA, PINS, INPUT]
- Opening: lat 22, lng = mean contributor longitude (105 when empty), altitude 4, 80ms later 2.3 over 2200ms.
- Select: altitude 1.5 in 1100ms; autoRotateSpeed 0.4, minDistance 160, maxDistance 600; rotation back 1500ms / 5000ms.
- Pins: avatar 44×44, flag 42×30, extra 22×15 badge; 3px #080808 border, #f5ecd9 paper, shadow 3px 3px 0 #080808.
- Far side hidden when cosine <= radius ratio + 0.015; overlaps sit on a circle, r = min(4, 1.4+count×0.35).
- Card 56×56 avatar + name; tap empty space or Escape closes (8px move is a drag).
- Search: fuzzy match name, github, city, note; drag collapses it, reopens after 15000ms.

[DATA]
- JSON array: required name, country (ISO two letters); optional github, avatar, city, lat, lng, pin, works, note (cut at 120).

[SELF-CHECK]
1. On open a loading line; the globe flies 4 → 2.3.
2. Contributor countries glow amber, 1.2 stroke.
3. Zoomed in: blocky, no half-pixel fringe.
4. Click a pin: camera flies, card rises.
5. Far-side pins vanish and return.
6. One city, several contributors: a ring.
7. Two letters typed find the author.
8. No GeoJSON: photo globe, no error.
9. No flag: initial tile, no broken image.
10. No external URL; console clean.
```

## 复刻件会跟原作有哪些差别

复刻件把 globe.gl / three.js 运行库整段内联成一个 HTML，像素贴图仍由国界数据现画。原作仓库自带三样外置素材（Natural Earth 1:110m 国界 GeoJSON、61 面 ISO 旗帜 SVG、四张 2048×1024 地球影像），复刻件没有这些文件时走写实照片降级路径，天空、陆地配色与像素化的味道会明显不同；宫水.com 的嵌入协议与实验室页不属于作品本体。

## 验收清单

照提示词末尾那份自查清单过一遍。复刻件与原作**不会逐像素相同**——渲染器、字体、
浏览器的实现，以及 AI 对「同样手感」的理解，都会有差别；但几何、音高、时间常量
这些硬指标应该对得上。

## 这份提示词是怎么维护的

- 唯一真源：`prompt.zh.txt` 与 `prompt.en.txt`（纯文本，可直接复制）。
- 规格清单：`spec.json`，列出提示词里写死的每一个常量，自动检查会拿它跟源码对账。
- 生成物：`prompt.js`（机器可读）、本文件、宫水.com 详情面板「复制提示词」按钮用的
  `prompts/contributors-globe.json`。
- 改完提示词后运行 `python3 scripts/build_prompt.py` 重新生成，再跑 `python3 scripts/check_prompts.py` 对账。

## 出处

原作：投稿者地球 · Contributors Globe，宫水.com 出品，MIT 许可。
这份提示词由原作源码反推写成，规格数字与源码一一对应。
