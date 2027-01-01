## 4.1.0 — 2027-01-01

### Changed
- **The town stopped being boxes.** Buildings are now real volumes: a two-pitch roof with a ridge
  along the long side, a gable end, and a thin eave board that overhangs the wall by 4%. Footprints
  are sorted into three buckets — pitched roof along x, pitched roof along z, and flat roof for
  warehouses and anything too large or too small to read as a house — and each bucket is one
  instanced draw.
- **The ambient light bug is fixed.** The building shader's ambient intensity was never wired to
  the day/night presets, so every wall in shadow rendered near-black and the town read as a field
  of black blocks. It now follows the preset, which is the single biggest change in how the scene
  looks.
- **Wall colours vary per house.** Japanese houses are not all the same white: the albedo now
  varies per instance between white, cream and grey, tinted by the roof colour of the same building.
- **Aerial perspective.** Fog density is up in both modes, so the far shore and the ridges behind
  the lake fall into the haze instead of staying crisp — the depth cue that makes a photograph look
  like a photograph.
- **The water knows where the bank is.** A distance-to-shore field is baked from the real 179-point
  shoreline: shallows go green and light near the bank, the reflection near the shore turns from
  sky into bank, and a thin wet line marks the water's edge. The lake no longer reads as a blue
  sheet cut out with scissors.
- **Houses sit on the ground.** A contact-shadow / ambient-occlusion map is baked from the 43,188
  footprints and multiplied into the terrain, so the boxes no longer float on top of the
  photograph.

### Added
- **A fifth ground layer at 0.29 m/px.** Bing **z19** tiles were downloaded for a 450 m window
  around the viewpoint and mosaicked into a 1536 px texture. The ground you are standing on is now
  sampled at a quarter of a metre per pixel instead of a half metre — the closest the public
  imagery goes.
- \`src/v4/data/\` gains \`build_ultra.py\` (the z19 near layer), \`lake_dist.py\` (the shore field)
  and \`ao_near.py\` (the contact shadow).

### Notes
- Same measurements as 4.0.0: 12.19 km² of water, 43,188 detected footprints, a 179-point shoreline
  and the real skyline of the Japanese Alps 90 km out. Nothing in the scene is hand-drawn.
# Changelog

## 4.0.0 — 2027-01-01

### Changed
- **The plates are gone; the scene is the work.** Version 3 shipped three rendered plates (dusk, day,
  survey) and a cross-fade. Version 4 replaces them with a real-time WebGL2 scene: the picture is
  drawn from the same measured data every frame, and the survey plate is removed entirely.
- **No text on the picture.** The title, subtitle, data block, plate tabs, captions and hint are all
  gone. Nothing but the scene is on the canvas; the only chrome is a two-pixel loading line.
- **The dusk / daylight switch moved to the host.** It is driven over `postMessage` from the work's
  detail panel on 宫水.com and no longer lives on the artwork. The transition is continuous: over
  1.4 s the sun's azimuth and altitude, the three sky colour bands, haze, fog, exposure, bloom, the
  water's deep and shallow colour and every window light cross-fade — nothing is rebuilt, so the
  picture never flickers. The scene reports its mode back to the host so the buttons stay in sync.
- **The camera is yours.** Drag to look around (yaw and pitch), W A S D or the arrow keys to walk
  inside a 170 m radius around the start, Q / E to rise and drop, Shift to move faster, wheel or pinch
  to zoom between 20° and 70°. The eye height follows the terrain under it, and the position is
  clamped so you can never leave the scene.

### Added
- **A three-layer ground stack.** One texture cannot be sharp at 40 m and at 7 km at once, so the
  ground is now three textures blended by world position inside the terrain shader: far (2048 px over
  the whole 22.5 × 20 km ROI, 11 m/px), mid (3072 px over the 12.4 × 8.7 km z17 window that holds the
  whole basin, 4 m/px) and near (2048 px over 1.2 km around the viewpoint, rebuilt from freshly
  downloaded **z18 tiles at their native 0.48 m/px**). The nearest ground is no longer a blur.
- **Buildings wear the photograph.** The instanced roofs now sample the same ground stack, so each
  box carries the actual pixels of that roof instead of a flat averaged colour, and the walls are
  derived from it.
- `window.Itomori` (`setMode`, `toggle`, `reset`, `state`) and the `itomori:mode` /
  `itomori:command` message protocol for the host page.
- `src/v4/` — the ground-stack builder (z18 download + the three textures) and the live scene.

### Removed
- `assets/day.webp` and `assets/map.webp` — the plates they belonged to no longer exist.
  `assets/dusk.webp` stays as the still frame shown when WebGL2 is unavailable.

### Notes
- The aerial imagery is © Microsoft and is used here for a non-commercial reconstruction. Replace it
  before any commercial use.
