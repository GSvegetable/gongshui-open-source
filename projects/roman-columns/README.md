# 罗马立柱 · Roman Columns

> **Live demo:** <https://gsvegetable.github.io/gongshui-open-source/roman-columns/versions/4.0/> · **Source:** <https://github.com/GSvegetable/gongshui-open-source/tree/main/projects/roman-columns> · **Version:** `4.0.0` · **License:** [MIT](LICENSE)

用代码建模的罗马立柱。没有一个模型文件，全部是运行时算出来的几何体。

- **柱础**：方座 + 圆盘线脚 + 凹弧，用 `LatheGeometry` 旋转成型。
- **柱身**：24 道圆头凹槽，半径按 `1 - 0.09·t^1.7` 收分，上下两端各加一道卷杀；凹槽由自定义 `BufferGeometry` 逐格算出来，不是贴图。
- **柱颈**：一圈联珠纹（30 组三颗珠子）压在柱身上。
- **柱心**：钟形过渡到柱头。
- **莨苕叶**：参数曲面，裂片、细齿、叶脉、外翻叶尖都是几何细节。
- **涡卷**：沿贝塞尔路径扫出的管体，正面起槽，末端收成小球。
- **顶板**：带凹边的 `ExtrudeGeometry`，四角圆化。
- **大理石**：`onBeforeCompile` 注入三层值噪声做脉络，颜色随表面走向变暗。

三根柱子共用同一套光照：半球光 + 主光 + 冷色补光，地面用 `ShadowMaterial` 接阴影。

## 怎么玩

| 操作 | 结果 |
|---|---|
| 单指拖动 | 绕着柱子转视角 |
| 双指捏合 | 拉近 / 拉远 |
| 双指上下移动 | 上下平移视点 |
| 滚轮 | 拉近 / 拉远（桌面） |
| 底部按钮 | 直接切到某个部位 |

## 版本

| 版本 | 内容 | 按钮 |
|---|---|---|
| 1.0 | 单根白色大理石科林斯柱 | 柱头 / 全景 / 柱身 / 柱础 |
| 2.0 | 并排两根：大理石科林斯柱 + 鎏金葡萄藤螺旋柱 | 两根 / 新柱 / 新柱头 / 台座 + 旧柱的四个视角 |
| 3.0 | 三柱庭：科林斯柱 + 葡萄藤柱 + 镂空发光天穹柱（浑仪环、星尘、环廊） | 天穹柱 / 天球冠 / 镂空身 / 环廊 + 三根 / 两根 + 前两柱 |
| 4.0 | 三柱庭：第三根换成仿图拉真柱的螺旋人物浮雕柱 | 人物柱 / 浮雕特写 / 人物柱头 / 人物柱座 + 三根 / 两根 + 前两柱 |

每一版都保留前面版本的全部视角，4.0 仍然能单独看科林斯柱或葡萄藤柱。

## 嵌入

```html
<script src="https://gsvegetable.github.io/gongshui-open-source/roman-columns/embed.js"></script>
```

也可以直接用 iframe 打开 <https://gsvegetable.github.io/gongshui-open-source/roman-columns/>，其他版本在 `versions/` 下。作品支持宿主暂停协议（`gongshui:embed:pause` / `gongshui:embed:resume`）：被暂停时渲染循环停住。

## 文件

```text
index.html               版本 1.0：单根科林斯柱
versions/2.0/index.html  版本 2.0：科林斯柱 + 葡萄藤柱
versions/3.0/index.html  版本 3.0：三柱庭（天穹柱）
versions/4.0/index.html  版本 4.0：三柱庭（图拉真柱）
embed.js                 共享运行时的单脚本嵌入入口
tests/smoke.mjs          零依赖结构检查
CHANGELOG.md             版本记录
```

three.js 用的是仓库里共用的 r128（`projects/_embed/vendor/three.min.js`），页面不连任何 CDN。

## 本地检查

```bash
node tests/smoke.mjs
```

## 许可

未单独指定许可。著作权归作者所有，未经许可请勿再分发或复用源码与画面。
