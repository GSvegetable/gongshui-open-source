# 像素冰箱贴 · Pixel Fridge Magnets

> **Live demo:** <https://gsvegetable.github.io/gongshui-open-source/pixel-fridge-magnet/versions/2.0/> · **Source:** <https://github.com/GSvegetable/gongshui-open-source/tree/main/projects/pixel-fridge-magnet> · **Version:** `2.0.0` · **License:** [MIT](LICENSE)

冰箱门上的一堆像素风贴纸。贴纸图案是运行时用 2D canvas 画的像素图集，贴纸本体是 WebGL2 里的贴片，带各自的厚度、圆角与投影。

- **像素图集**：每个贴纸一个 22 × 24 的格点，颜色写在 canvas 上再上传成纹理，放大缩小都用最近邻采样，边缘不糊。
- **贴片**：每张贴纸是一块带厚度的盒子，抬起时阴影变虚、变淡。
- **冰箱门**：浅蓝灰的门面加一道斜向的高光带；门是暗色模式跟随的。
- **贴纸**：1.0 是 6 张（仙人掌、煎蛋、西瓜、牛奶盒、吐司、蘑菇），2.0 扩到 28 张（再加了樱桃、冰棍、汉堡、纸杯蛋糕、咖啡、胡萝卜、茄子、饼干、汽水罐、香蕉、牛油果、拉面碗、柠檬、草莓、苹果、葡萄、菠萝、甜甜圈、冰淇淋、奶酪、玉米、寿司）。
- **门上的水珠**：液态玻璃水珠也从屏幕外飘进来，落在门上会留下一小片湿痕。

## 怎么玩

| 操作 | 结果 |
|---|---|
| 在贴纸上按住拖动 | 把贴纸挪到别的地方 |
| 叠在一起的贴纸 | 上面的会被下面挤开 |
| 「＋ 贴纸」 | 再飘一张进来 |
| 「－ 贴纸」 | 让一张划出屏幕 |
| 「随机抽奖」 | 随机挑一张贴纸跳到旁边 |
| 「重新飘落」 | 全部重新从屏幕外飘进来 |

被挪动过的贴纸会记在 localStorage 里，下次打开还在原处。

## 版本

| 版本 | 内容 |
|---|---|
| 1.0 | 六张贴纸静态贴在门上，可以拿起和拖动 |
| 2.0 | 贴纸扩到 28 张；打开时从屏幕外零零散散地飘进来，一边往下飘一边由大到小、越飘越慢，最后缩回正常大小停在落点上；多出增删、抽奖、重新飘落四个按钮 |

## 嵌入

```html
<script src="https://gsvegetable.github.io/gongshui-open-source/pixel-fridge-magnet/embed.js"></script>
```

也可以直接用 iframe 打开 <https://gsvegetable.github.io/gongshui-open-source/pixel-fridge-magnet/>，其他版本在 `versions/` 下。作品支持宿主暂停协议（`gongshui:embed:pause` / `gongshui:embed:resume`）：被暂停时渲染循环停住。

## 文件

```text
index.html               版本 1.0：六张贴纸
versions/2.0/index.html  版本 2.0：二十八张贴纸 + 飘落动画
embed.js                 共享运行时的单脚本嵌入入口
tests/smoke.mjs          零依赖结构检查
CHANGELOG.md             版本记录
```

零依赖：不引任何库，贴纸是原生 WebGL2，页面不连任何 CDN。

## 本地检查

```bash
node tests/smoke.mjs
```

## 许可

未单独指定许可。著作权归作者所有，未经许可请勿再分发或复用源码与画面。
