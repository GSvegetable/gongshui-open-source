# 云脊滑降 · Cloud Ridge Descent

**English** · [简体中文](#中文)

An endless downhill ski run on a procedurally generated high alpine ridge, at golden hour.
No buttons: **slide up and down on the screen to pitch the skier, slide sideways to carve.**
The mountain, the snow, the sky, the cloud sea and the light are all generated in code — the
work loads no image, font, model or audio file.

| | |
|---|---|
| Live demo | <https://gsvegetable.github.io/gongshui-open-source/cloud-ridge-descent/> |
| Single file | <https://gsvegetable.github.io/gongshui-open-source/cloud-ridge-descent/dist/cloud-ridge.html> |
| Source | <https://github.com/GSvegetable/gongshui-open-source/tree/main/projects/cloud-ridge-descent> |
| Version | 1.0.0 |
| License | [MIT](LICENSE) |

## Play

| Action | Result |
|---|---|
| Slide **up** | Stand up — brake, and lift the nose on landing |
| Slide **down** | Tuck — accelerate, and rotate forward in the air |
| Slide **left / right** | Carve across the fall line |
| Release | The posture eases back to centre |
| Keyboard | Arrow keys / WASD mirror the gestures (desktop testing only) |

The line runs downhill forever over a ridge that keeps dropping away. Breaks in the slope
launch you off a cliff for 50–70 m and three seconds of air. How you pitch yourself in the
air decides the landing: land flat and the combo keeps climbing, land crossed up and you
crash, lose the combo and start again.

## How it works

- **One surface, two implementations** — the height field exists once in JavaScript and once
  in GLSL, mirrored line for line. A GPU read-back test compares 66 sample points and fails
  the build if the two ever disagree, so the surface you ride and the surface you see can
  never drift apart.
- **Terrain** — three square LOD rings follow the skier (2.5 m near, 10 m mid, 96 m far out to
  7 km), with the height evaluated in the vertex shader. The far ring carries the distant
  snow peaks, the mid ring the flanks, the near ring the wind-carved surface.
- **Light** — a 20° sun at golden hour, a Rayleigh/Mie single-scattering sky baked into an
  equirectangular LUT, GGX specular for the snow crust, and a shadow map that follows the
  skier so the ridge, the trees and the skier all cast real shadows.
- **Post** — HDR pipeline, ACES tone mapping, a five-level bloom, radial god rays, radial
  speed blur and a speed-dependent chromatic split.
- **Air** — cloud sea below the course, drifting snow, spray thrown off the skis, and the
  two ski tracks carved into the snow behind you.

## 中文

一场无尽的下坡滑雪：山脊、雪面、云海与光线全部由代码生成，不加载任何图片、字体、模型或音频文件。

**没有按钮**——在屏幕上上下滑动控制俯仰，左右滑动刻滑，松手回到中立姿态。

| 操作 | 结果 |
|---|---|
| **向上滑** | 立身刹车，落地时抬头 |
| **向下滑** | 收身加速，空中前空翻 |
| **左右滑** | 横向刻滑 |
| 键盘 | 方向键 / WASD 与手势等价（仅供桌面测试） |

山脊一路向下，断崖处会被抛起 50–70 米、三秒左右的腾空。空中怎么调整姿态决定落地：
踩平了落地，连击继续涨；横着落地就摔，连击清零重新来。

## License

[MIT](LICENSE)
