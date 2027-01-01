# Repository guide

> Repository: `GSvegetable/gongshui-open-source`  
> Updated: 2027-01-01 (Mahogany Cabinet, Pixel Fridge Magnets and Fries 360 added)

## Scope and ownership

This repository is the source of truth for the independently developed works displayed by Gongshui.com. The website repository, `gongshui-pages`, owns the platform shell: UI chrome, routing, authentication, account state, bookmarks and folders, search, settings, catalog metadata, and host-side adapters.

| # | Project | Source of truth | Standalone URL after deployment | Version |
|---|---|---|---|---|
| 1 | Pixel Daylight Switch | `projects/pixel-daylight-switch/` | `/pixel-daylight-switch/` (`preview.html`) | npm package 3.1.1 |
| 2 | Pixel Orbit | `projects/pixel-orbit/` | `/showcase.html` (also assembled at the site root) | 1.2.4 |
| 3 | Contributors Globe | `projects/contributors-globe/` | `/contributors-globe/` | 1.3.0 |
| 4 | The Bookmark Hall | `projects/bookmark-hall/` | `/bookmark-hall/` | 1.2.0 |
| 5 | Red | `projects/red/` | `/red/` | pure-black visual study |
| 6 | Liquid Mercury Toggle | `projects/liquid-toggle/` | `/liquid-toggle/` | Math Evolution 2.0.4 (default); archives 1.7.3, Math 3.1.0, Fourth 4.0.0 |
| 7 | Chrome Cube | `projects/chrome-cube/` | `/chrome-cube/` | V4 current; V3 and V5 under `versions/` |
| 8 | Marimba | `projects/marimba/` | `/marimba/` | original interactive version |
| 9 | Siri Glass | `projects/siri-glass/` | `/siri-glass/`; 2.5.0 at `/siri-glass/versions/2.5.0/` | 2.5.0 (Dynamic Island, default); archives 2.2.1 root, 2.3.0, 2.4.0 |
| 10 | Thorn Rose | `projects/thorn-switch/` | `/thorn-switch/`; 2.0 at `/thorn-switch/versions/2.0/` | 1.0 (root) + 2.0 |
| 11 | 3_sy Dual-Track Card Space | `projects/3-sy/` | `/3-sy/` | 0.19.0, build copy of [GSvegetable/3_sy](https://github.com/GSvegetable/3_sy) |
| 12 | Pixel Music Box | `projects/pixel-music-box/` | `/pixel-music-box/` | 1.0.0 |
| 13 | Pixel Water Tracker | `projects/pixel-water-tracker/` | `/pixel-water-tracker/` | 2.0.0 |
| 14 | Flower Numbers | `projects/flower-numbers/` | `/flower-numbers/`; 2.0 at `/flower-numbers/versions/2.0/` | 2.0.0 |
| 15 | Roman Columns | `projects/roman-columns/` | `/roman-columns/`; 2.0–4.0 under `versions/` | 4.0.0 |
| 16 | Jungle Rally | `projects/jungle-rally/` | `/jungle-rally/`; race build at `/jungle-rally/versions/2.0/`; AAA build at `/jungle-rally/versions/3.0/` | 3.0.0 |
| 17 | Pixel Radio | `projects/pixel-radio/` | `/pixel-radio/` | 1.0.0 |
| 18 | A Year in the Valley | `projects/valley-year/` | `/valley-year/` | 1.0.0 |
| 19 | Magnetic Switch | `projects/magnetic-switch/` | `/magnetic-switch/`; 3.0 at `/magnetic-switch/versions/3.0/` | 3.0.0 (jelly) + 2.0 metal (site default) |
| 20 | Whale Tail | `projects/whale-tail/` | `/whale-tail/` | 1.0.0 |
| 21 | Water Drop | `projects/water-drop/` | `/water-drop/` | 1.0.0 |
| 22 | Stone Steps & White Flowers | `projects/stone-steps/` | `/stone-steps/`; 2.0 at `/stone-steps/versions/2.0/` | 1.0.0 / 2.0.0 |
| 23 | Flower in a Bottle | `projects/flower-bottle/` | `/flower-bottle/`; 3.0 at `/flower-bottle/versions/3.0/` | 4.0.0 (bloom) + 3.0 original (site default) |
| 24 | Tavern 1888 | `projects/dream-crossroad/` | `/dream-crossroad/` | 1.0.0 (Godot 4.8 Web export, source repo GSvegetable/dream-crossroad) |
| 25 | Cloud Ridge Descent | `projects/cloud-ridge-descent/` | `/cloud-ridge-descent/` | 1.0.0 |
| 26 | Blade Flash | `projects/blade-flash/` | `/blade-flash/`; 2.0 at `/blade-flash/versions/2.0/`, 3.0 at `/blade-flash/versions/3.0/` | 1.0.0 - 2.0 (easter egg, default) / 3.0 |
| 27 | Chernobyl Corridor | `projects/chernobyl-corridor/` | `/chernobyl-corridor/`; 2.0 at `/chernobyl-corridor/versions/2.0/`, 3.0 at `/chernobyl-corridor/versions/3.0/` | 1.0.0 - 3.0 (photo level 2, default) |
| 28 | Cold Kindling | `projects/coldfire/` | `/coldfire/` | 2.0.0 |
| 29 | Gaze · Eye of Characters | `projects/gaze-eye/` | `/gaze-eye/` | 1.0.0 |
| 30 | Itomori Lake | `projects/itomori-lake/` | `/itomori-lake/` | 4.1.0 |
| 31 | Mahogany Cabinet | `projects/mahogany-cabinet/` | `/mahogany-cabinet/`; 2.0 at `/mahogany-cabinet/versions/2.0/` | 2.0.0 (hinged drawers) + 1.0 (track drawers) |
| 32 | Pixel Fridge Magnets | `projects/pixel-fridge-magnet/` | `/pixel-fridge-magnet/`; 2.0 at `/pixel-fridge-magnet/versions/2.0/` | 2.0.0 (28 stickers + fall-in) + 1.0 (6 stickers) |
| 33 | Fries 360 | `projects/fries/` | `/fries/`; 2.0 at `/fries/versions/2.0/` | 2.0.0 (table scene + post) + 1.0 (turntable) |

The shared iframe embed runtime lives in `projects/_embed/` and is published at `/_embed/` (`runtime.js`, `pause-shim.js`, `work-commands.js` and the vendored `vendor/three.min.js`, Three.js r128, plus `vendor/three-r149.min.js`, Three.js r149). It is not a work of its own.

`work-commands.js` lets the host move a work's own buttons into the site's detail panel: the work says `gongshui:work:hello`, the host answers `gongshui:work:host`, the work hides its in-artwork controls, and the host then drives them with `gongshui:work:command` messages. Works that keep their buttons inside the artwork simply never say hello.

Each project owns its implementation, assets, tests, version, changelog and dependency notices. There is no monorepo-wide product version, but licensing is uniform: the repository root, the shared embed runtime and every work are released under the MIT License (root `LICENSE` plus an identical `LICENSE` in each project directory). Third-party assets, data and libraries are not covered by it — see each project's `ASSET-LICENSING.md` / `THIRD_PARTY_NOTICES.md`.

## Embed standard

Standalone projects expose their own entry page and an `embed.js` integration loader. The loader creates an isolated iframe, provides a small host API, validates message source and origin, and restores the host slot when destroyed. Pixel Daylight Switch and Pixel Orbit retain their existing integration contracts. See [Embed API guide](EMBEDDING.md).

## Host / artwork boundary

The website must not contain a second authoritative copy of a project's renderer. It may contain a small host adapter, but that adapter may only:
- mount or iframe the deployed project;
- pass public data through a documented, origin-checked message/API contract;
- handle authentication, persistence, routing, and opening website detail views;
- handle graceful loading and error states.

A work must not read website globals, private localStorage keys, or host page selectors.

### Bookmark Hall bridge

The standalone corridor accepts `{ type: "gongshui:bookmark-hall:data", items: [...] }` from its parent window. Each item contains `id`, `title`, optional `en`, `desc`, `github`, `src`, `ratio`, and `folder`. The renderer emits `{ type: "gongshui:bookmark-hall:open", id }` when a frame is selected. The parent validates `event.origin` and `event.source`, maps bookmark/folder state to these public records, and performs site navigation itself.

### Contributors Globe

The standalone globe owns contributor data, geographic assets, language strings, and the open/close lifecycle. Its embed API exposes `selectWork()` and `onOpenWork()`.

### Liquid Mercury Toggle

The toggle is a framework-free Web Component. Its primary renderer uses WebGL2 metaballs and reflective shading, with a Canvas 2D fallback. The embed loader runs it in an isolated iframe and exposes `setChecked()`, `setGlow()`, `setDisabled()`, `toggle()`, and `onChange()`. Incoming iframe messages are accepted only from the parent window; the host loader validates both source and origin.

## Deployment

The root workflow `.github/workflows/deploy-project-sites.yml` assembles the published Pages site on every push to `main` that touches a project:
- builds `projects/3-sy/` (`npm ci && npm run build`) and publishes `dist/` at `/3-sy/`;
- mounts `projects/pixel-orbit/` at the site root (preserves existing URLs);
- publishes `projects/_embed/` at `/_embed/`;
- publishes every other project at `/<slug>/`: `/pixel-daylight-switch/`, `/contributors-globe/`, `/bookmark-hall/`, `/liquid-toggle/`, `/red/`, `/chrome-cube/`, `/marimba/`, `/siri-glass/`, `/thorn-switch/`, `/pixel-music-box/`, `/pixel-water-tracker/`, `/flower-numbers/`, `/roman-columns/`, `/jungle-rally/`, `/pixel-radio/`, `/valley-year/`, `/mahogany-cabinet/`, `/pixel-fridge-magnet/`, `/fries/`;
- validates the embed entry points and verifies the assembled `_site/` before deploying to GitHub Pages.

The remaining workflows in `.github/workflows/` are the quality gates and release jobs for individual projects: `independent-projects-quality.yml`, `liquid-toggle-quality.yml`, `pixel-daylight-quality.yml`, `pixel-daylight-mobile-build.yml`, `pixel-daylight-npm-publish.yml` and `pixel-orbit-quality.yml`.

`works-quality-gate.yml` runs `scripts/quality-gate.mjs` on every push and pull request and enforces the shared contract for all works: entry page, `embed.js`, README, changelog and licence present; no third-party CDN in any HTML; the pause shim loaded first in `<head>` with nothing else blocking the parser there; and the entry page inside its size budget. Run it locally with `node scripts/quality-gate.mjs`. GitHub only reads workflows from the repository-root `.github/workflows/`; there are no per-project workflow copies.

Do not point website iframes at `/projects/...`; that prefix is source-only and is not part of the deployed URL.

## Quality gates

Before a project is considered migrated:
1. Its standalone entry point must run without the portfolio host.
2. All runtime assets must be present in the deployed artifact.
3. Host communication must use a documented, origin-checked interface.
4. There must be no hidden dependency on website globals, private storage keys, or host DOM.
5. The website iframe integration must be tested.
6. The website's duplicate implementation must be removed or reduced to a host adapter.
7. Project version, changelog, dependency notices and root deployment workflow must be updated together.
