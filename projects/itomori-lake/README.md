# 糸守湖 · Itomori Lake

**English** · [简体中文](#中文)

The lake from Makoto Shinkai's *Your Name* is a fictional crater lake in Gifu. The place it was
modelled on is real: **Lake Suwa (諏訪湖)** in Nagano Prefecture, Japan — a long, shallow, glacial
lake in a basin ringed by mountains, with the towns of Suwa and Okaya pressed against its shore.

Version 3 stops drawing the lake and rebuilds the real one. Every surface in the three plates comes
from measured data: the height field is a public-domain terrain model, the ground is an aerial
photograph of the actual basin, the shoreline is the boundary the water actually floods, the
43,188 buildings are footprints detected in that photograph, and the mountain ranges behind the lake
are the real skyline of the Japanese Alps, 90 km out. The plates are then rendered in real time —
three.js on WebGL2 — with a procedural dusk sky, a sky-reflecting water surface, window light that
switches on across the towns, and the sun's glitter path lying on the lake.

| | |
|---|---|
| Live demo | <https://gsvegetable.github.io/gongshui-open-source/itomori-lake/> |
| Source | <https://github.com/GSvegetable/gongshui-open-source/tree/main/projects/itomori-lake> |
| Version | 3.0.0 |
| License | [MIT](LICENSE) |

## Plates

| # | Plate | What it is | File |
|---|---|---|---|
| 01 | 黄昏 Dusk | The real Lake Suwa at blue hour from the eastern slope above Okaya. The sun is 1.6° above the ridge to the west-north-west — over the Yatsugatake massif — and lays a glitter path across the water. Window lights come up along both shores; the far ranges fall away into layered blue haze | `assets/dusk.webp` 1600 × 900 |
| 02 | 白昼 Day | The same camera under a summer afternoon sun: the true shoreline, the town blocks of Okaya and Suwa, the paddy fields on the eastern shore and the mountains behind | `assets/day.webp` 1600 × 900 |
| 03 | 俯瞰 Survey | Straight down from 8 km up, north up: the real lake outline, the dense town on the west shore, the fields and forest on the east | `assets/map.webp` 1024 × 1024 |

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

### Data

- **Height field** — AWS *Mapzen Terrain Tiles* (Terrarium encoding), z14 over
  lon 137.944 – 138.472 / lat 35.960 – 36.333: 504 tiles stitched into a **5376 × 6144** float32 grid at
  **7.72 m/px**. A second, coarser download (z12, 375 tiles, 30.9 m/px) covers a 197 × 118 km window so
  the real skyline out to 90 km is available.
- **Ground** — Bing aerial imagery at z13, z15 and z16, composited into one **8192 × 8192** texture over
  the 22.5 × 20 km region of interest (2.7 m/px), with the higher-zoom level taking priority inside its
  own footprint.
- **Lake** — the water surface in the terrain model is a perfectly flat plateau, so the lake boundary is
  found by flooding the height field below 757 m and keeping the connected component that contains the
  lake centre. It measures **12.19 km²** against the published 12.2 km², with its centroid at
  **36.0490 °N, 138.0850 °E** against the published 36.04917 °N, 138.08528 °E. The 179-point shoreline
  polygon that the water surface is built from is derived from that same flood.
- **Buildings** — every roof in the aerial photograph, found by separating vegetation (green dominant),
  water (blue dominant) and built structure (neutral or red-brown, low saturation) in hue space, then
  labelling the remaining pixels into rectangles and splitting elongated blobs into individual blocks:
  **43,188 footprints** with their true median roof colour, placed on the terrain and given a height
  from their real footprint area.

### Rendering

- **three.js r160 on WebGL2**, headless through Playwright + Chromium with the SwiftShader backend, so the
  whole pipeline runs on a CPU with no GPU.
- **Sky** — a procedural dome: a blue-hour gradient whose warm band is keyed to the azimuth of the sun
  (not the whole horizon), two layers of fbm cirrus and altostratus on a perspective-projected plane, a
  tight solar glow and a small solar disc. The same function is called from the water shader, so the
  lake reflects the same sky — clouds included.
- **Water** — the lake polygon triangulated into a flat mesh at 757 m, shaded with a Fresnel blend
  between deep water and the reflected sky, plus a specular glitter path toward the sun.
- **Far ranges** — for each of 720 azimuths, the maximum elevation angle found in the z12 height field
  inside four distance bands (7–16, 16–32, 32–56, 56–90 km). Each band becomes a ridge line, tinted
  progressively lighter and bluer with distance for aerial perspective.
- **Town** — one instanced draw call for all 43,188 buildings. The fragment shader derives a window
  grid from the instance size, decides per window whether it is lit from a per-building hash, and adds
  a flickering warm light to the dusk plate.
- **Grade** — ACES filmic tone mapping, a bloom pass for the window lights and the sun, and a final pass
  with a vignette, a cool shadow tint and a small black lift.

## Rebuild

Needs Python 3 with numpy, scipy and Pillow, Node 18+ with `three` installed, and Playwright with a
Chromium build. All downloads are public; the aerial imagery is the only licensed input.

```bash
cd projects/itomori-lake/src/v3

# 1. terrain model (AWS Mapzen Terrarium, public domain)
python3 data/scan.py 14                                   # → data/h14.npy, data/h14.json
python3 data/far_dem.py                                  # → data/far12.npy, data/far12.json

# 2. aerial imagery (Bing) and its mosaics
python3 data/fetch_bing.py
python3 data/fetch_bing2.py 16 35.99579 36.09350 137.98828 138.16406
python3 data/fetch_bing2.py 15 35.98690 36.13787 137.96631 138.20801
python3 data/fetch_bing2.py 13 35.96022 36.35053 138.03223 138.47168

# 3. scene bundle
python3 data/prep_scene.py                               # → ground.jpg, grid, buildings
python3 data/detect2.py                                  # → 43,188 building footprints
python3 data/fix_scene.py                                # → grid.f32 + filled lake mask
python3 data/lake_poly.py                                # → lake_poly.json (179-point shoreline)
python3 data/far_ridge.py                                # → far_ridge.json (4 skyline bands)
python3 data/tex8k.py                                    # → 8192² ground texture

# 4. render the three plates
cd web && npm install three
python3 shoot2.py dusk 1600 900 renders/final_dusk.png
python3 shoot2.py day  1600 900 renders/final_day.png
python3 shoot2.py map  1024 1024 renders/final_map_sq.png
python3 data/to_webp.py                                  # → assets/*.webp
```

## Credits

- [AWS Terrain Tiles (Mapzen)](https://registry.opendata.aws/terrain-tiles/) — Terrarium-encoded height
  field, public domain.
- Bing aerial imagery — © Microsoft. Used here for a non-commercial reconstruction; replace it with
  imagery you have the rights to before publishing anything derived from it commercially.
- The height field, the detected buildings and the scene are produced by the scripts in `src/v3/`.

## 中文

新海诚《你的名字》里的糸守湖是岐阜县一个虚构的火山口湖。它原型的地方是真的：**长野县諏訪湖**——
一个被群山环抱的狭长冰蚀湖，诹访市和冈谷市就贴着湖岸住。

3.0 版不再「画」这个湖，而是把真的那个重建出来。三张图版里的每一层都来自实测数据：高程场是
AWS Mapzen Terrarium 公共地形瓦片（z14，5376 × 6144，7.72 米/像素）；地表是真实盆地的航拍影像，
合成成 8192 × 8192 的贴图（2.7 米/像素）；岸线是按水位淹没高程场后取连通域得到的边界，
量出 **12.19 平方公里**（官方 12.2），湖心在 **36.0490°N, 138.0850°E**（官方 36.04917°N, 138.08528°E）；
**43,188 栋建筑**是直接从这张航拍影像里按色相分离、再做矩形连通域切分出来的真实屋顶轮廓；
湖背后 90 公里的山脊线则来自另一份覆盖 197 × 118 公里的 z12 高程场——也就是日本阿尔卑斯真正的天际线。

渲染换成 **three.js r160 + WebGL2**，用 Playwright + Chromium 的 SwiftShader 后端在纯 CPU 上跑：
天空是程序化的蓝调渐变，暖色带只贴着太阳的方位角展开，两层 fbm 卷云铺在透视投影的平面上——
同一段着色器函数也被水面调用，所以湖里连云一起反射；水面是按真实岸线三角化出来的平面，
菲涅耳混合深水与天空，外加一条朝阳的粼光带；远山按四个距离带各自求出 720 个方位角上的最大仰角，
逐层做空气透视；镇子是 43,188 栋楼的一次实例化绘制，窗格由实例尺寸推导、逐窗按哈希决定亮不亮；
最后是 ACES 色调映射、窗灯与太阳的辉光，以及带暗角和冷色阴影的收尾调色。

三张图版：

| # | 图版 | 内容 | 文件 |
|---|---|---|---|
| 01 | 黄昏 | 东岸山腰俯瞰真实的諏訪湖：太阳在西偏北八ヶ岳方向的山脊后 1.6°，湖面拖出一条粼光带，两岸町屋的窗灯陆续亮起，远山退成一层层蓝调剪影 | `assets/dusk.webp` 1600 × 900 |
| 02 | 白昼 | 同一机位的夏日午后：真实岸线、冈谷与诹访的町屋、东岸的水田与背后的山脉 | `assets/day.webp` 1600 × 900 |
| 03 | 俯瞰 | 8 公里高空正下方、正北朝上：真实的湖岸线、西岸密排的町屋、东岸的水田与南面的森林 | `assets/map.webp` 1024 × 1024 |

交互：左右拖动画面，三张图版会按手指位置连续交叉淡化、松手吸附到最近的一张（上下拖动仍然交给页面滚动）；
轻点画面切到下一张；左下角三个标签可直接跳转；键盘 ← → 或 1 2 3 也可以。画面有极慢的漂移，
系统开了「减少动态效果」时会关掉。页面暴露 `window.Itomori`（`go` / `next` / `prev` / `state`）供测试用。

重建步骤与数据出处见上面的 Rebuild 一节。源码在 `src/v3/`。

素材出处：[AWS Terrain Tiles (Mapzen)](https://registry.opendata.aws/terrain-tiles/)（公共领域）；
Bing 航拍影像 © Microsoft，此处用于非商业重建，商业发布前请替换成有权使用的影像。