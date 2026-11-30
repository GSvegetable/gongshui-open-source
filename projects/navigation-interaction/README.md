# Navigation Interaction System / 导航交互系统

Version: **2.0.0**

A complete visual redesign of the 24-button navigation interaction collection. The new direction uses restrained instrument-panel surfaces, consistent precision line icons, quiet typography, responsive layouts, and 24 individually tuned micro-interactions.

## Quick start

Embed all 24 buttons:

```html
<script src="https://gsvegetable.github.io/gongshui-open-source/navigation-interaction/embed.js" data-version="2.0.0"></script>
```

Embed a single sample (zero-based index):

```html
<script src="https://gsvegetable.github.io/gongshui-open-source/navigation-interaction/embed.js" data-sample="7" data-version="2.0.0"></script>
```

Embed selected samples:

```html
<script src="https://gsvegetable.github.io/gongshui-open-source/navigation-interaction/embed.js" data-samples="0,2,7,14" data-columns="4" data-version="2.0.0"></script>
```

## Samples

The 24 stable indices remain unchanged: Home, Direction, Favorite, Compass, List, Verified, Expand, Globe, Window, Note, Calendar, Alert, Medical, Switch, Bookmark, Layout, Location, Layers, Focus, Align, Time, Signal, Image, Terminal.

## Embed options

| Attribute | Description |
|---|---|
| `data-sample` | Show one sample (0–23) |
| `data-samples` | Comma-separated sample indices |
| `data-columns` | Grid columns |
| `data-gap` | Grid gap in pixels (0–48) |
| `data-button-size` | Button size in pixels (24–128) |
| `data-width` / `data-height` | Mount dimensions |
| `data-version` | Document cache version |

## API

```js
const embed = document.querySelector('[data-gongshui-embed="navigation-interaction"]').gongshuiEmbed;
await embed.ready;
embed.select(7);
embed.onSelect(({ index, label }) => console.log(index, label));
embed.configure({
  animations: true,
  clickBehavior: 'rebound', // none | hold | rebound
  reboundDelay: 420,
  groupBehavior: 'exclusive' // independent | exclusive
});
embed.reset();
embed.destroy();
```

The component keeps its own iframe boundary and does not take over host-page routing. The original 0–23 sample indices and public selection API are preserved.

## License

MIT. See `LICENSE`.
