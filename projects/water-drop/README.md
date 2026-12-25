# 一滴水 · Water Drop

**English** · [简体中文](#中文)

One drop of water in front of a black field of white wireframe grid. The refraction is real: the grid
behind the drop is bent exactly where the light passes through, colour fringes run along the edge, and
the caustic on the floor keeps moving with the drop. No image, font or audio file is loaded.

| | |
|---|---|
| Live demo | <https://gsvegetable.github.io/gongshui-open-source/water-drop/> |
| Source | <https://github.com/GSvegetable/gongshui-open-source/tree/main/projects/water-drop> |
| Version | 1.0.0 |
| License | [MIT](LICENSE) |

## Play

| Action | Result |
|---|---|
| Move the mouse or a finger | The drop leans, and the grid behind it bends with it |
| Click · tap · `Space` | A ripple runs across the surface of the drop |
| `←` `→` `↑` `↓` | Lean the drop |
| `?quality=low` · `medium` · `high` | Force a render tier instead of auto-detecting |
| `?debug-caustic` | Show the caustic buffer on its own |

## Embed

```html
<script src="https://gsvegetable.github.io/gongshui-open-source/water-drop/embed.js"></script>
```

The loader mounts an isolated iframe through the shared runtime. Inside the gallery the buttons can be
moved into the site's detail panel; the work answers `gongshui:work:command` with
`pulse` / `left` / `right` / `up` / `down`.

## How it works

Three passes, all in one WebGL2 file:

- **Caustic** — photons leave a small area light, hit the drop, refract twice (air → water → air) and
  land on the floor. The landing points are accumulated additively into a floor-space caustic map.
  A caustic is the most direct evidence that the refraction is real rather than faked.
- **Backdrop** — a black field with a white wireframe grid on the floor and on the back wall. The grid
  is anti-aliased in screen space with `fwidth`, so the lines stay one pixel wide at any distance,
  and the caustic is added on top.
- **The drop** — a signed distance field (a sphere blended into a round cone with `smin`, so it is
  round at the bottom and pointed at the top) is ray-marched to get the surface normal. Snell's law
  turns that into a refracted ray, which is then traced back into the backdrop texture. The R, G and B
  channels refract at three slightly different indices of refraction, which is where the colour fringe
  comes from. A low-frequency noise perturbation keeps the surface alive like a liquid rather than a
  polished ball, and a Fresnel term draws the bright rim.

Three quality tiers (640 / 832 / 1280 px on the long edge, 44 / 60 / 88 march steps) are picked from the
GPU string, and a software renderer drops straight to the low tier. `prefers-reduced-motion` stops the
ripple.

## 中文

一滴水，站在一片黑底白线网格前面。折射是真的：网格穿过水滴的地方被真实地弯折，边缘镶出色散的彩边，
地板上的焦散跟着水滴一起流动。全部由代码生成，不加载任何图片、字体或音频文件。

| 操作 | 结果 |
|---|---|
| 移动鼠标或手指 | 水滴微微倾斜，身后的网格跟着一起弯 |
| 点击 · 轻触 · `空格` | 水面荡开一圈涟漪 |
| `←` `→` `↑` `↓` | 倾斜水滴 |
| `?quality=low` · `medium` · `high` | 手动指定画质档（默认自动） |
| `?debug-caustic` | 单独显示焦散缓冲 |

## License

[MIT](LICENSE)
