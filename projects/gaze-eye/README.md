# 凝视 · 字符之眼 · Gaze · Eye of Characters

**English** · [简体中文](#中文)

A single eye made of red and white characters on a pure black field. The glyph atlas is drawn at
runtime onto a 2D canvas; every cell of the frame picks one character by brightness and colours it
red or white. Press and drag with a finger or mouse and the eye glances at you now and then — it also
blinks, its pupil breathes and shrinks when it focuses, and every few seconds a block of rows slips
sideways like a glitch. One inline WebGL1 shader, no external resource.

| | |
|---|---|
| Live demo | <https://gsvegetable.github.io/gongshui-open-source/gaze-eye/> |
| Source | <https://github.com/GSvegetable/gongshui-open-source/tree/main/projects/gaze-eye> |
| Version | 1.0.0 |
| License | [MIT](LICENSE) |

## Play

| Action | Result |
|---|---|
| Hold and drag with a finger or mouse | The eye notices after a moment and glances toward your pointer |
| Pointer at rest | The eye drifts on its own: sometimes straight ahead, sometimes off to one side |
| Wait | It blinks (close 0.28 s, hold to 0.38 s, open to 0.82 s) and glitches every 2.5–6.5 s |

There is no button and no text except the one-line hint at the bottom, which fades out the first time
you press the canvas.

## Embed

```html
<script src="https://gsvegetable.github.io/gongshui-open-source/gaze-eye/embed.js"></script>
```

## How it works

- **Glyph atlas** — 69 characters from dark to bright (space first, then `. ' ^ " , : ; I l ! i > < ~`
  and so on) are painted 16 × 5 onto an offscreen 2D canvas with a bold monospace face, then uploaded
  as a NEAREST-sampled RGB texture. Cell size is `cw = max(5, round(S / 92))` by `ch = round(cw * 1.15)`.
- **The eye** — one fragment shader. The eyelid curves are `top(x)` and `bot(x)`; `blink` blends both
  toward `meet = mix(top, bot, 0.6)`. Inside the opening the eyeball is a sphere of radius 1.06 whose
  normal is rotated into the gaze frame, giving `a = acos(q.z) / 0.55`: under `pup` the pupil is
  black, under 1 the iris is a mix of red and white radial spokes, a thin black limbal ring sits at
  1.09, and beyond it the sclera is fbm noise. Two small catchlights sit on `f.xy * R`.
- **Skin, brows and lashes** — outside the opening the coordinates are pushed by the lid crease and
  nudged by the gaze; fbm layers become skin grain and wrinkles, eleven rotated blobs sum into the
  brows, flow noise becomes hair strokes, sparse hash hits become sparkles. Lashes are cut with
  `fract(k) - 0.5` across both lids, and when the eye is closing a seam line and lid wrinkles appear.
- **Characters** — brightness L is clamped and turned into a glyph index with a per-cell flicker
  `gr`; the shader samples the atlas and writes `col * (g * (0.28 + 1.12 * L) + 0.13 * L * L)`.
- **Gaze and glitch** — a spring (stiffness 80, damping 17) chases the target with a little tremor;
  `look()` alternates between the pointer (with a 0.4 chance, or at once when the pointer moved far)
  and drifting off. Glitches last 0.12–0.32 s and shift blocks of three character rows by 0.18 S with
  a 0.68 hash threshold.

## 中文

纯黑背景上一只由红白字符拼成的眼睛。字符图集在运行时现画（69 个字符排进 16×5 的格子），画面里每个
格子按亮度挑一个字符、按红/白两色上色；眼睛、眼皮、睫毛、眉毛与周围皮肤的褶皱都在同一个片元着色器里
算出。按住拖动时它会注意到你、过一会儿瞥过来；不碰它时它自己走神看向旁边，还会眨眼、瞳孔随注视缩放，
每隔几秒有一块整行字符错位闪一下。页面里没有按钮，只有底部一行提示，第一次按下后淡出。

| 操作 | 结果 |
|---|---|
| 按住拖动（手指或鼠标） | 眼球过一会儿瞥向指针 |
| 指针不动 | 自己看前方或看向一侧 |
| 等待 | 眨眼（合 0.28s、停到 0.38s、睁到 0.82s），2.5–6.5 秒错位闪一下 |

## License

[MIT](LICENSE)
