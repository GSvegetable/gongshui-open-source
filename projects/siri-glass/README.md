# Siri Glass

一个独立的 WebGL 液态玻璃视觉实验：上半部为黑色镜面，下半部为透明折射玻璃，背景只保留细网格。

## 预览

https://gsvegetable.github.io/gongshui-open-source/siri-glass/

## 运行

通过 HTTPS 或本地静态服务器打开 index.html。页面为单文件 WebGL 实现，无运行时依赖。

## 可微调参数

index.html 中的 PARAMS 集中管理气泡宽高比例、位置。片元着色器顶部集中管理折射强度、折射带宽、dome、色差、模糊、黑色区域边界和边缘反光。后续视觉微调优先从这些常量开始。

## 参考项目

- [iyinchao/liquid-glass-studio](https://github.com/iyinchao/liquid-glass-studio) — MIT，约 882 Stars；参考液态玻璃折射与光学参数体系。
- [aaaa-zhen/glsl-playground](https://github.com/aaaa-zhen/glsl-playground) — MIT，约 89 Stars；参考 Siri 黑顶镜面、玻璃下半部、赤道亮线与 GLSL 渲染思路。

本作品为独立实现，不复制上述项目的完整源文件；项目名、作者与仓库链接保留在此作为技术参考致谢。
