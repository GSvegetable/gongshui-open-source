# Liquid Mercury Toggle / 水银液态开关

Version: **Fourth 4.0.0 / Math 2.0.4 / Math 3.1.0 / Original 1.7.3**

Four independent versions are available: the untouched original 1.7.3, the preserved mathematical 3.1.0, the mathematical 2.0.4 engine, and the new fourth implementation 4.0.0. The original renderer, capsule geometry, spring-driven main body, metaball surface, trail, splash appearance, pointer interaction and accessibility behavior form the base of the math engine.

## Versions

- **1.7.3 · Original Spring** — preserved in `versions/1.7.3/`. This version is not modified.
- **3.1.0 · Math** — preserved as-is, including its original numerical model.
- **2.0.4 · Math Evolution** — a separate fork of 3.1.0. It adds angular velocity and spin-aware tangential collision impulses, angular-momentum-preserving coalescence, adaptive CFL-style substeps, swept-travel-limited wall handling, and live energy/angular-momentum diagnostics. Its renderer now uses layered studio reflections, velocity-coupled surface ripples, a fine meniscus highlight, multi-lobe specular response and a richer 2D fallback. The 1.7.3 and 3.1.0 sources are not modified.

- **4.0.0 · Mercury Motion** — an independent implementation based on the newly supplied WebGL2/Canvas renderer and spring-driven mercury simulation. It has its own `mercury-switch-v4` custom element, detached-droplet dynamics, trails, splashes, tilt input, and standalone preview under `versions/4.0.0/`. It does not replace or share the original, Math, or Math 2 engine files.

## Mathematical model

The scene is a real-time 2D approximation using scene pixels and area-proportional mass, not a full 3D mercury CFD solver. Its governing calculations include:

- Droplet mass: `m = r²` (constant depth is absorbed into the scene's mass scale).
- Detachment momentum: `M_before V_before = M_after V_after + m v_drop`.
- Density/area pressure: `p = K[(A₀/A)^7 - 1]` (Tait-style compressibility response for the main slug).
- Laplace pressure: `p_L = σ(1/a + 1/b)`.
- Quadratic air resistance: `F_air = -½ ρ_air C_d A_proj |v|v`.
- Viscous resistance: `F_visc = -6π μ r v` (Stokes-like drag approximation).
- Capillary cohesion potential: `U_σ(d) = -σ 2πr exp(-d/λ)`; its force is `F_σ = -dU_σ/dd), drawing detached drops back toward the main body.
- Droplet collision impulse: `J = -(1+e)v_n/(1/m₁+1/m₂)`, with tangential friction.
- Coalescence: `m = m₁+m₂`, `v = (m₁v₁+m₂v₂)/(m₁+m₂)`, and `r = √(r₁²+r₂²)`.
- Wall impact: normal velocity uses restitution `v_n'=-e v_n`; tangential velocity is reduced by friction.

The fixed-step integrator remains at 120 Hz. Coefficients are tuned for the browser scene's visual scale; they are not laboratory-measured mercury constants. The model is physically motivated and conserves the represented mass and linear momentum in its explicit droplet transfer/collision operations, but the original spring-controlled slider and 2D approximations mean this should not be described as a validated scientific fluid solver.

## Preview

The root `index.html` and `math.html` preview the mathematical version. The untouched original remains at `versions/1.7.3/index.html`; the fourth version has its own preview at `versions/4.0.0/index.html`.

Hosted preview:

https://gsvegetable.github.io/gongshui-open-source/liquid-toggle/

## Web component

```html
<script src="https://gsvegetable.github.io/gongshui-open-source/liquid-toggle/math-toggle.js"></script>
<liquid-toggle-math aria-label="Mercury mathematical switch"></liquid-toggle-math>
```

The math element retains the original component's interaction and rendering API, under its own tag name so it can coexist with the original in separate documents.

## Embed

The quickest integration is two lines: add a mount point and load the script. No package manager, build step, or local source files are needed.

```html
<div id="mercury-toggle"></div>
<script src="https://gsvegetable.github.io/gongshui-open-source/liquid-toggle/embed.js" data-target="mercury-toggle" data-engine="math2" data-width="100%" data-height="180px"></script>
```

You can also omit the `div` and `data-target`: the loader automatically creates a mount point immediately before the script tag.

### Parameters

| Attribute | Values | Default |
|---|---|---|
| `data-engine` | `legacy`, `math`, `math2`, `v4` | `math2` |
| `data-width` | CSS length, e.g. `100%`, `320px`, `40vw` | `100%` |
| `data-height` | CSS length, e.g. `180px`, `220px` | automatic aspect ratio |
| `data-glow` | CSS color, e.g. `#cbd5e1` | component default |
| `data-checked` | `true` | `false` |
| `data-disabled` | `true` | `false` |
| `data-label` | Accessible iframe title | Liquid Mercury Toggle · 水银液态开关 |
| `data-lang` | Document language tag | host page language |

### JavaScript API

After loading, the mount element exposes `element.gongshuiEmbed`:

```js
const mercury = document.getElementById('mercury-toggle').gongshuiEmbed;
mercury.setChecked(true);
mercury.setGlow('#cbd5e1');
mercury.setDisabled(false);
mercury.setVersion('v4');
mercury.onChange(({ checked }) => console.log(checked));
```

The API also provides `toggle()`, `setMode('return' | 'pulse' | 'gyro')`, `getVersion()`, `ready`, and `destroy()`. The original-only return, pulse and gyro controls remain available when 1.7.3 is selected. Version changes load in the background and keep the previous working frame visible until the next version is ready.

No external images, fonts, libraries, APIs, or build step are required.

## License

This project retains the author's copyright. No separate reuse license is granted by this directory; check with the author before redistributing or incorporating the source into another product.


## Math 2.0 diagnostics

The 2.0 component exposes `getPhysicsDiagnostics()` for development inspection. It reports translational and rotational kinetic energy, gravitational and capillary potential, stored spring energy, accumulated air/viscous/wall/collision dissipation, angular momentum, bead count, and the adaptive substep ceiling. These are scene-scale diagnostic estimates, not a laboratory-calibrated energy-conservation proof. The integrator uses adaptive substeps capped at eight per 120 Hz tick; this reduces tunnelling risk but is not a full analytic continuous-collision solver.

Standalone preview: `math2.html`. Math 2.0.4 reworks the reflection environment and liquid surface shading: broad softbox and strip-light reflections, deliberate negative fill, restrained motion-advection, curvature-aware reflection softness, a quieter meniscus and a more dimensional fallback renderer.
