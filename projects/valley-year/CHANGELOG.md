# Changelog

## 1.0.0 — 2026-12-24

### Added
- A year in the valley: continuous day and night, four seasons with cross-faded terrain, and five
  weathers (clear, rain, snow, fog, storm with lightning).
- Dynamic lighting: ambient colour multiplied over the terrain plus every window, lamp, sky lantern
  and firefly, so the valley is lit by its own lights at night.
- Water with a rippling reflection of everything above the shoreline, moon and sun glitter.
- Life: a deer herd, a bird flock, butterflies, fireflies, a fishing boat, jumping fish and chimney smoke.
- Interaction: pan by drag or wheel, plant trees on the bank, launch lanterns from the sky, ripple the water.
- Synthesised ambience (wind, rain, water, crickets, thunder, lantern chime), off by default.
- Adaptive quality: the reflection and particle budget step down when frames run long.
- Embed loader, host command protocol (`season` / `weather` / `speed` / `sound` / `auto`) and pause protocol.

### Validation
- `node tests/smoke.mjs` parses every script, checks the entry contract and builds all four seasons of
  terrain in a stubbed DOM.
