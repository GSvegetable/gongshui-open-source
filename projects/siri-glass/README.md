# Siri Glass

新版 Siri 黑顶液态玻璃胶囊的独立 WebGL 复刻。页面只保留气泡本身与下方网格，不含控制面板、文案或其他 UI。

## 在线预览

https://gsvegetable.github.io/gongshui-open-source/siri-glass/

## 实现方式

本版直接以 [aaaa-zhen/glsl-playground](https://github.com/aaaa-zhen/glsl-playground) 的 `liquid-glass.html` 为主要技术参考，沿用其圆角矩形 SDF、解析法线、透镜折射、双通道色差、两次降采样与分离高斯模糊、黑色上半镜面和底部玻璃边缘处理。

移除了原项目的控制面板、壁纸上传、Siri Wave 动画及其他演示内容；保留单一气泡和网格背景。为避免 GLSL 中反向边界的 `smoothstep` 未定义行为，对边缘遮罩做了等价的有序重写。黑色/玻璃分界收窄到气泡中线，顶部压至近纯黑。

## 核心参数

`index.html` 中的 `PARAMS` 集中管理后续调参：

| 参数 | 当前值 | 含义 |
|---|---:|---|
| `halfX` / `halfY` | 0.37 / 0.25 | 气泡宽高比例 |
| `corner` | 1.00 | 胶囊圆角 |
| `refraction` | 200 | 折射强度 |
| `band` | 170 | 折射作用带宽 |
| `dome` | 0.40 | 球面深度 |
| `aberration` | 10 | 色差 |
| `blur` | 1.8 | 背景模糊 |
| `zoom` | 1.00 | 中心放大 |
| `topDarken` | 1.00 | 顶部黑镜强度 |
| `black0` / `black1` | -0.018 / 0.018 | 黑色与玻璃的过渡边界 |
| `edgeBleed` | 0.16 | 赤道线与底缘反光 |

## 源码与致谢

- [aaaa-zhen/glsl-playground](https://github.com/aaaa-zhen/glsl-playground) — 89 Stars；本作品的黑顶镜面、赤道亮线、折射 shader 和参数默认值主要参考来源。
- [iyinchao/liquid-glass-studio](https://github.com/iyinchao/liquid-glass-studio) — 高星级通用 Liquid Glass 研究项目；用于交叉理解 Fresnel、折射与色散等光学概念。

本作品为独立整理和修改的演示，不包含原项目控制面板或其他 UI。请同时查看上游项目的许可与原始说明。
