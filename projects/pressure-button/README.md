# PRESSURE — 精密压力按钮

Version: **1.0.0**

PRESSURE is a single tactile interaction study: a precision-machined control surface surrounding a warm pressure membrane. It is intentionally one button, not a button library.

## Interaction

- Pointer, touch and keyboard operation.
- Press travel is driven by a damped spring integrator; the housing remains fixed while the central piston travels.
- Release toggles the electrical state and produces a damped mechanical rebound.
- A deforming SVG membrane and concentric pressure wave respond to impact.
- Disabled and reduced-motion states are supported.
- The component is isolated as a custom element and can be embedded through an origin-checked iframe bridge.

## Preview

https://gsvegetable.github.io/gongshui-open-source/pressure-button/

## Embed

```html
<div id="pressure-button" style="width:100%;aspect-ratio:1"></div>
<script src="https://gsvegetable.github.io/gongshui-open-source/pressure-button/embed.js?v=1.0.0" data-target="pressure-button"></script>
```

The mount receives a `gongshuiEmbed` API: await `ready`, then use `setChecked(boolean)`, `setDisabled(boolean)`, `toggle()`, `onChange(callback)` or `destroy()`.

## Use the custom element directly

```html
<script src="https://gsvegetable.github.io/gongshui-open-source/pressure-button/pressure-button.js"></script>
<pressure-button aria-label="Power control"></pressure-button>
```

The element exposes `checked`, `disabled` and `toggle()`. It emits bubbling, composed `input` and `change` events with `event.detail.checked`.

No framework, external images, fonts, runtime libraries, or build step are required.

## License

This project retains the author's copyright. No separate reuse license is granted by this directory; check with the author before redistributing or incorporating the source into another product.
