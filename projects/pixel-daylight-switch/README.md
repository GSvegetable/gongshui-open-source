# Pixel Daylight Switch

[![Quality checks](https://github.com/GSvegetable/gongshui-open-source/actions/workflows/pixel-daylight-quality.yml/badge.svg)](https://github.com/GSvegetable/gongshui-open-source/actions/workflows/pixel-daylight-quality.yml)
[![npm version](https://img.shields.io/npm/v/pixel-daylight-switch-gsvegetable)](https://www.npmjs.com/package/pixel-daylight-switch-gsvegetable)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**Languages:** [English](README.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md)

![Five animated pixel-world scenes](assets/scene-gallery.png)

*A tiny animated world, held inside a refractive glass switch.*

Pixel Daylight Switch is a draggable day/night UI component. Move its glass control to travel between day, dusk and night while a miniature pixel-art world changes inside the lens. It uses vanilla JavaScript, WebGL2 and a Canvas 2D fallback, with no third-party runtime dependency.

**[Open the live demo](https://gsvegetable.github.io/gongshui-open-source/pixel-daylight-switch/)** · **[Launch the parameter lab](https://gsvegetable.github.io/gongshui-open-source/pixel-daylight-switch/demos/playground.html)** · **[Try the glass upload & drag lab](https://gsvegetable.github.io/gongshui-open-source/pixel-daylight-switch/demos/glass-engine.html)** · **[Install from npm](https://www.npmjs.com/package/pixel-daylight-switch-gsvegetable)**

## Start here

| Goal | Direct link |
| --- | --- |
| Experience the switch | [Live demo](https://gsvegetable.github.io/gongshui-open-source/pixel-daylight-switch/) |
| Customize scenes and visual behavior | [Interactive parameter lab](https://gsvegetable.github.io/gongshui-open-source/pixel-daylight-switch/demos/playground.html) |
| Inspect the component | [Preview page](https://gsvegetable.github.io/gongshui-open-source/pixel-daylight-switch/demos/preview.html) |
| Add an isolated iframe to a website | [Embed loader source](embed.js) |
| Use it as a JavaScript component | [npm package](https://www.npmjs.com/package/pixel-daylight-switch-gsvegetable) |
| Framework integration recipes | [React and Vue examples](docs/INTEGRATIONS.md) |
| Standalone glass engine | [Guide](docs/GLASS_ENGINE.md) · [Live demo](https://gsvegetable.github.io/gongshui-open-source/pixel-daylight-switch/demos/glass-engine.html) |
| Scene plugin authoring | [Guide](docs/SCENE_PLUGINS.md) |
| Change history | [Changelog](docs/CHANGELOG.md) |

## Embed with one script

Add this script where you want the isolated work to appear:

```html
<script src="https://gsvegetable.github.io/gongshui-open-source/pixel-daylight-switch/embed.js"></script>
```

The loader creates a responsive container and runs the original component inside a separate iframe. Its Canvas/WebGL renderer, CSS and event handling do not execute in or modify the host document. You can configure it with attributes:

```html
<script
  src="https://gsvegetable.github.io/gongshui-open-source/pixel-daylight-switch/embed.js"
  data-scene="seaside"
  data-weather="snow"
  data-start-night="true"
  data-width="100%"
  data-ratio="1.6439"
  data-label="Pixel Daylight Switch">
</script>
```

Supported scene values: `countryside`, `japanese-street`, `apartment`, `seaside`, `mountain-cabin`. The loader exposes its instance API on the generated slot as `slot.gongshuiEmbed`; after the slot's `gongshui:embed:ready` event, call `slot.gongshuiEmbed.setScene('countryside')` to change scenes.

For exact placement, create a container and point the loader at it:

```html
<div id="my-daylight-switch" style="width:100%;height:260px"></div>
<script
  src="https://gsvegetable.github.io/gongshui-open-source/pixel-daylight-switch/embed.js"
  data-target="my-daylight-switch"
  data-scene="countryside">
</script>
```

## Install from npm

```bash
npm install pixel-daylight-switch-gsvegetable
```

The npm package remains a separate integration option for applications that intentionally want the component mounted in their own DOM. Importing it is SSR-safe; call `mount()` only in a browser after the target element exists. See [React and Vue recipes](docs/INTEGRATIONS.md).

## Development and tests

```bash
git clone https://github.com/GSvegetable/gongshui-open-source.git
cd gongshui-open-source/projects/pixel-daylight-switch
npm test
```

Run the Chromium browser regression suite:

```bash
npm install --no-save @playwright/test@1.56.1
npx playwright install chromium
npm run test:browser
```

The iframe embed is the recommended integration for third-party websites. The npm package and direct browser runtime are intentionally retained for advanced developers who explicitly want a component rather than an isolated embed.

## License

[MIT](LICENSE). Versions up to 3.1.1 on npm were published under the Unlicense; the repository and every later release are MIT.
