# Changelog

## 1.0.0 — 2026-12-30

### Added
- One eye made of red and white characters on a pure black field, as a single inline WebGL1 page.
- Runtime glyph atlas: 69 characters from dark to bright painted 16 × 5 onto a 2D canvas with a bold
  monospace face, uploaded as a NEAREST RGB texture; cell size derived from the scene scale S.
- One fragment shader draws the whole close-up: upper and lower lid curves, the blink blend toward
  the meet line, a spherical eyeball with gaze-rotated normal, radial red/white iris spokes, a black
  limbal ring, fbm sclera, two catchlights, lid shadow, lid crease, skin grain and wrinkles, eleven
  rotated eyebrow blobs, flow-noise hair strokes, sparse sparkles, upper and lower lashes, the closing
  seam, and glitch rows that slip sideways in blocks of three character rows.
- Gaze driven by an under-damped spring (stiffness 80, damping 17) with a two-frequency tremor;
  pointer notices after it moves more than 0.5 units and the eye glances at it with a 0.4 chance
  (or at once when alerted), otherwise it drifts.
- Blink cycle (0.28 s close, hold to 0.38 s, 0.44 s open), pupil breathing and focus shrink, and a
  glitch every 2.5–6.5 s lasting 0.12–0.32 s.
- Bottom hint line that fades out on the first pointer press; no button, no text otherwise.
- Embed loader and the host pause protocol via ../_embed/pause-shim.js.

### Validation
- node projects/gaze-eye/tests/smoke.mjs parses every script, checks the pause shim placement, the
  glyph table length and the shader constants.
- node scripts/quality-gate.mjs and python3 scripts/check_prompts.py pass with no warnings.
