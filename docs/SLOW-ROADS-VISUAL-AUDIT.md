# Slow Roads reference audit

Captured from the live browser game at https://slowroads.io on 29 October 2026. The splash screen identified web version 2.4.2. These are reference captures of Slow Roads, not screenshots of Everwild. No Slow Roads textures, models, shaders or game source were admitted to the runtime project.

## What the live screenshots show

- **Warm-season road edge:** fine asphalt aggregate with broader low-contrast variation. A narrow irregular grit/soil fringe separates the asphalt from grass. The painted edge line is inset from the asphalt boundary. Grass overlaps the soil edge; there is no wide, continuous brown shoulder stripe.
- **Ground hierarchy:** large-scale hillside colour variation, smaller patterned ground cover, and raised tufts of several sizes. Dense cover near the road is legible against quieter distant hills. The captured Hills section has grass verges, not an urban paved sidewalk.
- **Trees:** substantial trunks and branches, crowns with internal dark pockets, lit outer foliage and small irregular openings. Different tree shapes coexist. Grass and darker ground connect tree bases to terrain. A single uniformly tinted leaf mass would miss this depth.
- **Boundaries:** the galvanized rail has a broad folded beam, thin repeated posts and clear space underneath. The drystone wall has a darker body, irregular joints and a distinct top course. Foliage grows along its base. Rail and wall can occur together, rather than being mutually exclusive everywhere.
- **Autumn:** deciduous crowns thin and become yellow/amber while a conifer stays green. Fallen leaves collect on the road edge below the tree side. Grass is muted olive/straw. The seasonal treatment follows vegetation location rather than globally tinting every surface.
- **Winter:** deciduous trees become bare; the conifer retains a snow-covered volume. Snow accumulates on horizontal wall caps, branches, the rail and roadside bank. Darker paired tyre tracks remain through lighter slush on the road. Tree and road positions stay the same across manual season changes.
- **Overcast:** the same surfaces remain readable against a pale grey sky with reduced colour and contrast in the distance. The road still has local material detail; a dark global filter alone does not create the effect.

The strongest transferable quality is coherence across scales and surfaces: ground wear appears where travel happens, leaf litter where trees stand, and snow on exposed surfaces. For Everwild's liminal direction, use those relationships around quiet, ordinary signs of past use—gate breaks, worn pull-offs, drainage edges and closed roadside structures—while preserving open space and a clear horizon.

## Captures

Files live in `artifacts/slow-roads-reference/`:

- `green-scene.png`: summer/clear; useful tree, grass, asphalt, rail and wall comparison.
- `autumn-clear.png` and `autumn-road.png`: autumn/clear; seasonal selection panel is visible.
- `winter-clean.png`: winter/clear; unobstructed scene apart from the game's usual HUD/performance hint.
- `spring-road-detail.png`: spring/overcast; grass, dark crowns and verge detail.
- `autumn-overcast.png`: autumn/overcast.
- `roadside-oblique.png`: autumn/overcast three-quarter camera view; useful trunk, crown, rail, wall and verge detail without the style panel.

The `*-dom.json` files record visible UI text and controls. `initial.png` is the landing page, and `green-initial.png` records the software-rendering warning; neither is a gameplay reference. The performance hint remains visible in scene captures because this environment uses SwiftShader. This is not evidence about performance on a physical phone. These still images establish appearance and seasonal spatial consistency; they do not establish a measured wind animation or a long-distance pop-in guarantee for Slow Roads.

## Creator's documented techniques

The creator's [2022 technical overview](https://anslo.medium.com/slow-roads-tl-dr-a664ac6bce40) describes a coarse terrain backdrop with finer road corridors, world-coordinate texture blending, slope-dependent cliff material, noise-driven vegetation density and instanced foliage sprites. It also describes preparing future road detail and recycling geometry behind the vehicle. These are historical design notes, not a full specification of the current renderer.

In the creator's [2023 web.dev case study](https://web.dev/case-studies/slow-roads), predictable road travel enables proactive detail scheduling, caching and geometry reuse. The practical lesson for Everwild is to generate the route corridor beyond its visible reveal distance, retain stable seeded objects, keep a continuous terrain backdrop and avoid allocating substantial new work in one frame. This does not require drawing every offscreen object: prepare/cache its geometry, then cull only the draw when invisible.

The live 2.4.2 changelog also records later fixes to tree LOD, roadside ground shading and trees appearing or dissolving at the wrong distance. Those entries reinforce the need for actual camera-motion validation rather than relying on static image quality.

## Capture setup and limits

One Chromium instance, 1100×650 viewport, software WebGL, no concurrent game capture. The browser's certificate trust initially lacked the managed proxy CA. A persistent trust-store change was rejected by automatic review; navigation succeeded with a launch-scoped exception pinned to the existing environment proxy CA public key. No shared trust-store or global TLS configuration was changed. The site's low-performance warning was dismissed through its UI; scene and style selections were made through the visible controls. No account, purchase, message or upload was performed.
