## 1.0.1 — 2026-12-28

### Changed
- 进屋默认不再自动巡览：`walker.gd` 的 `touring` 改为 `false`，想看自动巡览在右上角点一下。
- 修正初始视线的高度：俯仰角原来按脚下（y=0）算，比眼睛高度多了约 13°，一睁眼看到的是天花板。现在统一按眼睛高度（`EYE`）算，巡览路线每一站的取景也跟着改对了。
- `index.pck` 换成修好的导出物（`walker.gdc` 换成源码 `walker.gd`，引擎运行时编译），`GODOT_CONFIG.fileSizes` 同步更新。
# Changelog

## 1.0.0 — 2026-12-26

### Added
- 白教堂区酒馆（Tavern 1888）Web 版接入作品仓库：Godot 4.8 导出物副本，`index.pck` 27.3 MB + `index.wasm` 32.0 MB。
- 入口页引入 `_embed/pause-shim.js`，接入站点暂停 / 静音协议。
- 补齐 `<title>`、meta description 与 og:title。
- 嵌入脚本 `embed.js`（`kind: 'dream-crossroad'`）。

### Validation
- `node tests/smoke.mjs` 检查入口页、脚本顺序、导出文件大小与 `GODOT_CONFIG.fileSizes` 一致、`embed.js`。
