# 雨林拉力 · 车内视角 · Jungle Rally

> **Live demo:** <https://gsvegetable.github.io/gongshui-open-source/jungle-rally/> · **Source:** <https://github.com/GSvegetable/gongshui-open-source/tree/main/projects/jungle-rally> · **Version:** `3.0.0` · **License:** [MIT](LICENSE)

雨天森林拉力赛，坐在车里往外看。挡风玻璃上挂着雨滴，雨刷来回扫，方向盘和仪表在手里，湿滑的弯道从挡风玻璃前面滑过去。

## 画面里有什么

- **挡风玻璃**：先用一张渲染目标把外面的世界画下来，再用一层全屏着色器盖上雨滴——三层不同密度的水珠、随雨刷移动的水膜、以及雨刷本身在玻璃上刮出来的轨迹。
- **车内**：防滚架、仪表台、开关面板（IGN / PUMP / FAN / MASTER / START）、方向盘（带换挡拨片与手刹）、带手套的双手、戴头盔的车手。
- **仪表**：挡风玻璃下方一块小屏，显示挡位、时速、转速、计时与里程。
- **外面**：雨林、松树与阔叶树、草丛、路桩、远山剪影；路面是程序生成的湿沥青贴图，弯道按正弦叠加左右摆。
- **雨**：900 段雨丝跟着车往前飞，屏幕边缘有暗角。

## 怎么玩

| 操作 | 结果 |
|---|---|
| 拖动画面 | 环视（横向看得到弯道外面，纵向看得到车顶） |
| 滚轮 | 调整视场角 |

## 版本

| 版本 | 说明 |
|---|---|
| 1.0 | 环视场景：雨滴、雨刷、方向盘、仪表、湿地弯道，没有声音也没有比赛。 |
| 2.0 | 完整比赛：倒计时起步、6 挡驾驶、油门 / 刹车 / 左右转向、实时合成的引擎与路面声、路书语音播报、冲出赛道加时、完赛成绩与最佳纪录。 |
| 3.0 | AAA 版：物理建模的发动机（AudioWorklet 实时合成）、颗粒路噪与声场、几何资产与贴图全部内联的完整构建，带氮气与暂停。 |

2.0 的操作：

| 操作 | 结果 |
|---|---|
| 方向键 ← → / 屏幕左下按钮 | 转向 |
| 方向键 ↑ / 「油门」 | 给油 |
| 方向键 ↓ / 「刹车」 | 刹车 |
| 右上角喇叭 | 静音 |

倒计时结束自动起步。冲出赛道加 3 秒并触发撞击声；跑完全程给出用时和最佳成绩（存在本地 localStorage）。路书会在进弯前播报「左弯 45 m」这类提示。

### 声音是算出来的

没有音频文件。引擎声是四缸点火脉冲经过排气管共振模型算出来的，三个转速区间交叉淡入淡出；胎噪、溅水、风噪、雨声、雨刷、刹车尖啸都是不同带通 / 高通滤波的噪声层；换挡有排气断火与啮合声。

## 嵌入

```html
<script src="https://gsvegetable.github.io/gongshui-open-source/jungle-rally/embed.js"></script>
```

也可以直接用 iframe 打开 <https://gsvegetable.github.io/gongshui-open-source/jungle-rally/>，比赛版本在 `versions/2.0/` 下。作品支持宿主暂停协议（`gongshui:embed:pause` / `gongshui:embed:resume`）。

## 文件

```text
index.html               版本 1.0：车内环视场景
versions/2.0/index.html  版本 2.0：完整比赛（驾驶 + 声音 + 成绩）
embed.js                 共享运行时的单脚本嵌入入口
tests/smoke.mjs          零依赖结构检查
CHANGELOG.md             版本记录
```

three.js 用的是仓库里共用的 r149（`projects/_embed/vendor/three-r149.min.js`），页面不连任何 CDN。3.0 的 AAA 版是一个约 11 MB 的自包含单文件：three.js、压缩几何包、webp 贴图与音频 worklet 全部内联。

## 本地检查

```bash
node tests/smoke.mjs
```

## 许可

未单独指定许可。著作权归作者所有，未经许可请勿再分发或复用源码与画面。
