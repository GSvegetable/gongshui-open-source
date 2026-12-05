# Repository guide

> Repository: `GSvegetable/gongshui-open-source`  
> Updated: 2026-11-30

## Scope and ownership

This repository is the source of truth for the independently developed works displayed by Gongshui.com. The website repository, `gongshui-pages`, owns the platform shell: UI chrome, routing, authentication, account state, bookmarks and folders, search, settings, catalog metadata, and host-side adapters.

| # | Project | Source of truth | Standalone URL after deployment | Version |
|---|---|---|---|---|
| 1 | Pixel Daylight Switch | `projects/pixel-daylight-switch/` | `/pixel-daylight-switch/preview.html` | npm package 3.1.1 |
| 2 | Pixel Orbit | `projects/pixel-orbit/` | `/showcase.html` | 1.2.3 |
| 3 | Contributors Globe | `projects/contributors-globe/` | `/contributors-globe/` | 1.1.0 |
| 4 | The Bookmark Hall | `projects/bookmark-hall/` | `/bookmark-hall/` | 1.1.0 |
| 5 | Navigation Interaction System | `projects/navigation-interaction/` | `/navigation-interaction/` | 1.1.0 |
| 6 | Liquid Mercury Toggle | `projects/liquid-toggle/` | `/liquid-toggle/` | 1.0.0 |\n| 7 | Widget Studio | `projects/widget-studio/` | Android APK（GitHub Actions Artifact） | 0.1.0 |

The 3_sy Dual-Rail Card Space is also published from `projects/3-sy/`; its unique editable source remains [GSvegetable/3_sy](https://github.com/GSvegetable/3_sy). It is shown as a special spanning artwork card on the website rather than a normal searchable/detail catalog entry.

Each project owns its implementation, assets, tests, version, changelog and dependency notices. There is no monorepo-wide product version or blanket license. Existing projects retain their own licensing terms. The Liquid Mercury Toggle retains the author's copyright and has no separate reuse license; do not infer a broad reuse license.

## Android projects\n\n### Widget Studio\n\n`projects/widget-studio/` is a native Android application, not a web project. Its Android Studio project lives in `android/`. It provides an intentionally blank white launcher Activity and a minimal native home-screen widget to verify App Widget registration. The `Widget Studio Android` workflow builds a debug APK and uploads it as a workflow artifact. It is not copied into the GitHub Pages website.\n\n## Embed standard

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

### Navigation Interaction System

This project is an independent 24-button interaction specimen with a public `select()` / `onSelect()` API. Actual routing and application navigation remain in `gongshui-pages`.

### Liquid Mercury Toggle

The toggle is a framework-free Web Component. Its primary renderer uses WebGL2 metaballs and reflective shading, with a Canvas 2D fallback. The embed loader runs it in an isolated iframe and exposes `setChecked()`, `setGlow()`, `setDisabled()`, `toggle()`, and `onChange()`. Incoming iframe messages are accepted only from the parent window; the host loader validates both source and origin.

## Deployment

The root workflow `.github/workflows/deploy-project-sites.yml` assembles the published Pages site:
- `projects/pixel-orbit/` → site root (preserves existing URLs);
- `projects/pixel-daylight-switch/` → `/pixel-daylight-switch/`;
- the extracted projects → `/contributors-globe/`, `/bookmark-hall/`, `/navigation-interaction/`, and `/liquid-toggle/`;
- `projects/3-sy/dist/` → `/3-sy/`.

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
