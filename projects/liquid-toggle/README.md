# Liquid Mercury Toggle / 水银液态开关

Version: **3.0.0**

A tactile liquid-metal switch with three selectable engines. The original 1.7.3 spring-and-trail implementation is preserved under `versions/1.7.3/`; PBF 2.0.1 and the independent WCSPH 3.0.0 solver are separate engines.

## Engines

- **2.0.1 · Particle Fluid** — density constraints, pressure correction, XSPH viscosity and a cohesion term approximating mercury's high surface tension. Particle state drives the liquid's movement and shape.
- **3.0.0 · WCSPH Mathematical Engine** — a two-dimensional weakly-compressible SPH solver with kernel-estimated density, Tait equation-of-state pressure, symmetric pressure forces, Newtonian viscosity, color-field surface-tension curvature, gravity, quadratic air drag, and capsule-wall restitution/friction. A fixed set of equal-mass particles preserves total simulated mass; separation and reunion emerge from particle motion rather than particle creation/deletion.
- **1.7.3 · Original Spring Engine** — the previous spring dynamics, drag trail, impact response, detached droplets, automatic return, pulse and gyro modes.

The portfolio detail panel provides three compact engine buttons. The legacy-only return, pulse and gyro controls appear only when 1.7.3 is selected.

## Standalone preview

Open `index.html`. Hosted demo:

https://gsvegetable.github.io/gongshui-open-source/liquid-toggle/

The standalone entry point loads the PBF 2.0.1 engine. The WCSPH engine has its own `math.html` preview; the previous files remain available at `versions/1.7.3/index.html`.

## Use the 2.0.1 PBF Web Component

```html
<script src="https://gsvegetable.github.io/gongshui-open-source/liquid-toggle/sph-toggle.js"></script>
<mercury-sph-toggle aria-label="Mercury switch"></mercury-sph-toggle>
```

The element supports click, pointer drag and keyboard interaction. Its `checked` property reflects the switch state; `setChecked(boolean)` synchronizes the state and target position, `commit(boolean)` changes state and emits a bubbling, composed `change` event, and `toggle()` toggles the state.

## Use the 3.0.0 WCSPH Web Component

```html
<script src="https://gsvegetable.github.io/gongshui-open-source/liquid-toggle/math-toggle.js"></script>
<mercury-math-toggle aria-label="Mercury mathematical fluid switch"></mercury-math-toggle>
```

The mathematical engine uses a two-dimensional weakly-compressible SPH model. With particle mass m, smoothing length h, kernel W, density rho, pressure p, velocity v, and position x, its main terms are:

- rho_i = sum_j m_j W(x_i - x_j, h)
- p_i = (c0^2 rho0 / gamma) [(rho_i / rho0)^gamma - 1] (Tait equation of state; tensile pressure is clamped at zero for stability)
- a_pressure = -sum_j m_j (p_i/rho_i^2 + p_j/rho_j^2) grad(W_ij)
- a_viscosity = mu sum_j m_j (v_j-v_i) × 0.5(1/rho_i + 1/rho_j) × laplacian(W_ij)
- F_air = -0.5 rho_air Cd A |v| v
- kappa = -div(n_hat), F_surface = sigma kappa grad(c) (discrete color-field curvature)
- dv_i/dt = a_pressure + a_viscosity + a_surface + g + F_air/m_i + a_act
- M_total = sum_i m_i = N m (constant particle count and fixed particle mass)
- At a capsule wall: v_n' = -e v_n; v_t' = (1 - mu_f) v_t

Gravity, an actuator acceleration that moves the liquid between switch states, and a continuum-surface-force term derived from color-field normals and curvature are also included. The solver uses a 1/240-second fixed step. It is a physically grounded 2D real-time approximation, not a validated 3D mercury CFD solver; its material constants are tuned for the small browser scene rather than measured laboratory mercury properties.

## Embed in another page

```html
<div id="mercury-toggle" style="width:100%;aspect-ratio:2.14"></div>
<script src="https://gsvegetable.github.io/gongshui-open-source/liquid-toggle/embed.js?v=2.0.1"
        data-target="mercury-toggle" data-engine="sph"></script>
```

The mount element exposes `gongshuiEmbed`: await `ready`, then call `setChecked(true)`, `setDisabled(false)`, `setVersion('legacy' | 'sph' | 'math')`, `getVersion()`, `onChange(callback)` or `destroy()`. Checked state is preserved when switching engines. `setGlow(color)` and `setMode('return' | 'pulse' | 'gyro')` apply to the legacy engine only. The loader defaults to PBF 2.0.1; use `data-engine="legacy"` or `data-engine="math"` to start with 1.7.3 or WCSPH 3.0.0. The embed loader validates both `event.source` and `event.origin` for incoming messages.

The 1.7.3 engine retains its original `<liquid-toggle>` Web Component API and its return, pulse and gyro modes. Those controls are specific to the legacy engine.

## Physics and rendering

The 2.0.1 solver advances at a fixed 120 Hz step and performs four PBF constraint iterations per step. Density constraints preserve particle volume, pressure correction limits clumping, XSPH viscosity smooths local velocity differences after velocity reconstruction, while damped centroid control and bounded collision response suppress solver energy buildup, and weak cohesion approximates surface tension. The WebGL2 renderer evaluates a bounded particle metaball field and shades its continuous surface with reflected studio cards. Browsers without WebGL2 retain basic interaction through a Canvas 2D fallback.

This is a real-time physically-based approximation, not a fully validated scientific mercury simulation. It is designed for interactive browser use and moderate particle counts rather than laboratory-grade accuracy.

No external images, fonts, libraries, APIs, or build step are required.

## License

This project retains the author's copyright. No separate reuse license is granted by this directory; check with the author before redistributing or incorporating the source into another product.
