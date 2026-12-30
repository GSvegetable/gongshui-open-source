# Changelog

## 2.0.0 — 2026-12-30

### Changed
- **Photoreal rebuild of the whole scene.** The plates are no longer a hand-painted numpy sky and a
  procedural ground texture: they are built from real data and a real geomorphology model.
- **Terrain is now eroded, not drawn.** `src/v2/gen_terrain2.py` keeps the analytic crater but runs the
  height field through 16 steps of landscape evolution — implicit stream-power incision (m = 0.5,
  spatially varying erodibility), hillslope diffusion and thermal collapse, with priority-flood
  depression filling in between — so the crater wall is dissected by gullies. The inner wall was
  widened from 250 m to 360 m and given a cliff band that fades in and out around the rim, so the wall
  reads as a forested slope with rock ledges instead of a quarry face.
  Lake area ≈ 1.54 km², deepest point −92.4 m, highest land 422.6 m, slope p50 13.3° / p90 34.4°.
- **Ground layers.** `src/v2/gen_masks.py` bakes 4096² masks (forest, meadow, rock, town, paddies,
  river bed, roads, shore, streams, field colour, verge); `src/v2/bl_terrain.py` blends twelve Poly
  Haven PBR sets through them. The crater rock is projected triplanar and broken up with strata, water
  streaks, lichen and shrub patches on the ledges. Ground cover is shaded as a rough volume (high
  macro roughness, near-zero specular) — a sheet-like specular had turned the valley into a pale
  mirror at grazing angles.
- **Real sky.** `src/v2/sky_prep.py` prepares two photographed 4K Poly Haven HDRIs (dusk
  `qwantani_sunset_puresky`, day `kloofendal_48d_partly_cloudy_puresky`); the sun peak is clamped out
  of the file and re-added as a Sun lamp aligned with the sun actually in the photograph, so the
  shadows and the sky agree. HDR files are read as linear data, not sRGB.
- **Real forest.** `src/v2/bl_trees.py` instances the scanned Poly Haven `fir_sapling` trees (three
  variants, 433k triangles) over the near field and procedural conifers / broadleaf trees elsewhere:
  ~44,000 scanned and ~229,000 procedural instances. Trees thin out and shrink on the cliff band.
- **Real settlement.** `src/v2/town_layout.py` lays out 11 roads, 193 lots, 67 paddies, 59 utility
  poles, 20 street lamps, 159 garden trees, a school, a shrine, a torii in the lake and three bridges.
  `src/v2/bl_town.py` builds them with gable / hip / irimoya roofs, lit windows, solar panels and cars.
- **Real atmosphere.** The compositor now integrates exponential height fog analytically along the view
  ray from the Z and Position passes, with a forward-scattering phase function towards the sun; the
  day plate gets a noise-driven cloud-shadow sheet. Glare is FOG_GLOW on top.
- **Composition.** The camera moved from “across the lake” to the town side, 85 m above the shelf,
  looking across the water at azimuth 233° with a 32 mm lens; the sun sits just above the opposite
  rim in dusk, so the town reads in silhouette with window and lamp light. The survey plate is
  orthographic over 4.2 km with a uniformly scattered forest.

### Added
- `src/v2/` — the whole v2 pipeline (terrain, town layout, masks, texture downscale, sky
  preparation, comet, Blender scene modules) and `fetch_assets.py`, which downloads the CC0 Poly Haven
  assets the build needs.
- `src/v1/` — the first-generation scripts, kept for reference.

### Validation
- `node projects/itomori-lake/tests/smoke.mjs`: scripts parse, pause shim is the first head element,
  three local webp plates exist and stay under budget, no network references, interaction hooks
  present, embed loader declares its kind and entry.
- `node scripts/quality-gate.mjs`: entry page well under the 400 KB budget, no CDN, required files
  present.
- Renders and the viewer checked in headless Chromium at card and opened sizes.

## 1.0.0 — 2026-12-30
