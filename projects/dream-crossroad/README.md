# 白教堂区酒馆 · Tavern 1888

1888 年白教堂区（Whitechapel）工人阶层酒馆的 public bar 内景。工程用 Godot 4.8 搭建，导出为 WebGL2（Compatibility 渲染器），第一人称在屋里走动：进门默认自由走动，想看自动巡览（门口 → 吧台 → 壁炉 → 窗 → 绕回）就在右上角点一下，随时可以用摇杆或 WASD 接管。

| | |
|---|---|
| 在线演示 | <https://gsvegetable.github.io/gongshui-open-source/dream-crossroad/> |
| Godot 工程 | <https://github.com/GSvegetable/dream-crossroad> |
| 版本 | 1.0.1 |

## 目录说明

这个目录是 `GSvegetable/dream-crossroad` 仓库 `docs/` 的 Web 导出物副本，只做了两处适配：

1. 入口页在 `<body>` 开头引入仓库共享的 `_embed/pause-shim.js`，接入站点的暂停 / 静音协议（卡片滚出屏幕或关闭作品时，AudioContext 挂起、rAF 冻结）；
2. 补齐 `<title>`、meta description 与 og:title。

导出物体积：`index.pck` 27.3 MB、`index.wasm` 32.0 MB、`index.js` 283 KB。重新导出时把 `docs/` 里的文件整体覆盖过来，保留 `index.html` 里的 pause-shim 一行即可。

## 这次动过导出物里的什么

`index.pck` 里的 `walker` 脚本换成了修好的源码（原来是编译过的 `walker.gdc`），改了两处：

1. **默认不巡览**：`touring` 初始为 `false`，进屋就是自由走动；右上角按钮仍然可以打开自动巡览。
2. **视线按眼睛高度算**：俯仰角原来拿脚下（y=0）当基准，比眼睛高度低了约 13°，一睁眼整屏都是天花板。

这两处都写在 `project/walker.gd` 里——`project/` 才是真正的工程源，仓库里这份只是导出物副本。

## 操作

| 操作 | 手机 | 电脑 |
|---|---|---|
| 走 | 左半屏按住拖动（摇杆出现在手指按下的位置） | W A S D / 方向键 |
| 转头 | 右半屏拖动 | 按住鼠标拖动 |
| 巡览 / 自由 | 右上角按钮切换 | 右上角按钮切换 |
| 重新走一遍 | 右下角「从头走」 | 右下角「从头走」 |

## 运行方式

- 本地预览：`python3 -m http.server 8000 --directory projects`，访问 `http://localhost:8000/dream-crossroad/`。因为用 wasm 与 fetch 载入 `.pck`，必须经 HTTP(S) 打开，`file://` 不行。
- 嵌入站点：

```html
<script src="https://gsvegetable.github.io/gongshui-open-source/dream-crossroad/embed.js"></script>
```

## 测试

`node tests/smoke.mjs` —— 检查入口页、pause-shim 顺序、导出文件大小与 `GODOT_CONFIG.fileSizes` 一致、标题与描述、`embed.js`。
