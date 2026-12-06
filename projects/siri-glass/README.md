# Siri Glass

新版 Siri 黑顶液态玻璃胶囊的独立 WebGL 预览。页面只保留气泡本身与下方暗色网格，不含控制面板、文案或其他 UI。

## 在线预览

https://gsvegetable.github.io/gongshui-open-source/siri-glass/

## 实现来源

本版以 [aaaa-zhen/glsl-playground](https://github.com/aaaa-zhen/glsl-playground) 的 `liquid-glass.html` 为底稿，直接保留其原始 GLSL 渲染核心和默认光学参数，包括圆角矩形 SDF、解析法线、透镜折射、RGB 色差、降采样与分离高斯模糊、上半部黑镜面、赤道亮线及玻璃边缘反光。

在原始实现之外，只做了展示层整理：移除调参面板、默认壁纸和 Siri Wave；改为全屏画布与低对比暗网格。黑色区域的默认边界沿用上游值（-1.00 到 -0.01），没有再把它缩成中线附近的一条窄黑缝。

## 后续调整

后续视觉微调应优先围绕气泡宽高比例、黑顶/玻璃交界、折射深度和边缘高光进行；不要在没有对照参考的情况下重写 shader 核心。

## 许可

主要渲染代码基于上游 MIT 项目修改，来源和版权信息见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
