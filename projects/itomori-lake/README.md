# 糸守湖 · Itomori Lake

**English** · [简体中文](#中文)

The lake from Makoto Shinkai's *Your Name* is a fictional crater lake in Gifu. The place it was
modelled on is real: **Lake Suwa (諏訪湖)** in Nagano Prefecture, Japan — a long, shallow, glacial
lake in a basin ringed by mountains, with the towns of Suwa and Okaya pressed against its shore.

Version 4 stops drawing pictures of the lake and rebuilds the real one as a **live, walkable scene**.
Every surface comes from measured data: the height field is a public-domain terrain model, the ground
is an aerial photograph of the actual basin, the shoreline is the boundary the water actually floods,
the 43,188 buildings are footprints detected in that photograph, and the mountain ranges behind the
lake are the real skyline of the Japanese Alps, 90 km out. three.js on WebGL2 renders it at run time
with a procedural dusk sky, a sky-reflecting water surface, window light that switches on across the
towns, and the sun's glitter path lying on the lake.

| | |
|---|---|
| Live demo | <https://gsvegetable.github.io/gongshui-open-source/itomori-lake/> |
| Source | <https://github.com/GSvegetable/gongshui-open-source/tree/main/projects/itomori-lake> |
| Version | 4.1.0 |
| License | [MIT](LICENSE) |

## The scene

There is no text on the picture — no title, no captions, no numbers, no buttons. The scene is the
whole work, and the only chrome is a two-pixel loading line that disappears once the data is in.

The camera stands on the eastern slope above Okaya, 16 m above the ground, looking west-north-west
across the lake towards the Yatsugatake massif. The sun sits 1.6° above that ridge, laying a glitter
path over the water; the towns on both shores light their windows; the far ranges fall away into
layered blue haze.

## How to play

| Action | Result |
|---|---|
| Drag | Look around: left / right is yaw, up / down is pitch |
| W A S D, arrow keys | Walk inside a small area around the viewpoint (170 m radius) |
| Q / E, Shift | Drop / rise, and walk faster |
| Wheel, pinch | Zoom the field of view (20°–70°) |
| 1 / 2 | Dusk / daylight, from the keyboard |

The **dusk / daylight switch lives in the host page** — the detail panel of 糸守湖 on 宫水.com, next
to the description. It drives the scene through `postMessage`, and the transition is continuous:
over 1.4 s the sun's azimuth and altitude, the sky's three colour bands, the haze, the fog, the
exposure, the bloom, the water's deep and shallow colour and every window light cross-fade from one
mode to the other — nothing is rebuilt, so the picture never flickers. The scene reports its current
mode back to the host, so the buttons always match what you see.

The page exposes `window.Itomori` (`setMode`, `toggle`, `reset`, `state`) for tests, and
answers `{ type: 'itomori:mode' }` / `{ type: 'itomori:command', command: 'reset' }` messages
from its host.

## How it was made

### Data

- **Height field** — AWS *Mapzen Terrain Tiles* (Terrarium encoding), z14 over
  lon 137.944 – 138.472 / lat 35.960 – 36.333: 504 tiles stitched into a **5376 × 6144** float32 grid at
  **7.72 m/px**, downsampled to the 449 × 400 grid the scene uses. A second, coarser download (z12,
  375 tiles, 30.9 m/px) covers a 197 × 118 km window so the real skyline out to 90 km is available.
- **Ground** — Bing aerial imagery, four layers deep, because one texture cannot be sharp at
  40 m and at 7 km at the same time:
  - **far** — 2048 px over the whole 22.5 × 20 km region of interest (11 m/px), z13/z15/z16/z17
    composited with the higher zoom taking priority;
  - **mid** — 3072 px over the 12.4 × 8.7 km z17 window that holds the entire lake basin (4 m/px);
  - **near** — 2048 px over a 1.2 km window around the viewpoint, built from **z18 tiles at their
    native 0.48 m/px** (0.59 m/px), so the ground you are standing on is not a blur;
  - **ultra** — 1536 px over a 450 m window around the viewpoint, mosaicked from freshly downloaded
    **z19 tiles at 0.24 m/px** (0.29 m/px): the closest the public imagery goes.
  The four are blended by world position inside the terrain shader, and the **buildings sample the
  same stack**, so a roof carries the actual pixels of that roof from the photograph.
- **Houses** — 43,188 footprints, sorted into pitched-roof-along-x, pitched-roof-along-z and flat
  roofs, each with a gable end and an eave board that overhangs the wall; the wall colour varies
  per house and the roof face is the photograph.
- **Grounding** — a contact-shadow map baked from the footprints darkens the ground around every
  house, and a distance-to-shore field baked from the real shoreline makes the water shallows near
  the bank and reflect the bank rather than the sky.
- **Lake** — the water surface in the terrain model is a perfectly flat plateau, so the lake boundary
  is found by flooding the height field below 757 m and keeping the connected component that contains
  the lake centre. It measures **12.19 km²** against the published 12.2 km², with its centroid at
  **36.0490 °N, 138.0850 °E** against the published 36.04917 °N, 138.08528 °E. The 179-point shoreline
  is triangulated into the water mesh — not a masked plane.
- **Buildings** — roof footprints detected in the aerial photograph by hue separation (vegetation /
  water / built structure), rectangular connected-component labelling and splitting of elongated
  blobs: **43,188 footprints**, drawn as one instanced mesh with per-window lights at dusk.
- **Skyline** — maximum elevation angle per azimuth in four distance bands (7–16 / 16–32 / 32–56 /
  56–90 km) turned into four ridge lines with aerial perspective.

### Renderer

three.js r160 on WebGL2, with the library and the four post-processing passes it needs vendored
into `vendor/three/` — the work pulls nothing from the network. Custom sky and water shaders share
one function, so the lake reflects the clouds as well as the colour; the water is a mesh
triangulated from the real shoreline, mixing deep and shallow colour by Fresnel with the sun's
glitter path on top; the ridges are four curtains of real skyline; the towns are three instanced
draws of 43,188 volumes with pitched roofs, gable ends and eave boards
of 43,188 boxes whose roofs are projected from the photograph; then UnrealBloom, ACES tone mapping
and a vignette / cool-shadow grade.

### Interaction

A small rig owns the camera: yaw and pitch from pointer drag, translation on the horizontal plane
from the keyboard, clamped to a 170 m radius around the start so you can never leave the scene, with
the eye height following the terrain under it. The host's pause protocol still works — the shared
shim freezes the frame loop when a work scrolls out of view.

## Rebuild

```bash
# 0. python3 -m venv .venv && . .venv/bin/activate && pip install numpy pillow

# 1. terrain height field (AWS Terrarium)
python3 data/terr.py                                   # → data/h14.npy, data/h14.json
python3 data/far_dem.py                                # → data/far12.npy, data/far12.json

# 2. aerial imagery (Bing) and its mosaics
python3 data/fetch_bing.py
python3 data/fetch_bing2.py 16 35.99579 36.09350 137.98828 138.16406
python3 data/fetch_bing2.py 15 35.98690 36.13787 137.96631 138.20801
python3 data/fetch_bing2.py 13 35.96022 36.35053 138.03223 138.47168

# 3. scene bundle
python3 data/prep_scene.py                             # → ground.jpg, grid, buildings
python3 data/detect2.py                                # → 43,188 building footprints
python3 data/fix_scene.py                              # → grid.f32 + filled lake mask
python3 data/lake_poly.py                              # → lake_poly.json (179-point shoreline)
python3 data/far_ridge.py                              # → far_ridge.json (4 skyline bands)

# 4. the three-layer ground stack (downloads z18 for the near window)
python3 data/build_stack.py                            # → data/ground_{far,mid,near}.webp
```

## Credits

- [AWS Terrain Tiles (Mapzen)](https://registry.opendata.aws/terrain-tiles/) — Terrarium-encoded height
  field, public domain.
- Bing aerial imagery — © Microsoft. Used here for a non-commercial reconstruction; replace it with
  imagery you have the rights to before publishing anything derived from it commercially.
- The height field, the detected buildings and the scene are produced by the scripts in `src/v3/`
  and `src/v4/`.

## 中文

新海诚《你的名字》里的糸守湖是岐阜县一个虚构的火山口湖。它原型的地方是真的：**长野县諏訪湖**——
一个被群山环抱的狭长冰蚀湖，诹访市和冈谷市就贴着湖岸住。

4.0 版不再「画」这个湖，而是把它重建成一块**能走进去的实时场景**。画面里的每一层都来自实测数据：
高程场是 AWS Mapzen Terrarium 公共地形瓦片（z14，5376 × 6144，7.72 米/像素）；地表是真实盆地的
航拍影像；岸线是按水位淹没高程场后取连通域得到的边界，量出 **12.19 平方公里**（官方 12.2），
湖心在 **36.0490°N, 138.0850°E**（官方 36.04917°N, 138.08528°E）；**43,188 栋建筑**是直接从这张航拍
影像里按色相分离、再做矩形连通域切分出来的真实屋顶轮廓；湖背后 90 公里的山脊线来自另一份覆盖
197 × 118 公里的 z12 高程场——也就是日本阿尔卑斯真正的天际线。

地表按远近分成三层贴图：远景 2048² 铺满 22.5 × 20 公里（11 米/像素），中景 3072² 覆盖 z17 的
12.4 × 8.7 公里窗口（4 米/像素），近景是视点周围 1.2 公里、用 **z18 原生 0.48 米/像素**重新下载
拼出来的 2048²（0.59 米/像素）。三层在地形着色器里按世界坐标混合，**建筑也采样同一套贴图**，
所以每一栋楼的屋顶就是照片里那片屋顶的像素。

交互：拖动画面上下左右转视角，WASD 或方向键在视点周围 170 米内自由走动，Q / E 升降，Shift 加速，
滚轮和双指变焦。**黄昏 / 白昼的切换按钮放在宿主页面**——宫水.com 上糸守湖的详情面板里，
通过 `postMessage` 驱动：1.4 秒里太阳的方位角与高度角、天空的三段颜色、霾、雾、曝光、辉光、
水面的深浅色和每一扇窗灯一起连续换过去，中间不重建任何东西，所以画面不会闪。作品页会用
`itomori:state` 把当前模式回传，按钮状态永远和画面一致。

画面上没有任何文字：没有标题、没有说明、没有数字，也没有按钮，只剩一条两像素的载入进度线。
重建步骤与数据出处见上面的 Rebuild 一节。源码在 `src/v3/` 与 `src/v4/`。

素材出处：[AWS Terrain Tiles (Mapzen)](https://registry.opendata.aws/terrain-tiles/)（公共领域）；
Bing 航拍影像 © Microsoft，此处用于非商业重建，商业发布前请替换成有权使用的影像。
