# 花朵数字 · Flower Numbers

> **Live demo:** <https://gsvegetable.github.io/gongshui-open-source/flower-numbers/versions/2.0/> · **Source:** <https://github.com/GSvegetable/gongshui-open-source/tree/main/projects/flower-numbers> · **Version:** `2.0.0` · **License:** [MIT](LICENSE)

草地上用花朵拼出数字。点一下换下一个数字，手指划过花会散开，还能切换成花朵时钟。

- **数字是采样出来的**：把 0–9 的笔画拆成折线，再按长度均匀采样成一组点，每朵花占一个点，落到该点的花就组成了那个数字。
- **花是画出来的**：每种花有 4 张随机变体，运行时用 Canvas 画成贴图——渐变花瓣、叶脉、外翻的花蕊，散粒花心。
- **草地是叠出来的**：叶片、细草、浮尘、几团明暗，全部先画进离屏画布当背景，主循环只贴一次。
- **换数字时花会飞**：按目标点的纵坐标自下而上错峰起飞，沿一条二次曲线落到新位置，落位途中花瓣会被抖下来。
- **时钟模式**：同样的花摆成时、分两列，每分钟重排一次。

## 怎么玩

| 操作 | 结果 |
|---|---|
| 点一下画面 | 换下一个数字 |
| 手指划过花 | 把花推开，花瓣会被抖落 |
| 「下一个」按钮 | 手动换数字 |
| 「自动」按钮 | 在自动轮播与手动之间切换 |
| 「时钟」按钮 | 在数字与时钟之间切换 |
| 键盘数字键 | 直接跳到那个数字 |

## 版本

| 版本 | 说明 |
|---|---|
| 1.0 | 每种花一张贴图（椭圆花瓣 + 实心花心），花用弹簧落位，草地是细草线段。 |
| 2.0 | 每种花 4 张渐变变体（渐变花瓣 + 叶脉 + 花蕊 + 散粒花心），加叶片层；换花自下而上错峰，飞行走弧线；草地改为叶片 + 草叶 + 浮尘 + 多团明暗。 |

## 嵌入

```html
<script src="https://gsvegetable.github.io/gongshui-open-source/flower-numbers/embed.js"></script>
```

也可以直接用 iframe 打开 <https://gsvegetable.github.io/gongshui-open-source/flower-numbers/>，其他版本在 `versions/2.0/` 下。作品支持宿主暂停协议（`gongshui:embed:pause` / `gongshui:embed:resume`）：被暂停时草地会停住。

## 文件

```text
index.html               版本 1.0：数字 / 时钟、花瓣与草地渲染
versions/2.0/index.html  版本 2.0：渐变花瓣变体、叶片层、错峰换花
embed.js                 共享运行时的单脚本嵌入入口
tests/smoke.mjs          零依赖结构检查
CHANGELOG.md             版本记录
```

## 本地检查

```bash
node tests/smoke.mjs
```

## 许可

未单独指定许可。著作权归作者所有，未经许可请勿再分发或复用源码与画面。
