# Changelog

## 1.0.0 — 2026-12-25

### Added
- One drop of water in front of a black wireframe grid: a signed distance field for the drop, ray
  marched for the surface normal, Snell's law for the refracted ray, and the backdrop sampled along it.
- Chromatic dispersion: the R, G and B channels refract at three slightly different indices of
  refraction, which draws the colour fringe along the edge of the drop.
- A real caustic: photons are traced from an area light through the drop twice and accumulated into a
  floor-space caustic map that the backdrop is lit by.
- A Fresnel rim, a breathing surface, a low-frequency noise perturbation that keeps the surface alive,
  and a ripple that runs over the drop when it is clicked.
- Three quality tiers (640 / 832 / 1280 px, 44 / 60 / 88 march steps) chosen from the GPU string, with
  software renderers dropping straight to the low tier.
- `?quality=` and `?debug-caustic` switches for inspection.
- Interaction: move to lean the drop, click or tap for a ripple, arrow keys to lean.
- Embed loader, host command protocol (`pulse` / `left` / `right` / `up` / `down`) and pause protocol.

### Validation
- `node tests/smoke.mjs` parses every script, checks the entry contract and the GLSL pipeline.
