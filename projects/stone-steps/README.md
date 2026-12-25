# 石阶与白花 · Stone Steps & White Flowers

**English** · [简体中文](#简体中文)

一片林下光斑里的石阶，白花开在石缝、苔藓与草丛之间。石头、花瓣、草叶、苔藓、光斑和光晕全部由代码生成——
页面不加载任何图片、字体或外部脚本，three.js 用的是仓库里内置的那一份。

| | |
|---|---|
| 在线演示 | <https://gsvegetable.github.io/gongshui-open-source/stone-steps/> |
| 源码 | <https://github.com/GSvegetable/gongshui-open-source/tree/main/projects/stone-steps> |
| 版本 | 1.0.0 |
| 许可 | [MIT](LICENSE) |

## 简体中文

### 作品简介

石阶从画面深处斜着切下来，缝里长出白花，石头边缘积着苔藓，叶隙漏下的光斑落在台阶上。
整幅画面是一个实时渲染的静物：镜头极缓慢地呼吸，风一阵一阵地吹过草与花瓣，
按住画面可以把花压开，松手它们又慢慢弹回去。

### 运行方式

- 直接用浏览器打开 `projects/stone-steps/index.html`（不需要服务器，也不访问网络）。
- 本地预览：`python3 -m http.server 8000 --directory projects`，然后访问
  `http://localhost:8000/stone-steps/`；写实版在 `http://localhost:8000/stone-steps/versions/2.0/`。
- 嵌入站点：

```html
<script src="https://gsvegetable.github.io/gongshui-open-source/stone-steps/embed.js"></script>
```

`embed.js` 通过共享运行时把作品装进隔离的 iframe（`kind: 'stone-steps'`），站点详情面板可以把控制权接到作品里。

### 技术要点

- **石头**——每块石头是一个高密度圆角方体，顶点用分形噪声雕出圆角、错缝与起伏；着色器里再叠一层
  fbm 噪声做出苔痕、色斑与裂缝，用 `dFdx`/`dFdy` 从高度场扰动法线，做出砂砾般的颗粒感。
- **花与草**——叶片和花瓣都是程序生成的弯曲面片，叶脉与花瓣纹理画在 canvas 上当作贴图；
  每丛植物最后合并成单个网格，手机上更省。
- **草与苔藓**——用 `InstancedMesh` 实例化，成千上万的草叶与苔藓颗粒只占几次绘制调用。
- **光**——半球光加一盏带 4096 阴影贴图的方向光，碎石与落叶用射线投到石面上，不悬空。
- **后期**——自写的全屏着色器：黄金角圆盘采样做景深散景与环境光遮蔽，ACES 色调映射、
  电影调色、暗角与胶片颗粒。
- **零外部资源**——所有几何、贴图、颜色都在代码里算出来；three.js 固定用仓库自带的
  `projects/_embed/vendor/three.min.js`（r128）。必须是 r128：写实版的自定义着色器用了
  `#include <encodings_fragment>`，这个 chunk 在 r149 已改名，换版本会直接黑屏。

### 版本

| 版本 | 位置 | 说明 |
|---|---|---|
| 1.0 基础版 | `index.html` | 程序化石阶、白花、草与苔藓，配景深、辉光、电影调色与颗粒。 |
| 2.0 写实版 | `versions/2.0/index.html` | 在 1.0 的画面上叠加一整套写实处理。 |

2.0 相对 1.0 具体多了：

1. **PMREM 环境光照**——用一颗程序化环境球生成 `scene.environment`，石头、花瓣和露珠开始反射环境。
2. **露珠**——叶面与花瓣上随机长出高光水珠，带环境反射。
3. **六种随机花瓣几何**——每朵花的花瓣随机杯形、侧卷、缺口与噪声，不再共用一张网格。
4. **凹凸与高粗糙度贴图**——叶脉、花瓣纹理接上 bumpMap；石头按噪声在 0.3–0.92 之间变化粗糙度。
5. **512px 高频纹理**——花瓣贴图升到 512px，加入高频颗粒、斑驳与各向异性过滤。
6. **色散与边缘锐化**——后期加径向色散与边缘对比增强，画面更像照片。
7. **更多花蕊与苔藓**——每朵花的花蕊从 6 根增到 18 根，苔藓颗粒也更多更密。
8. **散落花瓣**——用射线把花瓣碎屑撒在石阶上。

### 交互

| 操作 | 结果 |
|---|---|
| 按住画面滑动 | 手指附近的花被压开，松手后缓缓回弹 |
| 宿主命令 `gust` | 接下来约 3 秒起一阵大风，风幅约 ×2.6 且阵性更大，结束后平滑回到常风 |
| 宿主命令 `calm` | 接下来约 3 秒风几乎停住（风幅约 ×0.15），结束后平滑恢复 |

宿主命令通过 `gongshui:work:command` 事件送达，作品里也暴露了
`window.__stoneSteps.setGust(value)` 供调试与测试直接驱动风力。

### 许可

[MIT](LICENSE)

## English

A stone staircase in a patch of woodland light, with white flowers opening along the seams. Every stone,
petal, blade of grass and speck of moss is generated in code — the page loads no image, font or external
script of its own; three.js r128 comes from the copy already vendored in this repository.

| | |
|---|---|
| Live demo | <https://gsvegetable.github.io/gongshui-open-source/stone-steps/> |
| Source | <https://github.com/GSvegetable/gongshui-open-source/tree/main/projects/stone-steps> |
| Version | 1.0.0 |
| License | [MIT](LICENSE) |

### The work

The camera breathes, wind runs through the grass and the petals in gusts. Press and drag across the
picture to push the flowers open — they spring back when you let go.

### Running it

Open `projects/stone-steps/index.html` directly, or serve the folder and visit
`http://localhost:8000/stone-steps/`. The photoreal version lives in `versions/2.0/`.

### How it works

- **Stones** — high-density rounded boxes sculpted by fractal noise, with fbm moss, cracks and
  derivative-based normal perturbation.
- **Flowers and grass** — curved procedural blades with canvas-drawn vein textures; every clump of plants is merged into
  one mesh, grass and moss instanced.
- **Light** — hemisphere plus one shadow-casting sun; debris is ray-cast onto the stone steps.
- **Post** — hand-written fullscreen shader: golden-angle bokeh, ambient occlusion, ACES tone mapping,
  filmic grading, vignette and grain.
- **No external assets** — all geometry and textures are computed in code.

### Versions

| Version | Where | Notes |
|---|---|---|
| 1.0 basic | `index.html` | Procedural steps, white flowers, grass and moss with depth of field, bloom, grading and grain. |
| 2.0 photoreal | `versions/2.0/index.html` | Adds PMREM environment light, dew, six random petal shapes, bump and roughness maps, 512px textures, chromatic aberration and edge sharpening, more stamens and moss, and fallen petals. |

### Interaction

Drag across the picture to push the flowers open; the host can also send the `gust` (strong wind for
about three seconds) and `calm` (near-still air) commands.

### License

[MIT](LICENSE)
