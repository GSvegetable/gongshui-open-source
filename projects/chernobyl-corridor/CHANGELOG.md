# Changelog

## 1.0.0 — 2026-12-29

### Added
- 切尔诺贝利辐射走廊（Chernobyl Corridor）接入作品仓库：1.0 基础版（根目录 `index.html`）、2.0 照片级（`versions/2.0/`）、3.0 照片级 2（`versions/3.0/`，默认）。
- 三个版本各自是一份自足的 WebGL2 单文件：走一段废墟走廊，拖动环顾，用底部的按钮 / 轮盘前后走动。
- 2.0 补上体积光束、悬浮尘埃、材质凹凸、ACES 调色、泛光与胶片颗粒，停手后自动精修画质。
- 3.0 加上昼夜切换与手持手电筒（光锥、衰减、体积光束与投影），底部换成滚轮式移动轮盘。
- 嵌入脚本 `embed.js`（`kind: 'chernobyl-corridor'`，`setVersion('v1' | 'v2' | 'v3')`，默认 3.0）。

### Validation
- `node tests/smoke.mjs` 检查三份版本文件、暂停协议位置、无外部 URL、标题与描述，以及 `embed.js` 的版本映射。
