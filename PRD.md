# Infinite World — Product Requirements Document

Status: draft for discovery · 28 October 2026

## 1. Product vision

Create a single-player browser-based, realistic 3D exploration game where a player travels through a continuously generated natural world. Geography, climate, weather and seasons combine to make places feel coherent and worth revisiting. A world seed makes each world reproducible; player changes persist. The initial experience emphasizes discovery and atmosphere rather than combat or survival pressure.

**Working assumptions:** desktop browsers first; keyboard and mouse; first-person exploration; realistic natural visuals; small development team. These are decisions for a prototype, not claims about a confirmed audience or budget.

## 2. Goals and success criteria

- Deliver a world that streams continuously without visible gaps during normal travel.
- Make large-scale geography legible: mountains, valleys, water and climate regions should relate to one another.
- Make seasons perceptible through foliage, light, weather and snow, while allowing return visits to feel like the same place.
- Preserve changes and reproduce unmodified terrain from seed and generator version.
- Provide a satisfying 15-minute exploration session with discoveries and clear navigational cues.

Prototype acceptance targets, to validate in a documented desktop browser on a mid-range reference PC: 60 fps target at 1080p on medium settings, 99th-percentile frame time under 33 ms during a 10-minute traversal, no missing collision under the player, and no visible holes in the near terrain. Memory should stabilize after 30 minutes of one-direction travel. Record hardware and settings; tune targets after first measurements.

## 3. Audience and experience

Players who enjoy calm exploration, landscapes and emergent discovery are the primary audience. The intended loop is: choose or generate a seed → explore and observe changing landscapes → discover and record points of interest → place a waypoint or return to a known location → revisit under a different season. A session should offer meaningful variation without requiring an objective or inventory grind.

## 4. Scope

### First playable

- New world with seed entry, random seed, generator version and saved world name.
- First-person movement, sprint, jump, swimming and safe spawn on walkable land.
- Streamed heightfield terrain, water, basic collision and a small set of landmarks.
- Temperature and moisture fields; at least grassland, forest, desert, tundra and mountain biomes with blended boundaries.
- Day/night cycle, four seasons, weather transitions, seasonal vegetation color and snow coverage.
- Minimal discovery journal, map markers, settings, save/load and pause.
- Debug overlay for seed, coordinates, biome, climate, season, loaded chunks and frame time.

### Later candidates

Wildlife, farming, crafting, settlement, multiplayer, terrain deformation, underground caves, rivers with physically consistent drainage, dynamic ecosystems and modding. None is required for the first playable. Heightfields cannot represent overhangs or caves; validate demand before adopting voxels.

## 5. World generation

### Coordinates and determinism

Use integer chunk coordinates and a local floating-point position. A seed and stable integer hashing derive independent random streams for terrain, climate, vegetation and points of interest. Sampling must depend on world coordinates, not chunk load order. Store the generator version with each save; never silently regenerate an old save with a changed algorithm. Initial supported coordinate range is signed 32-bit chunk coordinates, subject to testing; the world is practically vast, not mathematically infinite. Rebase the local origin when the player exceeds a configurable threshold, shifting physics and render objects together.

### Terrain pipeline

1. Sample low-frequency continentalness, elevation and mountain masks in world space.
2. Combine seeded multi-scale noise into height, slope and roughness; constrain coastlines around a shared sea level.
3. Derive temperature from broad climate noise, elevation and a bounded latitude-like field; derive moisture from broad noise and terrain influence. These are artistic approximations, not a meteorological model.
4. Select biome weights from temperature, moisture and elevation; blend materials and vegetation continuously across boundaries.
5. Generate meshes and collision from a shared height function; sample a border outside each chunk to match normals and avoid seams.
6. Populate vegetation and discoveries using deterministic spatial candidate placement, slope and biome rules. Candidates spanning boundaries must have a consistent owning chunk.

Prototype defaults: 128 m chunks, 1 m near mesh spacing, configurable view radius and three distance-based levels of detail. Neighboring LODs must stitch or use skirts without visible cracks. Water is a sea-level surface initially; isolated lakes and rivers are deferred. Avoid global erosion passes that require the entire world. Test seeds across coastlines, extreme elevations and chunk boundaries.

### Streaming and lifecycle

Maintain prioritized queues around the player: collision and near terrain first, then visuals, vegetation and distant detail. Generate data off the main thread; create or dispose engine objects on the appropriate thread. Bound worker count, queue length, per-frame integration time and loaded chunks. Cancel or discard stale jobs after rapid movement. Retain a hysteresis ring to reduce load/unload churn. Do not allow the player to outrun collision: constrain movement or provide a loading transition if necessary. Unload chunks outside the retention radius after saving their changes.

## 6. Climate, seasons and weather

Separate persistent climate from transient weather. Climate is a deterministic spatial field; season is global world time; weather is a bounded, smoothly changing local state. Seasonal temperature offsets depend on climate and elevation. Biomes respond differently: deciduous forests change color and shed leaves; evergreen forests remain green; cold areas accumulate visual snow; deserts exhibit subtle seasonal change. Snow and foliage are visual in the first playable and do not modify terrain collision.

A default year has four equal seasons of 7 in-game days; a day lasts 30 real minutes at normal speed. Expose these as world settings. Advance only while the world is running; pause freezes time. Smoothly interpolate season parameters over several in-game days and weather over minutes to avoid popping. Precipitation type follows temperature with hysteresis; weather changes visibility and ambience but does not block travel. Save world time and current weather state so reloads remain continuous. Clearly show the current season and time in the journal.

## 7. Player, discovery and interface

- Spawn deterministically on safe, above-water, low-slope terrain near the origin; if no candidate is found within a bounded search, create a safe fallback spawn.
- Walking, sprinting, jumping and swimming use tunable speeds; fall damage and hunger are out of scope.
- Place deterministic landmarks at low density with biome constraints and minimum spacing. Discovery triggers on proximity and records name, coordinates, biome, date and season once.
- The journal lists discovered landmarks and permits a waypoint. A simple local map shows explored area and markers; do not reveal unexplored terrain by default.
- HUD shows a subtle compass and waypoint direction. Settings include input remapping, mouse sensitivity, field of view, graphics quality, view distance, audio levels and reduced motion.
- Pause menu supports save, resume, settings and exit. On startup, present New World, Continue and Settings. Explain seed and season length in world creation.

## 8. Persistence

Save seed, generator version, world settings, world time, weather, player transform, discoveries, waypoints and player changes. Use versioned save schemas, atomic temporary-file replacement and validation on load; retain a previous valid save if a write fails. Autosave periodically and on deliberate exit. Surface failures without claiming success. Only store deltas for generated content; deleting a world requires explicit confirmation. Initial scope has no terrain edits, but the format must permit per-chunk deltas later. Provide a migration or a clear unsupported-version message when generation changes.

## 9. Technical direction and free libraries

Default: TypeScript and Three.js with custom heightfield streaming, biome blending and season systems. FastNoiseLite supplies seeded noise, not a complete world generator. Use WebGL 2 as the baseline and evaluate WebGPU as an optional enhancement. Pin versions after a compatibility spike.

| Candidate | Role | License reported | Tradeoff |
| --- | --- | --- | --- |
| [Three.js](https://github.com/mrdoob/three.js) | Web 3D rendering | MIT | Mature browser renderer; streaming, physics and game systems remain custom. |
| [Rapier](https://github.com/dimforge/rapier) | Browser physics via WebAssembly | Apache-2.0 | Character movement and collision; integration and memory require profiling. |
| [Babylon.js](https://github.com/BabylonJS/Babylon.js) | Alternative web engine | Apache-2.0 | Integrated tooling and features; evaluate against Three.js before committing. |
| [FastNoise Lite](https://github.com/Auburn/FastNoiseLite) | Portable seeded noise | MIT | Small and fast; no biome or chunk system. Godot already includes an implementation. |
| [FastNoise2](https://github.com/Auburn/FastNoise2) | SIMD noise alternative | MIT | Potential performance benefit; native integration and benchmarking required. |


No listed library supplies a complete physically accurate climate or seasonal ecology. Implement a controllable approximation first. License labels and current release compatibility are research leads, not a completed legal or compatibility review; verify upstream license files, dependencies and distribution obligations before shipping.

## 10. Web delivery and realistic presentation

Target current desktop Chrome, Edge, Firefox and Safari versions that support WebGL 2; test each explicitly. Mobile and touch controls are deferred. Serve over HTTPS with a versioned static asset pipeline and CDN-compatible caching. Show loading progress, unsupported-browser guidance and a recoverable error if graphics initialization fails. Request pointer lock on a deliberate click and explain how to release it. Handle lost graphics context, background-tab throttling and resize gracefully. Store saves in IndexedDB, request persistent storage where supported, and provide save export/import because browser storage can be cleared. Never promise cross-device saves without an account service.

Aim for believable landscapes using physically based materials, terrain texture blending, atmospheric haze, sun and sky, water reflections, spatial audio and realistic vegetation. Seasonal changes affect foliage, snow, lighting and ambience. Use licensed assets and document their provenance. Keep distant scenery convincing through LOD, instancing, fog and impostors; expose quality presets and reduce effects on slower hardware. Run procedural computation in Web Workers, transfer compact buffers, and limit GPU uploads per frame. Browser memory and GPU limits vary; profile on real devices. Measure initial download size and time to interactive after the first prototype, then set budgets from observed results.

## 11. Quality and verification

- Determinism: compare terrain samples and object IDs for fixed seeds across repeated runs, chunk load orders and save/load; document supported platform/version guarantees.
- Continuity: inspect shared edges, normals, LOD transitions, biome blends and collision boundaries across representative seeds.
- Streaming: traverse quickly, reverse direction, teleport in debug builds and run for 30 minutes; measure frame times, memory, queue sizes and missing collision.
- Seasons: advance through a full year, cross climate boundaries and save/reload during a transition. Check weather transitions and absence of abrupt visual changes.
- Persistence: interrupt writes, load backups, test corrupt and old schemas, and confirm discoveries are not duplicated.
- Usability: observe five target players for 15 minutes; ask whether they understand navigation, notice seasonal changes and find a reason to explore. Record problems and iterate.
- Accessibility: verify key remapping, legible text, reduced motion and that color is not the only signal for season or interaction.

## 12. Milestones and gates

1. **Technical spike:** seed-based height sampling, adjacent chunks, basic streaming and collision. Gate: seamless boundaries and stable memory in traversal.
2. **Vertical slice:** five biome types, vegetation, day/night, a full seasonal cycle and one landmark type. Gate: transitions are legible and target performance is measurable.
3. **First playable:** player loop, journal, settings, save/load and audio. Gate: complete a 15-minute session and reload without lost progress.
4. **Polish and expansion:** optimization, accessibility, more landmarks and environmental variety. Gate: reference-machine targets and usability issues reviewed.

No schedule is committed until team size, art capacity and spike results are known.

## 13. Risks and open decisions

- Performance and precision at large coordinates: profile early, use origin rebasing and define supported bounds.
- Repetition: layer landmarks and biome-specific features, then validate variety with players across many seeds.
- Incoherent geography: climate and terrain are approximations; tune relationships and inspect maps before adding complexity.
- Generator changes invalidate worlds: version algorithms and decide migration policy before public release.
- Confirm art direction, target platforms, accessibility needs, intended session length, survival mechanics, multiplayer, budget and whether caves or terrain editing are core. These choices may materially change the engine and terrain architecture.

## 14. Realism and immersion specification

### Visual reference and art direction

Target a believable, naturalistic landscape at human scale, with consistent lighting and grounded materials. Photorealism is an aspiration to evaluate against browser hardware, not a guarantee. Assemble reference boards for terrain, seasonal vegetation, sky and surface materials, with comparable camera angles and weather. Create a representative forest-to-mountain scene before increasing biome count; judge material scale, terrain silhouette, foliage density, horizon and lighting in motion as well as screenshots.

- Use physically based glTF materials with albedo, normal, roughness and ambient occlusion maps; retain correct color-space handling and plausible roughness values. Blend rock, soil, grass and snow by slope, altitude, climate and season with noise-based breakup. Avoid obvious repeated texture patterns through multiple scales and controlled variation.
- Derive sun direction from time of day and an artistic latitude model. Combine directional sunlight, sky illumination, shadows, atmospheric haze and a gradual exposure response. Nights remain navigable; include an accessibility brightness setting. Use cascaded or distance-limited shadows only if profiling supports them. Avoid promising fully simulated atmospheric scattering or global illumination on the baseline.
- Water responds visually to wind through animated normals and highlights, with depth-based color and shoreline blending. Use reflection techniques appropriate to the quality tier; reflections are approximations and must degrade gracefully. Water surface appearance and gameplay depth come from the same sea-level definition.
- Place vegetation according to biome, slope, moisture and altitude, using deterministic species distributions and clustering. Near trees have trunk collision; small foliage is visual. Instance plants by chunk and species; use multiple mesh LODs and distant impostors where justified. Animate foliage with wind, with reduced-motion controls. Keep species and plant locations stable across seasons; vary their appearance rather than regenerate them.
- Rain, snow, fog and wind share a coherent weather state. Make wet surfaces darker and smoother after rain, drying gradually; snow coverage follows temperature, altitude and exposure. These are visual approximations in the first playable. Weather must never abruptly obscure the player or prevent navigation.

### Physics and interaction

Use a fixed simulation timestep (initial target 60 Hz) with a bounded catch-up budget and interpolated rendering. After backgrounding, pause simulation rather than attempting to simulate an unbounded elapsed interval. Use a capsule-based character controller with configurable acceleration, gravity, step height, slope limit and ground snapping. Prevent tunneling at terrain seams and handle steep slopes by sliding or blocking ascent. Jump height, fall speed and movement should feel human-scaled and be tuned through playtesting; avoid camera movement that causes discomfort.

Generate static terrain colliders from the same height samples as the visible mesh, keeping collision detail sufficient near the player. Load collision before entering a chunk, remove it only when safe, and shift it together with rendering during origin rebasing. Large trunks and rocks use simplified colliders. Collision activation is spatially bounded. Test stepping, slopes, swimming entry and exit, rapid travel, chunk seams and origin shifts.

Swimming uses a simplified buoyancy and drag model for the player, with smooth transitions at the waterline. It is not a fluid simulation. Surface friction may vary modestly for rock, soil and snow; visible weather effects do not change collision or friction in the first playable. Optional interactive loose objects can use rigid bodies in a later milestone; cap active bodies and persist their settled state if they become a player feature. Physics does not need bit-identical cross-browser replay; reproducibility applies to generated world data, not floating-point dynamics.

### Sound and sensory presence

Use Web Audio with a listener attached to the camera. Layer wind, vegetation, weather and biome ambience with smooth transitions and bounded voice counts. Footsteps respond to surface material and walking speed; water entry, swimming and landing have distinct cues. Localized sound sources use distance attenuation, while broad weather beds are non-positional. Start audio after a user gesture and handle suspended audio contexts on tab return. Provide separate master, ambience and effects controls, subtitles or visual indicators for meaningful audio cues, and a reduced-motion option for camera and vegetation movement.

### Browser budgets and acceptance

The existing 1080p performance target applies to a named test machine and browser, not every device. During the technical spike capture CPU and GPU frame time where available, draw calls, triangle counts, texture and geometry memory estimates, worker queue depth, upload time, and first-interactive time. Set explicit asset-size, download and memory budgets from those measurements before production. Offer low, medium and high presets controlling render scale, shadow distance, vegetation density, view distance and effects. Never reduce nearby collision quality below the safe movement threshold. Test extended traversal, context loss, tab suspension, weak network and first load on each supported browser.

### Additional free technology candidates

The research notes below were checked against upstream documentation and repositories on 28 October 2026. They are candidates, not integration tests; verify the exact release, dependency licenses and compatibility before adoption.

| Tool or library | Possible role | Reported license | Evaluation and limits |
| --- | --- | --- | --- |
| [three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh) | Accelerated spatial queries and mesh raycasts | MIT | Useful for terrain queries and picking; benchmark build cost and memory on streamed chunks. It is not a physics engine. |
| [Howler.js](https://github.com/goldfire/howler.js) | Audio playback and spatial sound | MIT | Convenience wrapper; compare against native Web Audio for precise environmental mixing. |
| [glTF Transform](https://github.com/donmccurdy/glTF-Transform) | Optimize and inspect glTF assets | MIT | Supports an asset pipeline; assess visual degradation and loading cost for each compression choice. |
| [meshoptimizer](https://github.com/zeux/meshoptimizer) | Mesh optimization and compression | MIT | Reduces geometry transfer or processing costs; profile decode time and validate the Three.js loader configuration. |
| [KTX-Software / Basis Universal](https://github.com/KhronosGroup/KTX-Software) | Transcoded compressed textures | Apache-2.0 | Reduces texture bandwidth and GPU memory when supported; configure format fallbacks and measure quality. |
| [Blender](https://www.blender.org/about/license/) | Author and export environmental assets | GPL | Production tool; individual asset licenses and source provenance still require review. |
| [Poly Haven](https://polyhaven.com/license) | HDRIs, textures and models | CC0 as stated by provider | Useful source of realistic references and assets; verify each download and record provenance. |

### Realism validation gate

Review the same fixed seed and camera path in spring, autumn, snowfall and rain, at sunrise and noon. Compare captures against reference images for scale, material response, vegetation and atmospheric depth. Independently test a walking route with uneven ground, shoreline, tree collisions, a chunk crossing and an origin shift. The slice passes when five testers can traverse without falling through terrain, report coherent environmental transitions, and the agreed performance targets are met on the reference setup. Record visual shortcomings and performance tradeoffs before expanding content.


## 15. Web research and technical decisions

Research checked 28 October 2026 using upstream sources. Pin and test exact versions in the spike; a repository or license alone does not prove production compatibility.

- **Renderer:** [Three.js WebGPURenderer documentation](https://threejs.org/manual/pages/webgpurenderer) describes a WebGPU backend with WebGL 2 fallback, but calls the renderer experimental and notes that custom ShaderMaterial and EffectComposer paths require migration to node materials and its newer post-processing system. Spike both WebGLRenderer and WebGPURenderer with the actual terrain and water shaders. Choose one after visual parity, browser and performance tests; fallback does not guarantee every effect has parity.
- **Physics:** [Rapier's documentation](https://rapier.rs/docs/) identifies its Apache 2.0 license and JavaScript bindings; its [character controller](https://rapier.rs/docs/user_guides/javascript/character_controller/) is a starting point requiring game-specific tuning. Its [determinism documentation](https://rapier.rs/docs/user_guides/javascript/determinism/) states the JavaScript/WASM version is cross-platform deterministic under its stated conditions. The game still does not promise deterministic replay: input ordering, time, game logic and version changes must also be controlled.
- **Procedural fields:** [FastNoiseLite](https://github.com/Auburn/FastNoiseLite) includes a JavaScript implementation; its [license](https://github.com/Auburn/FastNoiseLite/blob/master/LICENSE) is MIT. Prototype world-space sampling and cross-chunk consistency; climate and terrain relationships remain game logic.
- **Spatial queries:** [three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh) offers accelerated raycasts and spatial queries under MIT. Compare its build and memory cost against Rapier queries before adding both.
- **Atmosphere experiment:** [pmndrs/sky](https://github.com/pmndrs/sky) describes a physically based atmosphere for Three.js's WebGPU renderer. Its [roadmap](https://github.com/pmndrs/sky/blob/main/ROADMAP.md) reports publication work still pending; check its current release, license, renderer dependencies and fallback behavior before adoption. It is an experiment, not a baseline dependency.
- **Asset pipeline:** [glTF Transform](https://github.com/donmccurdy/glTF-Transform) supports mesh and texture optimization, including meshoptimizer and KTX2 workflows. Compare download size, decoding time, GPU memory and visual quality on representative assets. [Poly Haven's license](https://polyhaven.com/license) states its HDRIs, textures and models are CC0; record asset sources and verify terms at download.

The terrain generator, weather simulation, vegetation distributions and realistic gameplay interactions remain custom work. Use the representative slice and measurable browser tests in sections 10 and 14 to select dependencies rather than assuming a library solves these systems.
