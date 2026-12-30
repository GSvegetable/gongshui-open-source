# 糸守湖 · Itomori Lake

**English** · [简体中文](#中文)

The crater lake from Makoto Shinkai's *Your Name*, rebuilt from real data and real geomorphology:
a ring of volcanic walls around a deep lake, a wooded island at its centre, and the town, school and
rice paddies that spill out through the breach on the east side. The terrain is a 1024 × 1024 height
field that is then *eroded* — stream-power incision, hillslope diffusion and thermal collapse — so the
walls are dissected by gullies instead of being drawn by hand. The sky is a photographed 4K HDRI, the
ground is covered by CC0 PBR photographs, the forest is real scanned geometry, and Blender 4.2 Cycles
ray-traces the whole thing into three plates: dusk, day and an orthographic survey from straight above.

| | |
|---|---|
| Live demo | <https://gsvegetable.github.io/gongshui-open-source/itomori-lake/> |
| Source | <https://github.com/GSvegetable/gongshui-open-source/tree/main/projects/itomori-lake> |
| Version | 2.0.0 |
| License | [MIT](LICENSE) |

## Plates

| # | Plate | What it is | File |
|---|---|---|---|
| 01 | 黄昏 Dusk | The town on the breach side at last light: the sun sits 6° above the rim behind the far wall, the lake and the town fall into shadow, window and street-lamp light takes over, and a comet hangs in the north-west sky | `assets/dusk.webp` 1280 × 720 |
| 02 | 白昼 Day | The same camera under a partly cloudy sky, sun 48° high in the south-east: the forested crater wall, its rock ledges, the lake, the town, the paddies and the river leaving the breach | `assets/day.webp` 1280 × 720 |
| 03 | 俯瞰 Survey | Orthographic camera (4.2 km across) from straight above, day lighting: the whole crater rim, the lake, the island, the town, the paddies and the river valley | `assets/map.webp` 1024 × 1024 |

## Play

| Action | Result |
|---|---|
| Drag left / right | The three plates cross-fade continuously under your finger and snap to the nearest one on release; vertical drags still scroll the page |
| Tap the picture | Advance to the next plate (dusk → day → survey → dusk) |
| Bottom tabs | Jump straight to a plate |
| ← → or 1 2 3 | Same, from the keyboard |

Every plate has a very slow drift (a few percent of scale over half a minute) so the picture never
looks frozen. `prefers-reduced-motion` turns the drift and the easing off. A one-line hint at the top
fades out after the first gesture. The page exposes `window.Itomori` (`go`, `next`, `prev`, `state`)
for tests.

## How it was made

- **Terrain** — `src/v2/gen_terrain2.py` (numpy + numba). A 1024 × 1024 grid, 6.4 km on a side, +x east /
  +y north / +z up, water level z = 0. An analytic crater (mean lake radius 620 m, wall 360 m wide, rim
  195–274 m, a cliff band that fades in and out around the rim), a wooded island at azimuth 305°, and a
  breach at azimuth 55° where the lake drains into a river valley with a town shelf and rice paddies on
  the terraces beside it. The height field is then run through a landscape-evolution model: 16 steps of
  implicit stream-power incision (m = 0.5, spatially varying erodibility), hillslope diffusion and thermal
  collapse, with priority-flood depression filling between steps. Lake area ≈ 1.54 km², deepest point
  −92.4 m, highest land 422.6 m, median slope 13.3°, 90th percentile 34.4°.
- **Ground layers** — `src/v2/gen_masks.py` bakes 4096² masks (forest, meadow, rock, town ground, paddies,
  river bed, roads, shore, streams, field colour, road verge) that the shader blends by.
- **Town** — `src/v2/town_layout.py` lays the settlement out in a river-relative frame (s = distance
  across the valley, t = distance along the river): 11 roads, 193 lots, 67 paddies, 59 utility poles,
  20 street lamps, 159 garden trees, a school, a shrine, a torii standing in the lake and three bridges.
- **Sky** — `src/v2/sky_prep.py` prepares two photographed 4K HDRIs from Poly Haven
  (`qwantani_sunset_puresky` for dusk, `kloofendal_48d_partly_cloudy_puresky` for day). The sun's own
  peak is clamped out of the file and re-added as a Sun lamp aligned with the sun that is actually in
  the photograph, so the shadows and the sky agree.
- **Ground material** — `src/v2/bl_terrain.py` blends twelve Poly Haven PBR sets (CC0) through the
  masks: forest floor, leaf litter, grass, mud, sand, asphalt, gravel, bare soil, river rock, farm
  furrows. The rock of the crater wall is projected triplanar (a top-down projection would smear it on
  a 60° face) and broken up with strata, water streaks, lichen and shrub patches on the ledges. Ground
  cover is shaded as a rough volume — high macro roughness, almost no specular — because a sheet-like
  specular turns the whole valley into a pale mirror at grazing angles.
- **Forest** — `src/v2/bl_trees.py` instances the scanned Poly Haven `fir_sapling` trees (three
  variants, 433k triangles) over the near field and procedural low-poly conifers and broadleaf trees
  over the rest — about 44,000 scanned and 229,000 procedural instances, scattered with geometry nodes
  from point attributes (scale, rotation, variant). Trees thin out and shrink on the cliff band.
- **Water** — a Glass BSDF sheet (IOR 1.333) with a wind-driven bump over a lake bed that darkens with
  depth; the river is a separate ribbon that follows the bed out of the breach.
- **Atmosphere** — the compositor: exponential height fog whose density falls off with altitude,
  integrated analytically along the view ray from the Z and Position passes, with a forward-scattering
  phase function that makes the haze glow around the sun; a noise-driven cloud-shadow sheet for the
  day plate; AgX view transform and a FOG_GLOW glare.
- **Renders** — Cycles on CPU, 1280 × 720 at 40 samples (adaptive 0.05) for dusk and day, 1024 × 1024 at
  28 samples for the survey.

## Rebuild

Requires Python 3 with numpy, scipy, numba, OpenCV and Pillow, plus Blender 4.2 (any LTS build).

```bash
cd projects/itomori-lake/src/v2
python3 fetch_assets.py            # → ../../assets/ph: Poly Haven HDRIs, PBR sets and tree scans (CC0, ~500 MB)
python3 gen_terrain2.py            # → work/terrain.npz, work/preview_*.png
python3 town_layout.py             # → work/town.json
python3 gen_masks.py               # → work/mask_*.png, work/fields.png
python3 tex1k.py                   # → 1k copies of the PBR sets
python3 sky_prep.py                # → work/sky.json, work/hdri/*.hdr
python3 gen_comet.py               # → work/comet.hdr
blender -b --factory-startup -noaudio -P build_scene2.py -- final both
blender -b --factory-startup -noaudio -P build_scene2.py -- final map
```

`final both` renders `renders/itomori_dusk.png` and `renders/itomori_day.png`, `final map` renders
`renders/itomori_map.png` with the uniform forest used by the survey. `preview both` renders small
previews in about a minute. The .blend, the height field, the downloaded assets and the renders are
build artifacts and are not committed.

## Credits

- [Poly Haven](https://polyhaven.com/) — HDRIs, PBR texture sets and tree scans, all CC0.
- The height field, the settlement and the scene are generated by the scripts in `src/v2/`.

## 中文

新海诚《你的名字》里的糸守湖，用真实素材和地貌模型重做了一遍：一圈火山口内壁围着深色的湖面，
湖心一座长满树的小岛，东侧被冲开的缺口外是镇子、学校和稻田，夕阳正落在对面的火山口边缘上方。

三张图版：

| # | 图版 | 内容 | 文件 |
|---|---|---|---|
| 01 | 黄昏 | 缺口这一侧的镇子入夜：太阳在对面山脊后 6°，湖面和镇子落进阴影，窗灯和路灯亮起来，西北天空挂着彗星 | `assets/dusk.webp` 1280 × 720 |
| 02 | 白昼 | 同一机位，东南方向 48° 高的太阳和积云：长满树的火山口内壁、岩石台阶、湖、镇子、稻田以及从缺口流出的河 | `assets/day.webp` 1280 × 720 |
| 03 | 俯瞰 | 正上方正交相机（宽 4.2 公里），白昼光照：完整一圈火山口、湖、湖心岛、镇子、稻田和河谷 | `assets/map.webp` 1024 × 1024 |

交互：左右拖动画面，三张图版会按手指位置连续交叉淡化、松手吸附到最近的一张（上下拖动仍然交给页面滚动）；
轻点画面切到下一张；左下角三个标签可直接跳转；键盘 ← → 或 1 2 3 也可以。画面有极慢的漂移，
系统开了「减少动态效果」时会关掉。页面暴露 `window.Itomori`（`go` / `next` / `prev` / `state`）供测试用。

制作方法：

- **地形** `src/v2/gen_terrain2.py`（numpy + numba）：1024 × 1024 网格，边长 6.4 公里；+x 东、+y 北、+z 上，水面 z = 0。
  先用解析式搭出火山口（平均湖半径 620 米、内壁宽 360 米、湖缘 195–274 米、一圈忽隐忽现的岩石台阶）、
  方位 305° 的湖心岛、方位 55° 的缺口与河谷、谷底的镇子台地和稻田；再用**地貌演化模型**跑 16 步：
  隐式流量侵蚀（m = 0.5、渗透性随空间变化）、坡面扩散和热崩塌，每步之间用优先洪泛填洼。
  湖面约 1.54 平方公里，最深 −92.4 米，最高处 422.6 米；坡度中位数 13.3°、90 分位 34.4°。
- **地表分层** `src/v2/gen_masks.py` 烘焙 4096² 的遮罩（森林、草甸、岩石、镇地、稻田、河床、道路、岸滩、溪流、田块颜色、路肩），
  着色器按遮罩混合。
- **城镇** `src/v2/town_layout.py` 用河道相对坐标（s = 离河谷横向距离，t = 沿河距离）布置：11 条路、193 块地、
  67 块稻田、59 根电线杆、20 盏路灯、159 棵庭院树，以及学校、神社、湖中鸟居和三座桥。
- **天空** `src/v2/sky_prep.py` 处理两张 Poly Haven 4K 实拍 HDRI（黄昏 `qwantani_sunset_puresky`，
  白昼 `kloofendal_48d_partly_cloudy_puresky`）：把照片里太阳的峰值裁掉，再用一盏与照片中太阳方位一致的太阳灯补回去，
  于是天空、阴影和大气始终对得上。HDR 按线性数据读取，不当作 sRGB。
- **地表材质** `src/v2/bl_terrain.py` 用十二套 Poly Haven PBR 贴图（CC0）按遮罩混合；火山口内壁的岩石用三平面投影
  （俯视投影会把 60° 的崖面拉花），再叠上层理、水渍流痕、地衣和岩台上的灌木斑。地表按粗糙体处理——
  高宏观粗糙度、几乎没有镜面反射，否则整条山谷在掠射角会变成一面惨白的镜子。
- **森林** `src/v2/bl_trees.py`：近景用 Poly Haven 扫描的 `fir_sapling`（三个变体，43.3 万三角面），
  远景用程序化低模针叶与阔叶树；几何节点按点属性（缩放 / 旋转 / 变体）实例化，约 4.4 万个扫描树 +
  22.9 万个程序化实例；陡崖上树更矮更稀。
- **水** 玻璃 BSDF（IOR 1.333）加风纹凹凸，湖底随深度变暗；河道是从缺口沿河床流出的独立条带。
- **大气** 合成器里做指数高度雾：雾密度随高度衰减，用 Z 与 Position pass 沿视线解析积分，
  再加一个朝太阳方向的前向散射相函数，让日落时雾在太阳周围发亮；白昼版另加一层噪声云影板；
  AgX 视图变换加 FOG_GLOW 辉光。
- **渲染**：Cycles CPU；黄昏与白昼 1280 × 720、40 采样（自适应 0.05），俯瞰 1024 × 1024、28 采样。

重建：

```bash
cd projects/itomori-lake/src/v2
python3 fetch_assets.py
python3 gen_terrain2.py
python3 town_layout.py
python3 gen_masks.py
python3 tex1k.py
python3 sky_prep.py
python3 gen_comet.py
blender -b --factory-startup -noaudio -P build_scene2.py -- final both
blender -b --factory-startup -noaudio -P build_scene2.py -- final map
```

需要 Python 3（numpy、scipy、numba、OpenCV、Pillow）和 Blender 4.2。素材来自 Poly Haven（CC0），
不入库；`.blend`、高度场与渲染原图都是构建产物，也不入库。

素材出处：[Poly Haven](https://polyhaven.com/)（HDRI、PBR 贴图与树木扫描，全部 CC0）。
