# Earlier phone-controller iterations

This flat-pad iteration is superseded by the [Cycles controller console](CONTROLLER-CONSOLE.md). Its latest revision moves touch steering to opposite screen edges and places Settings inside the panel.

This iteration used two broad columns. With default tilt steering, the left thumb operates Brake and the Horn pad directly above it; the right thumb holds Drive. Every visible pad is its full touch target. There are no narrow pedal silhouettes or detached rendered objects. Labels remain centred and readable, and the entire pressed pad changes colour and border contrast.

With tilt disabled, the left column contains two large steering buttons below Horn; Brake sits above Drive on the right. This allows steering and acceleration with two thumbs. Horn stays in the same location across modes. Controls stay landscape in portrait-locked browsers, preserve safe-area padding and fit the checked 844 × 390, 390 × 844 and 667 × 320 viewports. Settings and its close button have 44-pixel targets.

The palette retains the game's muted olive, brown and off-white. The original vinyl tile is used at 5.5% opacity on the buttons, with one restrained edge highlight. Texture bytes total 3,574; there are no model or prop-image downloads and no WebGL renderer. Reduced-motion preferences disable the short colour transition. Existing pairing, tilt, held-button release safety, keyboard priority and reconnection logic are unchanged.

## Visual reference and archived models

The earlier [ImageGen concept](references/phone-controller-concept.webp) preceded three original Blender pedal/horn meshes. User feedback found the resulting controller artificial and difficult to use. That prop treatment is superseded. This correction changes existing UI geometry and reduces an existing texture; no new asset was generated.

Earlier meshes, embedded PBR textures, hashes, validation and the exact reference prompt remain in `assets/source/phone-controller/`. Their former UI images are archived in `previous-ui/`, outside the public distribution. `tools/generate-controller-props.py` recreates those source models; `tools/export-controller-art.py` exports the archived renders and the current vinyl tile. The public provenance file now describes only the active texture.

## Validation

The real WebRTC browser suite passes 12 scenarios with zero page errors through the local TCP relay. It checks broad pad dimensions, Horn on the left, compact touch-mode steering on the left and pedals on the right, input at the outer lower edge of Drive, simultaneous Drive/Horn, motion permissions, backgrounding, release/cancellation, stale input, keyboard priority and automatic reconnect. It also asserts that the former prop images are not downloaded. See `docs/qa/phone-controller-results.json`.

Actual screenshots are saved under `artifacts/controller-ergonomics/`: `before.png`, `after.png` and `touch-mode.png`. The test also captures active controls and portrait-locked layouts under `artifacts/phone-controller/`. Browser geometry and simulated touches verify the layout and controls; physical thumb comfort still needs a phone-in-hand check.

Both production builds pass, including the game-only asset preservation check. Browser inspection of both built distributions confirms the default thumb layout, Settings toggle into touch mode, bundled subtle grain and absence of the retired prop images, with zero page or HTTP errors. See `docs/qa/phone-controller-art-builds.json`. Existing Jolt externalization and large-game-chunk warnings remain.
