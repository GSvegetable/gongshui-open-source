# Changelog

## 3.0.0 — 2026-12-31

### Changed
- **The real lake.** Version 2 drew a fictional crater lake in Gifu. Version 3 rebuilds the place the
  fictional one was modelled on — **Lake Suwa (諏訪湖), Nagano Prefecture** — entirely from measured
  data. Nothing in the plates is drawn by hand any more.
- **Real height field.** AWS Mapzen *Terrarium* terrain tiles, z14, 504 tiles stitched into a
  5376 × 6144 float32 grid at 7.72 m/px over lon 137.944–138.472 / lat 35.960–36.333. A second z12
  download (375 tiles, 197 × 118 km) supplies the real skyline out to 90 km.
- **Real ground.** Bing aerial imagery at z13/z15/z16 composited into an 8192 × 8192 texture over the
  22.5 × 20 km region of interest (2.7 m/px), higher zoom taking priority inside its footprint.
- **Real shoreline.** The lake is the connected component of the height field below 757 m containing the
  lake centre. It measures **12.19 km²** against the published 12.2 km², centroid **36.0490 °N,
  138.0850 °E** against the published 36.04917 °N, 138.08528 °E. The water surface is a mesh
  triangulated from the resulting 179-point polygon, not a masked plane.
- **Real buildings.** Roof footprints detected in the aerial photograph by hue separation (vegetation /
  water / built structure), rectangular connected-component labelling and splitting of elongated blobs:
  **43,188 footprints** with their true median roof colour, drawn as one instanced mesh.
- **Real skyline.** Maximum elevation angle per azimuth in four distance bands (7–16 / 16–32 / 32–56 /
  56–90 km) turned into four ridge lines with aerial perspective.
- **New renderer.** three.js r160 on WebGL2 replaces Blender Cycles, so the plates are produced
  headlessly in Chromium (SwiftShader, no GPU) with custom sky, water, skyline and building shaders,
  UnrealBloom, ACES tone mapping and a vignette / cool-shadow grade pass.
- **New plates.** Dusk and day at 1600 × 900, survey at 1024 × 1024 (was 1280 × 720 and 1024 × 1024).
  The survey is now a straight-down view of the real lake with north up, not an orthographic render of a
  crater.
- Copy, captions, alt text and the on-page data block now describe the real place and the real
  measurements instead of the fictional crater.

### Added
- `src/v3/` — the whole v3 pipeline: terrain download, imagery mosaics, scene bundle, building
  detection, shoreline extraction, skyline profiles, the three.js scene and the headless renderer.

### Notes
- The aerial imagery is © Microsoft and is used here for a non-commercial reconstruction. Replace it
  before any commercial use.