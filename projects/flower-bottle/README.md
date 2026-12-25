# 瓶中花 · Flower in a Bottle

木桌上的玻璃瓶、瓶里的水与一枝白色银莲花。整幅静物是一段片段着色器：每个像素都从相机发出光线，逐像素光线步进求交，再用 Halton 序列打乱采样、逐帧累积收敛成照片般的画面。不加载任何图片、模型或字体，页面只有一个 canvas。

| | |
|---|---|
| 在线演示 | <https://gsvegetable.github.io/gongshui-open-source/flower-bottle/>（4.0） |
| 3.0 版 | <https://gsvegetable.github.io/gongshui-open-source/flower-bottle/versions/3.0/> |
| 源码 | <https://github.com/GSvegetable/gongshui-open-source/tree/main/projects/flower-bottle> |
| 版本 | 1.0.0 |

## 两个版本

| | 3.0 原版（`versions/3.0/`） | 4.0 生长版（根目录 `index.html`） |
|---|---|---|
| 画面 | 写实玻璃瓶静物，进入即开始累积收敛 | 同样是静物，但多了一个 `grow` 时间轴：9 秒内从空气泡慢慢长成瓶中的花 |
| 交互 | 拖动旋转视角、轻点让花晃动 | 同上，另加双击重新生长 |

两个版本各自是完整独立的 HTML，互不引用；站点的详情面板可以在 3.0 / 4.0 之间切换。

## 操作

| 操作 | 结果 |
|---|---|
| 按住拖动 | 左右旋转视角（yaw）、上下俯仰（pitch），花枝跟着摆动 |
| 轻点画面 | 给花一个冲量，晃动衰减后自动回到静态累积 |
| 双击（4.0） | 重新计时 `grow`，从头长一遍 |
| 详情面板的「复位视角」 | yaw / pitch / 晃动归零 |
| 详情面板的「重新生长」（4.0） | 同双击 |

## 技术要点

- **整帧是一个 pass**：`prog()` 编译两份着色器——场景（`#version 300 es`，带 `res, cam, tilt, jit, lens, time, amp, seed[, grow]`）与显示（色调映射 + 伽马 + 抖动）。
- **累积采样**：场景渲染进 RGBA16F（不支持半浮点时退回 RGBA8）离屏纹理，每帧用 `blendColor(0,0,0,1/k)` 与 `CONSTANT_ALPHA` 混合做 1/k 的指数滑动平均；画面静止时采样数不断累加，画面一动立刻重置。
- **自适应分辨率**：`size(k)` 按设备像素比与 2.2 MP 的像素预算挑内部分辨率，拖动时降到 0.4–0.8 档保住帧率，停下后再逐级升回满分辨率累积。
- **暂停协议**：两个版本都在最前面引入 `_embed/pause-shim.js`，卡片滚出屏幕或关闭作品时 rAF 与光照计算立刻停住。
- **宿主命令**：引入 `_embed/work-commands.js`，接受 `reset`（复位视角）与 4.0 的 `replay`（重新生长）命令。

## 运行方式

- 直接用浏览器打开 `projects/flower-bottle/index.html`（不访问网络）；3.0 在 `versions/3.0/index.html`。
- 本地预览：`python3 -m http.server 8000 --directory projects`，然后访问 `http://localhost:8000/flower-bottle/`。
- 嵌入站点：

```html
<script src="https://gsvegetable.github.io/gongshui-open-source/flower-bottle/embed.js"></script>
```

## 测试

`node tests/smoke.mjs` —— 检查两个版本都存在、脚本顺序（pause-shim → work-commands）、无外链、标题与描述、宿主命令、4.0 独有的生长时间轴、`embed.js` 的版本切换。
