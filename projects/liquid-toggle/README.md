# Liquid Mercury Toggle / 水银液态开关

Version: **2.0.0**

A tactile liquid-metal switch with two selectable engines. Version 2.0.0 uses a Position Based Fluids (PBF) particle solver with density constraints, pressure correction, viscosity and cohesion approximating surface tension; a WebGL2 metaball conductor renderer turns the particle field into a continuous reflective mercury surface. The archived 1.7.3 engine remains available as the original spring-and-trail implementation.

## Highlights
- Mercury-like deformation, elastic drag, impact compression and detached droplets.
- Three selectable physical modes: automatic return, pulse-driven liquid inertia on every toggle, and device orientation that moves only droplets outside the capsule.
- Click, pointer drag, touch and keyboard interaction.
- Reusable `<liquid-toggle>` custom element; no framework or runtime dependency.
- Neutral silver chrome by default, with a restrained one-third-strength grazing-angle edge response and a fuller front-facing silver surface; rectangular softbox and strip-light reflections with controlled dark-card contrast, optional custom accent color and configurable width.
- Form-associated custom element with checked state, disabled state and form reset/restore support.
- Reduced-motion-aware particle and deformation behavior.
- Isolated iframe embed loader for portfolio and third-party pages.

## Standalone preview

Open `index.html`. Hosted demo:
https://gsvegetable.github.io/gongshui-open-source/liquid-toggle/

The portfolio embed defaults to the 2.0.0 particle-fluid engine. Its detail panel can switch to the preserved 1.7.3 engine. The exact original files are archived in `versions/1.7.3/`.

## Use as a Web Component

```html
<script src="https://gsvegetable.github.io/gongshui-open-source/liquid-toggle/liquid-toggle.js"></script>
<liquid-toggle checked aria-label="Night mode" name="night-mode" value="on"></liquid-toggle>
```

Attributes: `checked`, `disabled`, `glow`, `name`, `value`. Set `--lt-width` for width and `--lt-glow` for the CSS accent color. The element exposes `checked`, `disabled`, `value`, `mode`, `setMode('return' | 'pulse' | 'gyro')`, `enableGyro()`, `disableGyro()` and `toggle()`. Modes are `return` (detached droplets flow back), `pulse` (each toggle injects a damped inertial impulse into the mercury body, creating a forward surge, compression and rebound with a restrained fine spray), and `gyro` (device tilt affects only detached droplets outside the capsule; the switch body remains independent). Call `enableGyro()` directly from a user gesture; browsers that require sensor permission will prompt at that point. User changes emit bubbling, composed `input` and `change` events with `event.detail.checked`.

## Embed as an isolated preview

```html
<div id="mercury-toggle" style="width:100%;aspect-ratio:2.14"></div>
<script src="https://gsvegetable.github.io/gongshui-open-source/liquid-toggle/embed.js?v=1.7.2" data-target="mercury-toggle"></script>
```

The mount element exposes `gongshuiEmbed`: await `ready`, then call `setChecked(true)`, `setGlow('#ff7a59')`, `setDisabled(false)`, `setMode('pulse')`, `onChange(callback)` or `destroy()`. The standalone preview renders detached droplets across the full viewport in every direction, with enough travel time to reach distant screen edges, while keeping the switch itself at its original size; embedded previews keep particles inside the iframe boundary so they cannot spill over the host page. The preview includes all three mode controls; gyro permission is requested only after the user taps the gyro control. The iframe validates both `event.source` and `event.origin` for incoming messages. It does not read host-page globals, storage, or DOM.

## Rendering and performance

The 2.0.0 solver advances at a fixed 120 Hz step and performs four PBF constraint iterations per step. Particle density constraints preserve volume, artificial pressure correction reduces particle clumping, XSPH viscosity smooths local velocity differences, and a weak cohesion term approximates surface tension. The WebGL2 renderer evaluates a bounded particle metaball field and shades its continuous surface with reflected rectangular studio lights. Browsers without WebGL2 retain interaction through a Canvas 2D fallback, with a simpler metallic appearance. This is a real-time physically-based approximation, not a fully validated scientific mercury simulation.

No external images, fonts, libraries, APIs, or build step are required.

## License

This project retains the author's copyright. No separate reuse license is granted by this directory; check with the author before redistributing or incorporating the source into another product.


In embedded mode, the preview hides its internal mode selector and status copy so host pages can place those controls in their own detail UI. The host can change modes through the embed API; the standalone preview keeps its full controls.
