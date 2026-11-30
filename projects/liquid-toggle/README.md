# Liquid Mercury Toggle / 水银液态开关

Version: **2.0.1**

A tactile liquid-metal switch with two selectable engines. The current engine uses a Position Based Fluids (PBF) particle solver and a WebGL2 metaball conductor renderer. The original 1.7.3 spring-and-trail implementation is preserved byte-for-byte under `versions/1.7.3/`.

## Engines

- **2.0.1 · Particle Fluid** — density constraints, pressure correction, XSPH viscosity and a cohesion term approximating mercury's high surface tension. Particle state drives the liquid's movement and shape.
- **1.7.3 · Original Spring Engine** — the previous spring dynamics, drag trail, impact response, detached droplets, automatic return, pulse and gyro modes.

The portfolio detail panel provides two buttons to switch between the engines without leaving the work.

## Standalone preview

Open `index.html`. Hosted demo:

https://gsvegetable.github.io/gongshui-open-source/liquid-toggle/

The standalone entry point loads the 2.0.1 particle-fluid engine. The previous files remain available at `versions/1.7.3/index.html`.

## Use the 2.0.1 Web Component

```html
<script src="https://gsvegetable.github.io/gongshui-open-source/liquid-toggle/sph-toggle.js"></script>
<mercury-sph-toggle aria-label="Mercury switch"></mercury-sph-toggle>
```

The element supports click, pointer drag and keyboard interaction. Its `checked` property reflects the switch state; `setChecked(boolean)` synchronizes the state and target position, `commit(boolean)` changes state and emits a bubbling, composed `change` event, and `toggle()` toggles the state.

## Embed in another page

```html
<div id="mercury-toggle" style="width:100%;aspect-ratio:2.14"></div>
<script src="https://gsvegetable.github.io/gongshui-open-source/liquid-toggle/embed.js?v=2.0.1"
        data-target="mercury-toggle" data-engine="sph"></script>
```

The mount element exposes `gongshuiEmbed`: await `ready`, then call `setChecked(true)`, `setDisabled(false)`, `setVersion('legacy' | 'sph')`, `getVersion()`, `onChange(callback)` or `destroy()`. Checked state is preserved when switching engines. `setGlow(color)` and `setMode('return' | 'pulse' | 'gyro')` apply to the legacy engine only. The loader defaults to 2.0.1; use `data-engine="legacy"` to start with 1.7.3. The embed loader validates both `event.source` and `event.origin` for incoming messages.

The 1.7.3 engine retains its original `<liquid-toggle>` Web Component API and its return, pulse and gyro modes. Those controls are specific to the legacy engine.

## Physics and rendering

The 2.0.1 solver advances at a fixed 120 Hz step and performs four PBF constraint iterations per step. Density constraints preserve particle volume, pressure correction limits clumping, XSPH viscosity smooths local velocity differences after velocity reconstruction, while damped centroid control and bounded collision response suppress solver energy buildup, and weak cohesion approximates surface tension. The WebGL2 renderer evaluates a bounded particle metaball field and shades its continuous surface with reflected studio cards. Browsers without WebGL2 retain basic interaction through a Canvas 2D fallback.

This is a real-time physically-based approximation, not a fully validated scientific mercury simulation. It is designed for interactive browser use and moderate particle counts rather than laboratory-grade accuracy.

No external images, fonts, libraries, APIs, or build step are required.

## License

This project retains the author's copyright. No separate reuse license is granted by this directory; check with the author before redistributing or incorporating the source into another product.
