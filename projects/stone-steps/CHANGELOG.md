# Changelog

## 1.0.0 — 2026-12-25

### Added
- 石阶与白花（横版）1.0 基础版：程序化石阶、白花、草与苔藓，配合景深散景、环境光遮蔽、
  辉光、电影调色与颗粒的实时渲染。
- 2.0 写实版（`versions/2.0/`）：PMREM 环境光照、露珠、六种随机花瓣几何、凹凸与粗糙度贴图、
  512px 高频纹理、色散与边缘锐化、更多花蕊与苔藓、散落花瓣。
- 交互：按住画面滑动可把花压开，松手后缓缓回弹。
- 宿主命令协议（`gust` 阵风 / `calm` 静风，三秒后平滑回到常风）与暂停协议。
- 嵌入脚本 `embed.js`（`kind: 'stone-steps'`）与 `window.__stoneSteps` 状态接口。
- 两个版本都改用仓库内置的 three.js r128（`projects/_embed/vendor/three.min.js`），
  页面不再引用任何外部地址。

### Validation
- `node tests/smoke.mjs` 检查两个版本的文件、head 脚本顺序、本地 three r128 引用、
  无外部 URL、标题与描述、嵌入脚本、宿主命令桥，以及两个版本互不相同。
