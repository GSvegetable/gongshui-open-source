# Gongshui Open Source

宫水.com 的独立作品与开源 UI 组件源码。每件作品占 `projects/<slug>/` 一个目录，各自维护实现、资源、版本与许可；推送到 `main` 后由 GitHub Actions 组装并发布到 GitHub Pages。

- 作品站：<https://gsvegetable.github.io/gongshui-open-source/>
- 嵌入与公开 API：[docs/EMBEDDING.md](docs/EMBEDDING.md)
- 仓库归属、部署细节与质量门槛：[docs/REPOSITORY-GUIDE.md](docs/REPOSITORY-GUIDE.md)

## 作品

| 作品 | 源码 | 线上路径 | 版本 / 说明 |
|---|---|---|---|
| Pixel Daylight Switch | [projects/pixel-daylight-switch/](projects/pixel-daylight-switch/) | `/pixel-daylight-switch/` | npm 包 `3.1.1`；另含独立玻璃折射引擎 `glass-engine` |
| Pixel Orbit | [projects/pixel-orbit/](projects/pixel-orbit/) | `/`（`showcase.html`） | `1.2.4`；部署时映射到站点根 |
| 投稿者地球 Contributors Globe | [projects/contributors-globe/](projects/contributors-globe/) | `/contributors-globe/` | `1.3.0`；数据、贴图与依赖全部内置 |
| 收藏长廊 Bookmark Hall | [projects/bookmark-hall/](projects/bookmark-hall/) | `/bookmark-hall/` | `1.2.0` |
| 红 / Red | [projects/red/](projects/red/) | `/red/` | 以纯黑为作品本体的极简视觉实验 |
| 水银液态开关 Liquid Mercury Toggle | [projects/liquid-toggle/](projects/liquid-toggle/) | `/liquid-toggle/` | 默认 Math Evolution `2.0.4`；保留 1.7.3 / Math 3.1.0 / 4.0.0 |
| Chrome Cube | [projects/chrome-cube/](projects/chrome-cube/) | `/chrome-cube/` | 当前 V4；保留 V3、V5 |
| Marimba | [projects/marimba/](projects/marimba/) | `/marimba/` | 可触摸演奏的声音与视觉乐器 |
| Siri Glass | [projects/siri-glass/](projects/siri-glass/) | `/siri-glass/` | 当前 `2.2.1`；保留 2.3.0、2.4.0 |
| 荆棘玫瑰 / Thorn Rose | [projects/thorn-switch/](projects/thorn-switch/) | `/thorn-switch/` | 根目录 1.0，`versions/2.0/` 为 2.0（站点默认展示） |
| 像素八音盒 Pixel Music Box | [projects/pixel-music-box/](projects/pixel-music-box/) | `/pixel-music-box/` | `1.0.0`；8 根音齿 × 16 步的纸带八音盒，声音实时合成 |
| 像素喝水追踪器 Pixel Water Tracker | [projects/pixel-water-tracker/](projects/pixel-water-tracker/) | `/pixel-water-tracker/` | `2.0.0`；黄卡片上的像素水面，水线把数字切成深蓝与黄两截 |
| 花朵数字 Flower Numbers | [projects/flower-numbers/](projects/flower-numbers/) | `/flower-numbers/` | `2.0.0`；草地上用花朵拼出数字，`versions/2.0/` 为渐变花瓣版 |
| 罗马立柱 Roman Columns | [projects/roman-columns/](projects/roman-columns/) | `/roman-columns/` | `4.0.0`；程序建模的科林斯柱与葡萄藤柱，`versions/` 下共 4 个版本 |
| 雨林拉力 · 车内视角 Jungle Rally | [projects/jungle-rally/](projects/jungle-rally/) | `/jungle-rally/` | `3.0.0`；雨天森林拉力赛车内视角，`versions/2.0/` 为可驾驶的比赛版，`versions/3.0/` 为 AAA 版 |
| 像素收音机 Pixel Radio | [projects/pixel-radio/](projects/pixel-radio/) | `/pixel-radio/` | `1.0.0`；程序绘制的像素收音机，五个电台各有画面与实时合成的声音 |
| 3_sy 双轨卡片空间 | [projects/3-sy/](projects/3-sy/) | `/3-sy/` | [GSvegetable/3_sy](https://github.com/GSvegetable/3_sy) 的构建副本，源码改动先落在 3_sy 仓库 |

`projects/3-sy/` 由 Pages 工作流用 Vite 编译后发布在 `/3-sy/`，首页把它嵌在一个控制台小面板里。

## 目录

- `projects/<slug>/` —— 作品源码与资源。每件作品有独立入口 `index.html`、`embed.js` 与 README，历史版本放在该目录的 `versions/` 下。
- `projects/_embed/` —— 共享 iframe 嵌入运行时 `runtime.js`、暂停协议 `pause-shim.js`、宿主按钮协议 `work-commands.js`、本地化的 `vendor/three.min.js`（r128）与 `vendor/three-r149.min.js`（r149），部署到站点根 `/_embed/`。
- `docs/` —— 嵌入标准（EMBEDDING.md）、仓库指南（REPOSITORY-GUIDE.md）、历史迁移记录（MIGRATION-STATUS.md）。
- `.github/workflows/` —— 根部署工作流与各作品的质量 / 移动端构建 / npm 发布工作流。

## 发布

推送到 `main` 后，`.github/workflows/deploy-project-sites.yml` 会：

1. 在 `projects/3-sy/` 执行 `npm ci && npm run build`；
2. 把各作品组装进 `_site/`：`projects/pixel-orbit/` → 站点根，`projects/_embed/` → `/_embed/`，其余 → `/<slug>/`；
3. 校验 embed 入口与关键文件后部署到 GitHub Pages：<https://gsvegetable.github.io/gongshui-open-source/>。

`projects/` 前缀只存在于源码里，页面与嵌入地址里都不应出现它。

## 本地预览

作品都是纯静态页面。在仓库根运行：

```bash
python3 -m http.server 8000 --directory projects
```

然后打开对应目录，例如 <http://localhost:8000/red/>、<http://localhost:8000/pixel-orbit/showcase.html>、<http://localhost:8000/pixel-daylight-switch/preview.html>。`3-sy` 需要先 `npm install && npm run build`，或直接用 `npm run dev`。

## 许可

各作品按项目目录中的许可证及说明使用；本仓库没有统一许可证。
