# Changelog

## 1.0.0 — 2026-12-26

### Added
- 白教堂区酒馆（Tavern 1888）Web 版接入作品仓库：Godot 4.8 导出物副本，`index.pck` 27.3 MB + `index.wasm` 32.0 MB。
- 入口页引入 `_embed/pause-shim.js`，接入站点暂停 / 静音协议。
- 补齐 `<title>`、meta description 与 og:title。
- 嵌入脚本 `embed.js`（`kind: 'dream-crossroad'`）。

### Validation
- `node tests/smoke.mjs` 检查入口页、脚本顺序、导出文件大小与 `GODOT_CONFIG.fileSizes` 一致、`embed.js`。
