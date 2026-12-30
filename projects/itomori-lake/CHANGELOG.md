# Changelog

## 1.0.0 — 2026-12-30

### Added
- Itomori Lake, the crater lake from Makoto Shinkai's `Your Name`, rebuilt procedurally from terrain
  and sky: three rendered plates (dusk, noon, orthographic survey) and a single-page viewer.
- `src/gen_terrain.py`: 960 × 960 height field (6.4 km across, +x east / +y north / +z up, water z = 0).
  Variable-radius crater (mean ≈ 636 m), 235 m inner wall with the `0.55 · smootherstep(u) + 0.45 · u`
  profile, rim averaging 213 m (max 269 m), breach at azimuth 170° with the river draining south,
  wooded island at azimuth 305°, rice paddies and town outside the breach. Lake area ≈ 1.19 km²,
  deepest point −92.3 m, highest land 420.8 m. Bakes land-use albedo and roughness maps.
- `src/gen_sky.py`: 4096 × 2048 equirectangular sky plates painted in numpy — vertical gradient, SDF
  cumulus (squashed blobs), sun halo, cirrus streaks and the comet; dusk (sun azimuth 215°, elevation
  5°) and day (azimuth 218°, elevation 52°) share the same cloud layout.
- `src/build_scene.py` for Blender 4.2.23: terrain mesh with baked textures, 300 × 300 water sheet with
  depth absorption, river ribbon, four tree sources scattered with a geometry-nodes `TreeScatter`
  modifier, town houses, school, warehouse, torii, shrine, shadow-invisible glowing sky dome, far
  mountain ring, 27 mm hero camera and orthographic top camera. Aerial perspective per material
  (Camera Data → View Distance → haze colour), AgX Medium High Contrast, FOG_GLOW glare.
- Three plates rendered with Cycles on CPU: `dusk.webp` and `day.webp` (1280 × 720, 72 samples,
  adaptive 0.04), `map.webp` (1280 × 1280, 56 samples, adaptive 0.05); webp quality 93 for dusk and noon, 91 for the survey.
- Viewer `index.html`: full-bleed three-plate stage with continuous cross-fade while dragging,
  rubber-band ends, snap on release, tap to advance, bottom tabs, keyboard ← → / 1 2 3, slow drift
  per plate (disabled under `prefers-reduced-motion`), contained survey plate on a dark ground,
  one-line hint that fades after the first gesture, `window.Itomori` test hook.
- Embed loader `embed.js` (shared runtime, kind `itomori-lake`) and the host pause protocol via
  `../_embed/pause-shim.js`.

### Validation
- `node projects/itomori-lake/tests/smoke.mjs`: scripts parse, pause shim is the first head element,
  three local webp plates exist and stay under budget, no network references, interaction hooks
  present, embed loader declares its kind and entry.
- `node scripts/quality-gate.mjs`: entry page well under the 400 KB budget, no CDN, required files
  present.
- Renders and the viewer checked in headless Chromium at card and opened sizes.
