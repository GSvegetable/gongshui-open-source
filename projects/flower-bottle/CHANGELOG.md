## 1.0.1 — 2026-12-28

### Changed
- 嵌入入口 `embed.js` 的默认版本改成 3.0 原版（站点详情面板的默认版本也跟着改成 3.0）。

# Changelog

## 1.0.0 — 2026-12-26

### Added
- 瓶中花（Flower in a Bottle）接入作品仓库：3.0 原版（`versions/3.0/`）与 4.0 生长版（根目录 `index.html`）。
- 4.0 新增 `grow` 时间轴：9 秒内从空气泡长成瓶中的花；双击或宿主 `replay` 命令重新生长。
- 两个版本接入 `_embed/pause-shim.js`（暂停 / 静音）与 `_embed/work-commands.js`（`reset` 复位视角，4.0 另有 `replay`）。
- 嵌入脚本 `embed.js`（`kind: 'flower-bottle'`，`setVersion('v3' | 'v4')`）。

### Validation
- `node tests/smoke.mjs` 检查两版本文件、脚本顺序、无外部 URL、标题与描述、宿主命令、4.0 独有的切片生长逻辑，以及 `embed.js` 的版本映射。
