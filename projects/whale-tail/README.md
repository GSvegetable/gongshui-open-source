# 鲸尾 · Whale Tail

DeepSeek 官方标志那只圆润蓝鲸的**尾巴**，单独作为一件作品：
一条从深海垂下的蓝色尾鳍，缓慢地左右摆动，可以拖动它，或者用方向键推它一把。

## 这件作品是什么

- 画面中央只有一条鲸尾——两片尾叶、中间一道 V 形缺口、上方一根向下收拢的尾柄。
- 没有鲸鱼的眼睛、鲸身和胸鳍，标志本身只以尾巴的形式出现。
- 背景是克制的深海：近黑 `#05070f` 到深蓝的垂直渐变，底部一条极暗的水平光带，
  几层几乎看不见的水波光斑在缓慢流动，加一层细颗粒。
- 整体气质是安静、克制的，没有按钮、没有文字装饰，所有交互都在画面里完成。

## 怎么做的

### 尾鳍：官方 path，离屏渲染 + 裁剪

官方 24×24 viewBox 的鲸鱼矢量路径原样内联在 `index.html` 里（`WHALE_PATH` 常量），
一个字符都没有改，也没有用 `<img>` 外链或任何外部资源。

1. 用 `new Path2D(WHALE_PATH)` 在一张 2048×2048 的离屏画布上填充，得到整只鲸鱼的高分辨率位图。
2. 把这张位图旋转进「尾轴坐标系」（尾柄竖直、鳍面接近水平），用 `Path2D` 裁剪出尾部：
   裁剪多边形由官方 path 的前一段（叶尖 → 缺口 → 左叶尖 → 鳍根）与后一段（鲸身右缘 → 右叶尖）
   加一条横切线拼成，因此眼睛、胸鳍、鲸身都进不来。
3. 再用 `ctx.beginPath(); ctx.rect(...); ctx.clip();` 在鳍根处横切一刀。
   官方 path 的 tab apex 是一个尖角，直接当切口会在尾柄侧面留下两根毛刺；
   切平之后鳍根成为一条平边，正好接上尾柄。
4. 切口两端的 x 不靠估算：启动时把官方 path 采样 1200 点，转换成尾轴坐标，
   取它与切线的真实交点，尾柄的底边就严格等于这段。

### 尾柄：程序化绘制

尾柄是一条用三次贝塞尔画出的渐收胶囊，底边就是上面那条切口。
它和尾鳍先一起画进同一张**形状遮罩**，用 `globalCompositeOperation = 'lighter'` 求并集——
两块在交界处的覆盖率天然互补，相加之后不会出现「贴纸感」的暗缝。
遮罩再统一上明暗（上暗下亮的竖向渐变），最后叠一层沿轮廓的 fresnel 高光。

### 摆动

按行水平位移的方式绘制尾鳍（190 条带），形成一条行波弯曲的曲线：
振幅用 `u^1.7` 从根部向尾尖增长，相位用 `-WAVE_K * u` 做出滞后，
所以根部几乎不动、尾尖摆得最大，像真的在游。周期 5.4 秒。

### 交互

| 操作 | 反应 |
| --- | --- |
| 横向拖动（鼠标 / 手指） | 顺着拖动的方向给一个冲量 |
| 点击 | 抖一下，尾尖溅出几粒白色小水珠（抛物线运动后淡出） |
| 方向键 ← / → | 左右各给一个冲量 |
| 宿主的「推一下」按钮 | 同样给一个冲量（`gongshui:work:command`） |

冲量走一个欠阻尼弹簧（ω₀ = 9.2，ζ = 0.16），所以会摆几下再衰减。

### 无障碍

- `prefers-reduced-motion: reduce` 时摆幅降到四分之一、去掉水珠、光斑几乎静止。
- canvas 上有一句 `aria-label` 说明画面和操作方式，并配了一段仅供读屏的文本。
- 支持 `devicePixelRatio`（上限 2），触摸时 `touch-action: none` 不会误触发页面滚动。

## 嵌入方式

作品本体是一个自包含的 `index.html`，直接打开即可。放进站点时用共享运行时：

```html
<script src="./projects/whale-tail/embed.js"></script>
```

`embed.js` 会加载 `../_embed/runtime.js`，在脚本所在位置插入一个 `16 / 9`、最小高度 `240px`
的 iframe 槽位（也可以用 `data-target` / `data-width` / `data-height` 覆盖）。
被嵌入的页面通过 `postMessage` 与宿主通信，宿主可以调用 `api.postMessage()` 下发指令。

页面同时遵守站点的两个协议：

- `../_embed/pause-shim.js`——宿主切到后台时暂停动画。
- `../_embed/work-commands.js`——宿主把详情面板上的按钮变成作品指令。

## 文件清单

```
projects/whale-tail/
├── index.html      作品本体（CSS / JS 全部内联，零外部依赖）
├── embed.js        站点嵌入入口（走共享 runtime）
├── tests/
│   └── smoke.mjs   零依赖结构检查
├── README.md
├── CHANGELOG.md
└── LICENSE
```

## 本地检查

```bash
node projects/whale-tail/tests/smoke.mjs
node scripts/quality-gate.mjs
```

`tests/smoke.mjs` 只用 Node 标准库：把内联脚本和 `embed.js` 丢进 `node:vm` 解析一遍，
确认没有外部 CDN、暂停协议排在协议桥之前、官方 path 原样在内联脚本里、
以及 `touch-action`、`devicePixelRatio` 上限、`prefers-reduced-motion` 这些约束都在。

## 版权与声明

鲸鱼标志 © DeepSeek / 深度求索，本作品为致敬性质的非官方作品，标志与品牌归其所有者所有。

本仓库的作品代码以 MIT 许可发布，见 [LICENSE](./LICENSE)。
