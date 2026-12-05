# Gongshui Embed Standard

宫水的独立作品统一以独立页面运行；宿主网站不复制作品渲染器。公开嵌入入口使用项目的 `embed.js`，由加载器创建隔离 iframe。使用者不需要复制作品源码，也不需要依赖宫水.com。

## 最简单的嵌入方式

每个项目把对应的一行 script 放在希望作品出现的位置。加载器会自动创建容器：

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
```

每个 script 应放在各自希望显示作品的位置。若需要自己控制布局、尺寸或挂载时机，使用容器加 script：

```html
<div id="my-gongshui-work" style="width:100%;height:420px"></div>
<script
  src="https://gsvegetable.github.io/gongshui-open-source/red/embed.js"
  data-target="my-gongshui-work"
  data-loading="lazy"
  data-label="Red visual study">
</script>
```

## 统一加载器约定

新建的通用加载器使用共享运行时 `/_embed/runtime.js`。每个项目仍保留自己的入口与参数，不把所有作品强行做成同一种视觉或交互组件。

- `data-target`：挂载到指定容器 ID；不传时自动创建容器。
- `data-width`、`data-height`、`data-ratio`、`data-min-height`：布局尺寸。
- `data-label`：iframe 无障碍标题。
- `data-loading`：iframe 加载策略，默认 lazy。
- `data-lang`：初始语言。
- `data-timeout`：加载超时毫秒数。
- iframe 独立运行，避免作品 CSS、DOM 和运行时污染宿主页面。
- iframe 消息必须同时校验 `event.source` 和 `event.origin`。
- 挂载后在元素上提供 `.gongshuiEmbed`，并派发 `gongshui:embed:ready` 事件。
- 生命周期基础 API：`element`、`iframe`、`ready`、`destroy()`。通用运行时另提供 `postMessage(message)` 和 `onMessage(callback)`。
- `destroy()` 移除 iframe 和监听器；若容器由加载器创建则一并移除，若容器由使用者提供则恢复其原内容与内联样式。
- 各作品可以在基础 API 上提供专属控制方法，例如场景切换、收藏数据注入或开关状态控制。

## 项目专属 API

### Pixel Daylight Switch

`data-scene` 支持 `countryside`、`japanese-street`、`apartment`、`seaside`、`mountain-cabin`。加载后可调用 `api.setScene(scene)`。

### Pixel Orbit

`data-scene` 支持 `countryside`、`planet`、`world`；`data-composition` 支持 `art`、`full`。该项目保留自己的版本缓存与场景展示控制器。

### Contributors Globe

参数：`data-flag`、`data-pins`、`data-search`、`data-controls`。API：`selectWork(id)`、`onOpenWork(callback)`、`setNight(boolean)`、`setLanguage(lang)`。

### Bookmark Hall

通过 `setItems(array)` 注入 1–300 条公开记录。API：`setItems(items)`、`onOpen(callback)`、`setLanguage(lang)`、`controls.advance/back/openCurrent`。数据由集成方管理，组件不写入账号或浏览器存储。

### Liquid Mercury Toggle

API：`setChecked(boolean)`、`setGlow(color)`、`setDisabled(boolean)`、`setMode(mode)`、`setVersion(version)`、`toggle()`、`onChange(callback)`。

### Chrome Cube

默认嵌入当前 V4；可通过加载器返回的 API 调用 `setVersion('v3')` 或 `setVersion('v4')`。

### Red、Dual-Track Card Space、Marimba

提供标准 iframe 生命周期 API。Marimba 需要用户主动操作后才能启动声音；嵌入方不得尝试绕过浏览器的用户手势音频策略。

## 安全、隐私与许可

- 加载器不读取宿主账号、Cookie、localStorage 或 Supabase 凭据。
- 作品通过 iframe 与宿主 DOM/CSS 隔离；通信只通过显式消息接口。
- 不要把不可信用户数据拼接为 HTML；注入作品的数据必须按项目 schema 校验。
- 各项目按自身目录中的许可证和说明使用；本仓库没有统一许可证。Liquid Mercury Toggle 保留作者版权，本目录不额外授予再分发或商用许可。第三方图片、贴图、图标、地理数据和依赖库不因位于仓库中而自动获得授权。使用者应核对对应声明，并确保对自己传入的内容拥有展示权。

## 维护规则

新增作品必须先在独立作品目录中完成实现，并提供 `embed.js`、独立入口、README、许可说明及加载验证。网站仓库只登记作品元数据、卡片、详情面板与宿主业务适配；禁止复制作品的 Canvas/WebGL 渲染核心。对特殊交互作品，专属 API 应留在作品自己的 embed loader 中，网站侧只调用公开 API。
