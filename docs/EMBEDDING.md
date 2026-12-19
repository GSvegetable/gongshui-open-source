# Gongshui Embed Standard

宫水的独立作品以独立页面运行。宿主网站不复制作品渲染器。每件作品提供稳定的公开 `embed.js` 入口，第三方网站不需要复制作品源码，也不依赖宫水.com。

## 最简单的嵌入方式

把对应的一行 script 放在希望作品出现的位置。加载器会创建响应式容器：

```html
<!-- Pixel Daylight Switch -->
<script src="https://gsvegetable.github.io/gongshui-open-source/pixel-daylight-switch/embed.js"></script>

<!-- Pixel Orbit -->
<script src="https://gsvegetable.github.io/gongshui-open-source/embed.js" data-scene="planet" data-composition="full"></script>

<!-- Contributors Globe -->
<script src="https://gsvegetable.github.io/gongshui-open-source/contributors-globe/embed.js" data-pins="0" data-controls="0" data-search="0"></script>

<!-- Bookmark Hall -->
<script src="https://gsvegetable.github.io/gongshui-open-source/bookmark-hall/embed.js" data-controls="0"></script>

<!-- Red -->
<script src="https://gsvegetable.github.io/gongshui-open-source/red/embed.js"></script>

<!-- Liquid Mercury Toggle -->
<script src="https://gsvegetable.github.io/gongshui-open-source/liquid-toggle/embed.js"></script>

<!-- Dual-Track Card Space -->
<script src="https://gsvegetable.github.io/gongshui-open-source/3-sy/embed.js"></script>

<!-- Chrome Cube -->
<script src="https://gsvegetable.github.io/gongshui-open-source/chrome-cube/embed.js"></script>

<!-- Marimba -->
<script src="https://gsvegetable.github.io/gongshui-open-source/marimba/embed.js"></script>

<!-- Siri Glass -->
<script src="https://gsvegetable.github.io/gongshui-open-source/siri-glass/embed.js"></script>

<!-- Thorn Rose -->
<script src="https://gsvegetable.github.io/gongshui-open-source/thorn-switch/embed.js"></script>

<!-- Pixel Music Box -->
<script src="https://gsvegetable.github.io/gongshui-open-source/pixel-music-box/embed.js"></script>
```

每个 script 应放在各自希望显示作品的位置。需要精确控制布局、尺寸或挂载时机时，使用容器加 script：

```html
<div id="my-gongshui-work" style="width:100%;height:420px"></div>
<script
  src="https://gsvegetable.github.io/gongshui-open-source/red/embed.js"
  data-target="my-gongshui-work"
  data-loading="lazy"
  data-label="Red visual study">
</script>
```

## 统一合同

十二件作品均提供独立的 `embed.js` 入口，默认使用跨域 iframe 隔离宿主 DOM、CSS 和运行时。每件作品保留自己的专属参数和 API，不强迫作品拥有相同的视觉、交互或数据模型。

共享 iframe 运行时位于 `/_embed/runtime.js`。Pixel Daylight Switch、Pixel Orbit、Contributors Globe、Bookmark Hall、Red、Chrome Cube、Marimba、Siri Glass、Thorn Rose、Pixel Music Box 和 Dual-Track Card Space 的 loader 使用该运行时。Liquid Mercury Toggle 保留独立 loader，因为它需要管理多个已加载版本的 iframe 缓存；它遵循相同的公开生命周期和消息来源校验约定。

基础 API：
- `element`、`iframe`、`ready`
- `postMessage(message))、`onMessage(callback)`
- `destroy()`

共享运行时支持 `data-target`、`data-width`、`data-height`、`data-ratio`、`data-min-height`、`data-label`、`data-loading`、`data-lang` 和 `data-timeout`。`data-frame-class` 与 `data-ready-on-load` 是宫水网站预览适配选项。

## 暂停协议（宿主省算力）

宿主可以给作品 iframe 发两条消息，让不可见或超出预算的作品停掉渲染循环：

- `{ type: 'gongshui:embed:pause' }` —— 作品的 requestAnimationFrame 循环暂停，画布保留最后一帧
- `{ type: 'gongshui:embed:resume' }` —— 继续渲染

作品页在 `<head>` 最前面加载 `/_embed/pause-shim.js` 即自动支持（它排队暂停期间的 rAF 回调，恢复时用原生 rAF 重放）。Dual-Track Card Space 在自己的主循环里响应这两条消息；Pixel Orbit 由 `showcase.html` 把内部作品页 `display:none` 收起。没有装 shim 的作品会忽略消息，不影响既有行为。

## 项目专属 API

### Pixel Daylight Switch

`data-scene` 支持 `countryside`、`japanese-street`、`apartment`、`seaside`、`mountain-cabin`。API：`setScene(scene)`。渲染器始终留在独立 preview iframe 中。

### Pixel Orbit

`data-scene` 支持 `countryside`、`planet`、`world`；`data-composition` 支持 `art`、`full`。作品保留专用版本缓存与场景展示控制器。

### Contributors Globe

参数：`data-flag`、`data-pins`、`data-search`、`data-controls`、`data-contributors-src`、`data-submit-url`。API：`selectWork(id)`、`onOpenWork(callback)`、`setNight(boolean)`、`setLanguage(lang)`。

### Bookmark Hall

通过 `setItems(array)` 注入最多 300 条公开记录。API：`setItems(items)`、`onOpen(callback)`、`setLanguage(lang)`、`controls.advance/back/openCurrent`。数据由集成方管理，组件不写入账号或浏览器存储。

### Liquid Mercury Toggle

参数：`data-engine`、`data-checked`、`data-disabled`、`data-glow`。API：`setChecked(boolean)`、`setGlow(color)`、`setDisabled(boolean)`、`setMode(mode)`、`setVersion(version)`、`toggle()`、`onChange(callback)`。已加载版本会保留在 iframe 缓存中，回切不重复加载。

### Chrome Cube

默认嵌入 V4；网站适配器可在保留的 iframe 容器内切换 V3/V4。

### Red、Dual-Track Card Space、Marimba、Siri Glass、Thorn Rose

提供标准 iframe 生命周期 API。Marimba 必须由用户主动操作后启动声音；嵌入方不得尝试绕过浏览器的用户手势音频策略。

Thorn Rose 的 `embed.js` 默认嵌入 2.0（`versions/2.0/index.html`）；1.0 仍可直接用 iframe 打开 `/thorn-switch/`。

### Pixel Music Box

提供标准 iframe 生命周期 API。声音必须由用户主动操作后才会开始（浏览器自动播放策略）：嵌入方不得尝试绕过这一限制。`?lang=zh-CN|en|ja` 切换界面文案；被宿主暂停时走带停住。

## 安全、隐私与许可

- iframe 不读取宿主账号、Cookie、localStorage 或 Supabase 凭据。
- 接收消息必须同时校验 `event.source` 和 `event.origin`，并验证消息类型与字段。
- 不把不可信用户数据拼接为 HTML；注入数据必须按项目 schema 校验。
- 默认懒加载；重型作品只在接近可视区域或用户主动打开时加载。
- 每个项目按自身目录中的许可证和说明使用。仓库没有自动覆盖所有作品的统一授权；第三方图片、贴图、图标、地理数据和依赖库也不会因位于仓库中而自动获得商用授权。

## 维护规则

新增作品必须放在独立作品目录中，并提供 `embed.js`、独立入口、README、CHANGELOG、许可说明和加载验证。网站仓库只登记作品元数据、卡片、详情面板与宿主业务适配；禁止复制作品的 Canvas/WebGL 渲染核心。专属 API 必须由作品自己的 loader 明确提供，网站侧不得访问 iframe 内部 DOM。
