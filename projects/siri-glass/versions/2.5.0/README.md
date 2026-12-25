# Siri Glass 2.5.0 · 灵动岛

2.2.0–2.4.0 那几版是「点一下撑出一颗会折射的液态玻璃气泡」。2.5.0 换了个做法：不再是玻璃气泡，而是把苹果灵动岛本身做对——黑色胶囊、超椭圆圆角、展开时的错峰布局与真实弹簧形变，全部用 DOM + CSS 弹簧实现，画布只负责两颗要素（Siri 光球与声波）。

| | |
|---|---|
| 在线演示 | <https://gsvegetable.github.io/gongshui-open-source/siri-glass/versions/2.5.0/> |
| 2.2.0 原版（WebGL2 玻璃） | <https://gsvegetable.github.io/gongshui-open-source/siri-glass/> |
| 源码 | <https://github.com/GSvegetable/gongshui-open-source/tree/main/projects/siri-glass/versions/2.5.0> |

## 和前面几版的区别

| | 2.2.0–2.4.0 | 2.5.0 |
|---|---|---|
| 形态 | WebGL2 液态玻璃气泡，黑顶 + 折射 + 九波长色散 | 纯黑胶囊（`#08090b`）长大成一张卡片，玻璃只剩边缘一条高光 |
| 动画 | 着色器里按进度插值距离场 | 三条欠阻尼弹簧分别驱动宽、高、圆角，内容用第四条弹簧错峰进场 |
| 内容 | 只有一束 Siri 波纹 | 左侧 Siri 光球、右侧标题与副标题（"正在聆听…" / "Siri"）、最右五根声波条 |
| 比例 | 按宽高比 1.28 的气泡 | 收起 126 × 37.33（真机灵动岛 2.4:1 量级），展开宽 min(视口−24/44, 420)、高 clamp(宽×0.285, 88/96, 112)、圆角 = 高 × 0.40 |
| 交互 | 点岛进出聆听 / 思考 | 点岛展开再点收起；点展开后的下半区进入思考态；Space / Esc 也可控 |

## 动画参数

- 宽：`ω = 14.5, ζ = 0.74`；高：`ω = 12, ζ = 0.80`；圆角：`ω = 13.5, ζ = 0.77`；内容透明度：`ω = 24, ζ = 0.88`。
- 弹簧用 2 次子步积分（`springStep`），避免大 dt 时发散。
- 展开约 280 ms 到位，360 ms 轻微过冲（w ≈ 425 → 420），650 ms 完全稳定；收起约 690 ms 起算、1037 ms 回到宽 147 / 透明 0。

## 运行方式

- 直接用浏览器打开 `projects/siri-glass/versions/2.5.0/index.html`。
- 本地预览：`python3 -m http.server 8000 --directory projects`，访问 `http://localhost:8000/siri-glass/versions/2.5.0/`。
- 嵌入站点：`<script src="https://gsvegetable.github.io/gongshui-open-source/siri-glass/versions/2.5.0/embed.js"></script>`。
