# Changelog

## 0.3.0 - 2026-12-05

- 移除仅模拟外观的原生静态水银球交互。
- 将原作品 Mercury Switch V4 的 HTML 与 JavaScript 原样打包进 APK。
- 桌面小组件点击后打开沉浸式 Android WebView，直接运行原作 WebGL2 液态物理与镜面渲染。
- 启用硬件加速；原作品文件与网页仓库保持不变。
- 明确 Android RemoteViews 无法在桌面卡片内部承载 WebGL2 的平台限制。

## 0.2.0 - 2026-12-05

- 新增水银液态开关桌面小组件。
- 使用原生 Canvas / Bitmap 绘制金属胶囊与镜面水银球。
- 支持桌面点击切换 ON / OFF，并按组件实例保存状态。
- 保留原网页作品及原有各版本，不修改原作源码。

## 0.1.0 - 2026-12-05

- 建立 Android 原生项目骨架。
- 添加纯白空白 Activity。
- 添加首个可从系统桌面添加的原生小组件占位示例。
- 添加 GitHub Actions Debug APK 构建工作流。
