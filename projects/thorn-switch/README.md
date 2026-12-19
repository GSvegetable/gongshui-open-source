# 荆棘玫瑰 · Thorn Rose

一枚由玫瑰与荆棘藤蔓缠绕而成的像素风花球开关。每次拨动，花朵向枯萎走一步（共 7 步）：花瓣逐片脱落、荆棘刺入泥土、地面留下凹痕与断刺，直到彻底枯死，可以点「重来」重新开始。

- 单文件页面，Three.js r128 从仓库内 `../_embed/vendor/three.min.js` 加载，不依赖外网 CDN。
- 2.0 加入了断刺留土、泥土形变与枯萎花瓣，以及程序合成的泥土声（Web Audio）与触觉反馈（`navigator.vibrate`）；1.0 没有声音与震动。

## 版本

| 版本 | 位置 | 说明 |
|---|---|---|
| 1.0 | `index.html` | 原始版本，无声音与触觉反馈 |
| 2.0 | `versions/2.0/index.html` | 当前版本，宫水.com 详情页默认展示 |

## 运行

从仓库根的 `projects/` 目录启动静态服务器后打开 `thorn-switch/index.html` 或 `thorn-switch/versions/2.0/index.html`。

## 嵌入

```html
<script src="https://gsvegetable.github.io/gongshui-open-source/thorn-switch/embed.js"></script>
```

`embed.js` 默认嵌入 2.0。也可以用 iframe 直接打开 `https://gsvegetable.github.io/gongshui-open-source/thorn-switch/versions/2.0/`（2.0）或 `https://gsvegetable.github.io/gongshui-open-source/thorn-switch/`（1.0）。
