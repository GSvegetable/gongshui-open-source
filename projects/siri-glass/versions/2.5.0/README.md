# Siri Glass 2.5.0 — Multi-state integration

This is a new isolated version on the `siri-glass-glsl-lab` branch. Versions 2.2.0, 2.3.0, and 2.4.0 remain untouched.

## States

- `closed`: original Dynamic Island capsule.
- `bubble`: expanded glass bubble with the existing spindle wave.
- `processing`: black horizontal capsule with a three-dot processing indicator.
- `input`: black capsule with search icon, editable text field, and microphone mark.

## Interaction

1. Tap the island to open the bubble.
2. Tap the bubble to move into the black processing capsule.
3. Tap the processing capsule to reveal the text input.
4. Type and press Enter to return to the bubble with the entered text displayed.
5. Escape closes the active state.

The input state is a real editable field. Speech-to-text uses the browser SpeechRecognition API when available; otherwise text can be entered manually. The audio level is collected locally through the existing getUserMedia/AnalyserNode path and is now connected to the spindle-wave shader amplitude via `uVoice`.

## Parameter port

The implementation adapts selected concepts from the upstream GLSL playground rather than embedding its demo pages: spectral wave envelope, audio amplitude modulation, smooth transition timing, and materialized search-input reveal. The upstream demo is a visual reference, not an Apple-authoritative parameter source. Its own readme describes these demos as WebGL/GLSL recreations.

## Test note

This branch is a development candidate. It has not yet been device-tested or merged into main, and the portfolio listing has not been changed.
