# Cycles controller console

The user requested an ImageGen design reconstructed as a realistic Blender controller and rendered in Cycles for static use on the phone. The [concept](references/controller-console-concept.webp) was generated before modeling. A second ImageGen output supplies a dedicated rubber albedo. Both exact prompts, original output identities and the material bytes are retained in `assets/source/controller-console/`. The concept image is not the runtime background.

## Model and materials

One continuous molded housing contains broad rounded thumb pads, actual seam gaps, fine grip strips, recessed slotted fasteners and printed labels conformed to the curved rubber. The mesh cross-sections model the shoulders separately from the corner radii, avoiding the shallow square-cornered boxes of the earlier props. Surface grain uses the generated albedo plus independent Cycles roughness, micro-relief, sparse hairlines and vertex-weighted edge wear. The palette is charcoal, tobacco-grey, faded olive and worn ivory.

The camera looks straight down at the panel. Cycles renders the entire assembly under a large cool window light and weak warm cabin bounce. Tilt and touch modes have separate complete renders, using the same camera, housing, materials and light rig. Source files `tilt.blend` and `touch.blend` pack the texture and DejaVu font; the font license is retained beside them. These are actual modeled scenes and Cycles renders, not an ImageGen picture placed on a plane.

The [LED and layout revision](references/controller-console-led-concept.webp) established the horn's smoked amber diffuser, illuminated lettering and recessed emissive indicator. Settings is a permanent, labelled pad with a gear symbol inside the panel. These two pads keep the same positions in both modes. The [Reverse revision](references/controller-reverse-concept.png) was generated before rebuilding both native scenes: with tilt on, three broad Reverse, Brake and Drive pads fill the lower row. With tilt off, steering pads occupy opposite screen edges; Reverse and Brake sit above a wide central Drive pad. Both steering modes support holding Reverse. Holding Drive and Reverse together applies the brake instead of competing throttle commands. `design.json` defines normalized control rectangles shared by the Blender generator and `src/controller-skin.js`. The native model is 240 × 91.5 mm; it is designed as UI artwork, not attached to the vehicle rig.

## Phone integration

The phone downloads a static WebP for the selected mode. The panel fills the viewport without a title/status row or decorative outer margins; device safe areas still protect the controls. It has no live 3D renderer, camera animation, Blender dependency or model download. A thin warm outline identifies held controls, with an amber glow for Horn; the underlying image stays static. Native button labels and ARIA names remain in the HTML. The baked labels are shown only after the matching image decodes; until then, or if loading fails, the plain labelled controls remain usable. Settings is independent of the driving buttons and stays accessible during motion permission and paused or disconnected states. A revision counter prevents a late image from painting the wrong mode after a settings change. Mode selection caches only two images and performs no work on ordinary input ticks.

The two 1600 × 610 images stay below the 1 MB combined budget. Both were rendered in Cycles on CPU with 128 samples and compressed as WebP at quality 90. Exact dimensions, Cycles sample count, byte sizes and hashes are recorded in `public/assets/controller-console/provenance.json`. The source meshes, packed textures and modeling tools stay outside the deployed application. The original 3D prop attempt and subsequent flat UI remain documented as superseded iterations in [PHONE-CONTROLLER.md](PHONE-CONTROLLER.md).

## Rebuild

```sh
blender -b -t 4 --python tools/render-controller-console.py -- --width 1600 --samples 128
python3 tools/export-controller-console.py
```

The first command builds both native Blender scenes and renders with Cycles on CPU. Pillow only encodes the resulting PNGs into WebP; it does not create their appearance. For a faster material proof, render one mode at 1024 pixels and 48 samples. The local game-dev CLI is unavailable; production uses the installed Blender directly. No paid third-party model-generation provider or downloaded model is used.

## Review and checks

Inspect the actual connected phone UI at 844 × 390, portrait-locked 390 × 844 and compact 667 × 320. Check the printed labels, shadows and grain at phone size, not just in the full-resolution render. The browser suite verifies image decoding, alignment of each touch target with the model specification, both modes, an image-download failure, existing input safety and reconnection. The generated concept, actual Cycles render and actual browser screenshot are distinct evidence.

Source validation confirms that each Blender file opens with its image and font packed, uses Cycles and the intended camera, and contains finite mesh bounds. Current offline triangle counts are recorded in `assets/source/controller-console/validation.json`. Runtime tests verify that the phone requests no Blender, GLB, Three.js or Jolt assets. Physical phone comfort and public signalling reliability still require real-device checks.

Final checks pass: both native scenes open with packed image/font dependencies and matching render hashes; the input protocol/Jolt check passes; 18 real WebRTC browser scenarios complete with zero page errors through the local TCP relay, including Reverse, conflicting-pedal braking, and title/pause menu pairing. The production build and mobile entry check pass. Earlier art integration also validated the game-only file-preservation build and both distribution layouts. Reports are in `docs/qa/phone-controller-results.json` and `docs/qa/phone-controller-art-builds.json`. Existing Jolt externalization and large-game-chunk warnings remain.

Latest full-screen connected UI captures: `artifacts/controller-fullscreen/gyro.png` and `touch.png`. The earlier layout with a header is retained at `artifacts/controller-console-led/after.png` and `touch-mode.png`. The prior modeled layouts are retained at `artifacts/controller-console-led/before.png` and `before-touch.png`. Full-resolution Cycles outputs: `artifacts/controller-console/tilt.png` and `touch.png`. The prior flat UI is retained at `artifacts/controller-console/before.png`.
