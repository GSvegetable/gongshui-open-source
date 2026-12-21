# 像素喝水追踪器 · Pixel Water Tracker

一张黄卡片，水从底部一格一格涨上来。数字被水线切成两截：露在水面上的一半是深蓝，泡在水里的那一半变成卡片本身的黄。右侧是一把刻度，泡在水里的刻度变白，露在外面的保持橄榄绿。

- 画面：120×120 的低分辨率画布按整数倍放大，水面、抖动纹样、溅起的水花全部落在逻辑像素网格上。
- 水纹：两层值噪声做深浅抖动（靠近水面偏青、越深越暗），水面本身由几组正弦 + 噪声叠出，浪尖一格一格地走。
- 倒水：点加号时从按钮下方落下一道水柱，奶白 / 浅青 / 深蓝三条色带，落进水面会溅起水花。
- 红鱼：喝满 2 L 之后缸里会多一条 20 × 12 格的像素鱼（从原片逐格取样），它在水里巡游，撞到缸壁就跃出水面再扎回来。
- 数字在跳动时歪一下，旧值同时淡出，像被水冲走。
- 不联网、不读取宿主页面的任何数据；饮水量只存在自己这个 iframe 的 localStorage 里，隔天自动清零。

## 怎么玩

| 操作 | 结果 |
|---|---|
| 点「+ 250 ml」 | 喝掉一杯，水面上涨，数字跟着走 |
| 点圆形撤销按钮 | 退回上一杯 |
| 键盘空格 / 回车 | 同样是一杯 |

默认目标是 2 L，一杯 250 ml。喝满后副标题变成「Goal reached」，缸里也会出现那条红鱼。系统开启「减少动态效果」时不播放水面动画。

界面默认是英文（和原始设计一致），加 `?lang=zh-CN` 或 `?lang=ja` 可切换成简体中文 / 日本語。

## 嵌入

```html
<script src="https://gsvegetable.github.io/gongshui-open-source/pixel-water-tracker/embed.js"></script>
```

也可以直接用 iframe 打开 <https://gsvegetable.github.io/gongshui-open-source/pixel-water-tracker/>。作品支持宿主暂停协议（`gongshui:embed:pause` / `gongshui:embed:resume`）：被暂停时水面停住。

## 文件

```text
index.html      页面、像素水面、刻度与交互（单文件，字体已内嵌）
embed.js        共享运行时的单脚本嵌入入口
tests/smoke.mjs 零依赖结构检查
CHANGELOG.md    版本记录
```

## 本地检查

```bash
node tests/smoke.mjs
```

## 许可

未单独指定许可。著作权归作者所有，未经许可请勿再分发或复用源码与画面。
