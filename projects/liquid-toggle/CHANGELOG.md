## 4.0.0 — 2026-12-01

- Added a fourth, independent implementation from the newly supplied mercury-switch source; it uses its own `mercury-switch-v4` custom element and standalone preview under `versions/4.0.0/`.
- Preserved the supplied WebGL2 metaball renderer with Canvas 2D fallback, spring-driven main mercury body, detached droplets, trail/splash effects, keyboard and pointer interaction, form association, and optional device tilt.
- Fixed the initial drag target for checked instances and prevented keyboard activation from double-toggling through a synthesized click.
- Extended the iframe embed loader and portfolio version selector to expose the fourth version without changing the original or either mathematical engine.

## 2.0.4 — 2026-12-01

- Removed idle-time surface crawling so the mercury stays visually still when the switch has settled; motion ripples now wake only with actual movement.
- Neutralized the studio reflection balance and track shading for a cleaner silver/graphite metal response, reducing the blue cast without flattening the reflection contrast.
- Included main-body travel in adaptive substep selection to better bound fast transitions.
- Moved physics diagnostics out of each adaptive substep and calculate one accurate snapshot per fixed 120 Hz tick, reducing repeated particle scans.

## 3.1.0 — 2026-12-01

- Rebuilt the mathematical engine directly from the original 1.7.3 source, retaining its capsule, spring-controlled body, metaball renderer, trail, splash visuals and interaction model.
- Added area-based droplet mass, momentum transfer on detachment/reunion, mass-weighted droplet collision and coalescence, quadratic air drag, viscous resistance, gravity, capillary return forces, bulk-pressure response and wall restitution/friction.
- Removed the PBF particle-fluid engine from the active project and embed selector. Only the untouched original 1.7.3 and the original-based math 3.1.0 remain.

## 2.0.0 — 2026-12-01
- Added a Position Based Fluids particle solver with density constraints, pressure correction, XSPH viscosity and cohesion approximating surface tension.
- Replaced the spring-only motion model in the primary preview with a particle-driven fluid body; user drag and toggle impulses now move the particle mass through the capsule with inertia and boundary response.
- Added a GPU metaball conductor renderer that shades the continuous particle surface with studio-card reflections.
- Preserved the exact 1.7.3 JavaScript engine, standalone page and embed loader under `versions/1.7.3/`.
- Added live engine switching to the embed API so portfolio details can select the original spring engine or the new particle-fluid engine.

## 1.7.3

- Hide the mode selector and mode-note text inside embedded previews; standalone preview controls remain visible.
- Expose a same-origin bridge for host detail panels to activate gyro mode directly from a user gesture.

# Changelog

## 1.7.2 — 2026-11-30
- Corrected Pulse deformation: the impulse now scales the mercury droplet uniformly instead of narrowing it horizontally while stretching it vertically.
- Preserved the existing velocity-based horizontal fluid stretch and compression behavior independently of Pulse.


## 1.7.1 — 2026-11-30
- Corrected the initial mode guidance so it no longer describes the removed settle behavior.
- Made Pulse launch droplets radially in all directions, with substantially longer travel time, lower damping and viewport-spanning launch speed so the full screen is meaningfully used.
- Kept the switch dimensions unchanged and preserved local particle bounds for iframe embeds.


## 1.7.0 — 2026-11-30
- Replaced the redundant planar-settle mode with Pulse: each toggle injects a damped impulse into the mercury body, producing a surge, compression and rebound with a restrained fine spray that returns to the main body.
- Expanded the standalone preview's particle simulation and transparent render surface to the full viewport while preserving the switch's original size and position; iframe embeds remain contained within their own frame.
- Updated the component API, embed mode validation, preview controls, documentation and regression tests.


## 1.6.2 — 2026-11-30
- Reduced the remaining grazing-angle edge/rim contribution to one-third of its previous strength without removing the liquid surface transition.
- Expanded the front-facing silver area by tightening the surface-normal falloff, so the mercury fills more of the existing droplet silhouette instead of reading as a smaller core inside a thick outer band.
- Preserved the outer droplet silhouette, physical dimensions, collisions, motion and studio reflection layout.


## 1.6.1 — 2026-11-30
- Replaced circular reflection lobes with shaped rectangular studio-card reflections, including a broad softbox, tall strip light and overhead card.
- Added a restrained dark reflector to create more convincing chrome contrast without drawing a thick transparent-looking rim.
- Reduced the synthetic white hotspot so the liquid-metal surface is defined primarily by reflected studio geometry.
- Preserved all fluid geometry, motion, collisions, interaction and physical modes.


## 1.6.0 — 2026-11-30
- Reworked the mercury material as an opaque reflective conductor rather than a glass-like liquid shell.
- Removed the artificial bright Fresnel rim and center-to-edge shading that made the surface read as a thick transparent ring.
- Rebuilt the studio reflection environment with broad softboxes, a long strip light and restrained graphite fill for more convincing curved-metal reflections.
- Added layered broad/tight specular highlights while preserving the metaball geometry, fluid motion, collision behavior and all three physical modes.


## 1.5.3 — 2026-11-30
- Changed settle mode to planar motion: droplets keep their impact direction and strength-dependent travel distance, then stop and remain outside without downward gravity.
- Restricted gyro input to detached droplets outside the capsule; the capsule's main mercury body and switch state no longer follow device tilt.
- Updated standalone mode guidance, embed default version and regression coverage.


## 1.5.2 — 2026-11-30
- Fixed an extra closing brace in the standalone page message listener that caused a syntax error in the entire inline controller script. Mode-button click handlers and the iframe ready handshake now execute normally.


## 1.5.1 — 2026-11-30
- Fixed device-orientation listener binding and cleanup so permission-approved gyro mode can receive sensor events.
- Made the physical mode attribute observable and exposed the current mode consistently through the component API.
- Corrected the settled-state predicate so detached droplets can remain visible without keeping the animation loop running forever.
- Increased settle-mode gravity and reduced artificial damping so detached droplets visibly fall, collide, merge and come to rest.
- Removed mobile browser tap-highlight flashes from the three mode controls and made embed readiness messages independent of referrer availability.
- Defaulted the portfolio iframe to eager loading to avoid visible live embeds timing out before their readiness handshake.


## 1.5.0 — 2026-11-30
- Added three selectable behaviors: the existing timed return mode, a persistent detached-droplet mode with gravity, damping and surface-tension-style merging, and device-orientation mode.
- Added permission-aware DeviceOrientation support with screen-orientation compensation; tilt drives the switch along its track and redirects detached droplets with the gravity vector.
- Added detached-volume bookkeeping so the main mercury body visibly loses volume as droplets separate and regains it as they return; merged droplets preserve their combined 2D area.
- Added standalone mode controls and an embed API for selecting return, settle or gyro behavior.


## 1.4.0 — 2026-11-30
- Rebalanced the virtual studio's lower-hemisphere reflection from near-black to graphite silver and softened the horizon transition, reducing the broad dark band around grazing angles without flattening metallic contrast.
- Tightened and softened the detached-droplet contact shadow, reducing its offset and opacity so it reads as a cast shadow rather than a transparent outer shell.
- Refined the grazing-angle response with a fifth-power Fresnel curve and reduced state-tinted edge contribution for a more neutral, conductor-like silver finish.
- Made the default accent/reflection tint neutral silver; explicit `glow` values remain supported.


## 1.3.0 — 2026-11-30
- Increased the preview and embedded switch size slightly.
- Enlarged the mercury body from a 42-unit to 44-unit radius and refined the track wall from 13 to 11 units, letting the liquid nearly fill the capsule opening while retaining a narrow clearance.
- Kept the switch's overall proportions, interaction physics and splash behavior intact.


## 1.2.0 — 2026-11-30
- Softened the detached-droplet shadow and lifted the virtual studio's dark-ground reflection to reduce the overly uniform black rim around the mercury.
- Preserved Fresnel edge reflections, metallic contrast, droplet physics and the neutral silver palette.


## 1.1.0 — 2026-11-30
- Removed the default cyan lighting and external colored halo; the studio reflections now use a neutral silver/graphite palette.
- Enlarged the mercury body to fill more of the capsule track while preserving the drag, collision and droplet physics.
- Refined the standalone preview background and active-state indicator to match the monochrome chrome finish.


## 1.0.0 — 2026-11-30
- First public release of the liquid mercury toggle as a standalone Web Component.
- Added WebGL2 metaball rendering, reflective chrome shading, spring physics, drag trails, droplets and a Canvas 2D fallback.
- Added an isolated iframe embed loader and a documented host API.
- Hardened form association, form reset/state restoration, disabled-fieldset behavior and composed input/change events.

## 2026-12-05
- The standalone embed loader now retains already-loaded engine versions in hidden frames, allowing subsequent version changes to reuse the loaded document without reloading its assets. Artwork engines and their visual/physics behavior are unchanged.
