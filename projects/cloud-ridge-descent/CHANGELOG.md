# Changelog

## 1.0.0 — 2026-12-27

### Added
- Endless downhill run on a procedural alpine ridge: a continuous snow field with wind-carved
  relief, snow-laden firs, boulders, a cliff-broken spine and a cloud sea far below.
- Gesture-only control: slide up and down to pitch the skier, slide sideways to carve. No
  buttons anywhere in the work.
- Flight and landing: every cliff launches the skier for 50–70 m of air; the landing angle
  decides between a clean landing (combo keeps climbing) and a crash (combo resets).
- Golden-hour lighting: Rayleigh/Mie atmospheric scattering baked into an equirectangular
  LUT, a 20° sun, GGX snow specular, shadow-mapped sun shadows that follow the skier, and
  aerial perspective on the distant ranges.
- HDR post pipeline: ACES tone mapping, bloom, god rays, radial speed blur, chromatic split,
  vignette and film grain.
- Snow spray, drifting snowflakes and the two ski tracks carved into the surface behind you.
- HUD in the top right: speed, height above ground, score and combo.
- Adaptive render resolution so the frame rate holds on a phone.
- Single-file build (`dist/cloud-ridge.html`) that runs offline from a phone's file manager.
- Embed loader for the shared gallery runtime.

### Validation
- `node tests/smoke.mjs` parses every module, checks the entry contract (pause shim, no CDN,
  no buttons) and runs the terrain field plus 15 seconds of physics in a stubbed context.
- GPU read-back test (`tests/height.html`) compares the GLSL and JavaScript height fields at
  66 sample points; the tolerance scales with the terrain amplitude (worst observed
  deviation 1.3e-2 m at -326 m, i.e. float32 precision).
- Headless capture harness drives the work frame by frame so screenshots are deterministic.
