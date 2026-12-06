# Siri Glass Reverse Engineering Lab

This directory is an isolated research workspace. It does not replace Siri Glass 2.2.0, 2.3.0, or 2.4.0.

## Vendored reference

The following demos were copied from the public repository [aaaa-zhen/glsl-playground](https://github.com/aaaa-zhen/glsl-playground):

- `glsl-playground/index.html`
- `glsl-playground/siri-wave.html`
- `glsl-playground/metaball-search.html`
- `glsl-playground/liquid-glass.html`
- `glsl-playground/README.md`

Upstream source revisions:
- `siri-wave.html`: `4e29ec334a73725ace6625adb09b531c800225d8`
- `metaball-search.html`: `b6a9e927dc874db16d78f86f475ce42a864e4581`
- `liquid-glass.html`: `9724f2bd787849c7fc554042616915e223e227ad`

The upstream README displays an MIT license badge, but the repository did not expose a LICENSE file when copied. Confirm the applicable license and preserve any required notice before redistributing or merging these files into a public release.

## Important behavior notes

- The Siri Wave demo animates from shader time functions. It does not currently analyze microphone input.
- The fluid-dots/orb mode is a shader animation, not a speech-driven indicator.
- Metaball → Search demonstrates a draggable liquid transition into a search capsule. It is not speech recognition and does not implement a live transcript.
- The Liquid Glass demo is a separate material/refraction experiment.

## Planned integration work

1. Add real microphone amplitude analysis through Web Audio API, with explicit permission and a graceful no-microphone fallback.
2. Connect waveform amplitude and frequency bands to shader uniforms rather than synthetic time-only values.
3. Add a transcript state machine and a compact horizontal transcript bar.
4. Add distinct idle / listening / processing / speaking states, including the fluid-dot indicator.
5. Integrate these features into a new Siri Glass version only after they can be tested independently.

No existing released version has been modified by this import.
