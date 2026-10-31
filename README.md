# Everwild

A desktop WebGL2 driving and photography game set in a deserted, gloomy county. Seeded roads, hills, water, villages and roadside services stream around a combustion-engine car. Ten authored Night Survey destinations give players places to discover, photograph and revisit.

[Play](https://everwild-exploration.vercel.app) · [Gameplay review](https://everwild-exploration.vercel.app/review/night-survey.html)

## Run

Use Node.js 24 (or a version supported by Vite 7), npm and a WebGL2 browser.

```sh
npm ci
npm run dev
npm run build
npm run preview
```

Drive with W/Up, brake with S/Down, steer with A/D or Left/Right. C changes camera; move the mouse to look around. ESC pauses and opens the Night Survey notebook. R requests a soft-fade return to the road. The dashboard radio streams a curated selection of stations; browser interaction is required before audio starts. The passenger-seat instant camera opens photo mode, with a local gallery.

Day and night progress over a 30-minute cycle, with gradual dawn and dusk.

An unseeded visit starts a new world. `?seed=your-world` makes it repeatable. Copy directions from a discovered location to share its world and entrance. Clues on remote billboards and county map boards point toward the survey-coded service drives. The structures are intentionally authored once; their addresses are selected deterministically for each seed. Their approaches now range from coastal roads and field axes to town streets, nursery circuits and a drivable highway underpass. Local maps plot the actual branches and exits; shared directions use layout version 3. See [the journey review](docs/qa/DISCOVERY-JOURNEYS.md).

## Implementation

- Three.js WebGL2, Jolt Physics fixed-step vehicle dynamics and streamed terrain with a 121-chunk retention cap.
- Terrain-aware road planning, lake bridges, driveable flyovers, grounded shoulders and barriers.
- Native EZ Tree geometry, instanced botanical undergrowth, pooled grass and distant forest impostors.
- Procedural villages, residential blocks, service yards and licensed offline Building Tools landmark assets.
- Gloomy rain/mist/night lighting, existing-light headlamp scattering, restrained bloom, halation, grain and motion blur. Screen-space ambient occlusion is disabled.
- Continuous combustion AudioWorklet with a muffled exhaust rumble; synthesized wind, rain, thunder, neon and radio-tuning sounds, plus verified-at-curation-time public radio sources.
- Ten remote authored sites, shared billboard atlas, bounded discovery notebook and seed-preserving links.

Source is in `src/`; runtime models, textures and review images are in `public/`. Asset provenance is recorded in [ASSET-CREDITS.md](ASSET-CREDITS.md) and adjacent license files. Runtime dependencies are pinned by `package-lock.json`. Generated builds, local evidence and caches are ignored by Git.

## Checks

```sh
node tests/authored-sites.mjs
node tests/discovery-detours.mjs
node tests/authored-discovery-renderer.mjs
node tests/road-safety.mjs
node tests/lake-bridge-driving.mjs
node tests/scenery-streaming.mjs
node tests/cinematic-clock.mjs
node tests/postprocessing.mjs
node tests/local-lighting.mjs
node tests/light-dust.mjs
node tests/mood-weather.mjs
node tests/storm-budget.mjs
```

Browser capture scripts in `tests/` use Playwright and Chromium; their current paths target the managed development workspace and local preview port 5402. `?qa=1` enables their deterministic inspection controls. Software WebGL captures validate geometry, shaders and placement, not hardware frame rate.

The game is desktop-focused. Buildings are exterior scenery, not explorable interiors. Stations are operated by third parties and can change availability. Local photos and finds stay in the browser profile unless exported/shared.
