# Camera switching and recovery

The C key and view button blend camera position, orientation and field of view over 0.55 seconds. The source pose stays relative to the moving vehicle. Reversing a switch starts from the displayed pose; requesting the same mode leaves the rig alone. Teleports, photo mode and explicit QA view requests place the camera immediately.

The cockpit eye comes from the fitted driver's head joint, with a measured 7.5 cm upward and forward offset into the covered face. It replaces the older mount behind the head. A 72° vertical field of view and a slight downward resting angle keep the road, wheel and both gloved hands in frame, with less perspective distortion than the earlier 80° view. Looking down rotates around that same eye and reveals the legs and pedal box. Double-click recentering, returning to cockpit view and recovery restore the same resting angle. The hood remains hidden from its own camera and visible in mirrors and exterior views.

While driving, two-finger trackpad scrolling rotates the view on both axes. Ordinary cursor movement leaves the camera alone; click-and-drag also rotates it. Photo mode uses dragging to compose and scrolling to zoom. The driving view ignores pinch-to-zoom gestures, and wheel input respects pause and recovery.

The page disables horizontal overscroll and cancels horizontal wheel defaults across the game and its UI, keeping trackpad swipes from triggering browser back/forward navigation. Vertical scrolling remains available inside the gallery and discovery journal.

Mirror views remain disabled during a switch through the cabin and resume at the driver's eye. The cockpit fill light stays registered with zero intensity outside the cabin, keeping the shader light count stable. Motion-blur history is cleared during switching and recovery.

Reset still fades fully to black before relocating and requires the surrounding terrain before revealing. Full tree geometry gets up to 2.5 seconds of hold time; if a worker is slow or stalled, the resident forest impostors cover the unfinished detail while streaming continues. Duplicate reset requests cannot queue another recovery. The curtain returns to zero opacity and releases pointer events when the reveal finishes.

Validation commands:

- `node tests/camera-transitions.mjs`
- `node tests/driving-cameras.mjs`
- `node tests/render-motion.mjs`
- `node tests/recovery-transition.mjs`
- `node tests/recovery-readiness.mjs`
- `node tests/road-safety.mjs`
- `node tests/mirrors.mjs`
- `npm run build`
- With the production preview on port 5403: `node tools/check-camera-recovery.cjs`
- With the same preview: `node tests/camera-input.cjs`
- With the same preview: `node tools/check-driver-pov.cjs`
- With the car-fit Vite fixture on port 5404: `node tools/check-driver.cjs`

The browser check exercises the actual C/R keys, reversing a switch, repeated resets, the curtain's opacity and pointer events, and driving afterward. Software WebGL checks behavior and rendering; it does not measure desktop GPU frame rate.
