# 山谷一年 · A Year in the Valley

**English** · [简体中文](#中文)

A pixel valley that lives through a whole year. Day and night, four seasons, weather, creatures and
lamplight are all generated in code — no image, font or audio file is loaded.

| | |
|---|---|
| Live demo | <https://gsvegetable.github.io/gongshui-open-source/valley-year/> |
| Source | <https://github.com/GSvegetable/gongshui-open-source/tree/main/projects/valley-year> |
| Version | 1.0.0 |
| License | [MIT](LICENSE) |

## Play

| Action | Result |
|---|---|
| Drag · wheel · ← → | Pan along the valley |
| Click the sky | Launch a sky lantern |
| Click the bank | Plant a tree; it grows from sapling to full size |
| Click the water | A ripple, and sometimes a fish jumps |
| Buttons, or `1`–`4` `W` `T` `M` `A` `H` | Season · weather · time speed · sound · auto · hide the panel |

Time runs on its own: one day lasts 100 seconds at 1×, and each season is one day, so a full year is
about seven minutes. Weather and season can be taken over at any time.

## Embed

```html
<script src="https://gsvegetable.github.io/gongshui-open-source/valley-year/embed.js"></script>
```

The loader mounts an isolated iframe through the shared runtime. Inside the gallery the buttons can be
moved into the site's detail panel; the work answers `gongshui:work:command` with
`season` / `weather` / `speed` / `sound` / `auto`.

## How it works

- **Terrain** — four parallax layers (far peaks, forest, village hills, riverbank) are generated from
  seeded noise and pre-rendered per season; the next season is built in the background and cross-faded.
- **Light** — the terrain is multiplied by an ambient colour plus every lamp, window, lantern and
  firefly, so night really is lit by its lights.
- **Water** — the frame above the shoreline is mirrored back with a travelling ripple, then tinted.
- **Sky** — a dithered band gradient, sun, moon, stars, aurora, drifting clouds and shooting stars.
- **Sound** — wind, rain, water, crickets, thunder and a chime for each lantern, synthesised with
  Web Audio. Off until you ask for it.

## 中文

一座会过完一整年的像素河谷：昼夜、四季、天气、生灵与灯光，全部由代码生成，不加载任何图片、字体或音频文件。

| 操作 | 结果 |
|---|---|
| 拖动 · 滚轮 · ← → | 沿着山谷平移 |
| 点天空 | 放一盏孔明灯 |
| 点河岸 | 种一棵树，从幼苗长到成材 |
| 点水面 | 起一圈涟漪，偶尔有鱼跃出水面 |
| 按钮，或 `1`–`4` `W` `T` `M` `A` `H` | 季节 · 天气 · 时间流速 · 声音 · 自动 · 收起面板 |

时间自己会走：1× 速度下一昼夜 100 秒，一个季节是一昼夜，一整年大约七分钟。天气和季节随时可以接管。

## License

[MIT](LICENSE)
