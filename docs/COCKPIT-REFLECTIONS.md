# Cockpit reflections and glazing

The uploaded car keeps its original interior. The center mirror housing, reflective face and stalk now sit higher, with a headliner anchor. All three mirror housings and their surfaces are aimed for the authored driver's eye; transformed housing normals follow the new orientation.

The old fixed rear cameras and frame-modulo scheduler are removed. Each mirror reflects the actual interpolated eye across its plane, then Three.js CameraUtils.frameCorners fits an off-axis frustum to the aperture. Its near plane clips geometry behind the silver. Rounded geometry clips the image to the housing, and a silvering shader adds faint edge attenuation, dust and waviness. Reflections retain the cabin and rear window; reflective faces are hidden during these passes to prevent recursion.

Visible mirrors update every rendered frame using the same interpolated pose as the cockpit. Frustum culling skips unseen mirrors. Mobile targets use 320 pixels across the center mirror and 192 across each side mirror; desktop uses 512 and 256. The narrow aperture frusta reduce visible geometry, and reflection passes reuse existing shadows. This fixes artificial multi-frame staleness; it does not guarantee a device frame rate.

The glass remains attached to the authored window mesh. One framebuffer copy before drawing the main-view glass supplies transmitted scenery; three nearby samples give restrained chromatic separation and local refraction. Mineral specks, edge grime, smudges, Fresnel reflections and rain beads sit in window coordinates. Existing wiper sweeps clear the rain field. The copy is reused across fragments and resized/disposed with the render buffer; there is no extra full-scene transmission render. Mirror passes use the cheaper existing glass shading. This is an economical approximation of laminated glass, not ray-traced optics.

Validation: reflected-eye and exact aperture projection tests at nine poses, clipping and rounded-outline checks; mobile and desktop browser captures; visible-mirror update counts over six driving frames; shader/console error checks. Screenshots are rendered locally in software WebGL, not a physical phone benchmark.
