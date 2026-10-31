# Everwild

An enclosed-cockpit driving game for the browser: the supplied weathered car with cockpit and third-person views, streamed countryside, procedural roadside buildings, changing weather, working mirrors and instruments, and mobile landscape controls.

## Run

Requires Node.js 20.19+ or 22.12+ and a WebGL 2 browser.

```sh
npm ci
npm run dev
npm run build
```

The game opens directly into the driver seat. Use W/Up to accelerate, S/Down to brake, A/D or Left/Right to steer, and drag to look around. R resets the vehicle onto the current road; C switches between cockpit and third-person views; M toggles the locally synthesized dashboard radio. Mobile controls are onscreen. Portrait screens rotate the game view into landscape; the fullscreen control also requests orientation lock where the browser supports it.

## World and reusable components

- Three.js rendering, Rapier fixed-step vehicle collision/physics, textured terrain and weather-linked materials.
- The supplied dirty-car model with its actual textured interior and full exterior, animated steering/wipers, live mirrors, functional instruments/radio and weathered glass. Wheels use physical steering, rotation and suspension telemetry.
- Alea-seeded C2-smooth road curves shared by terrain, asphalt, collision and roadside placement.
- EZ-Tree oak GLBs and matching distant impostors; three-dimensional oaks and pines are instanced throughout the visible corridor, with seasonal leaf retention, coherent gusts and gradual detail transitions.
- Gradually blended countryside, abandoned villages and mountain roads. Village clusters contain cottages, closed shops and barns; sparse rural stops appear outside them.
- Independently generated roadside walls, open stretches and corrugated guardrails, with matching collision and driveway openings.
- A HexGL MIT audio-manager adaptation with locally synthesized engine, wind and rain loops, unlocked by the first interaction.
- 81 prepared terrain chunks with a temporary retention cap of 121, a coarse distant landscape and bounded procedural caches.
- Seeded regional weather fronts with gradual rain, mist, cloud and light transitions, plus fog, HDR bloom, soft halos, fine film grain and automatic warm headlight beams.

`npm run assets:trees` reproduces the oak export pipeline. Start a development server on port 5174 first, or set `TREE_LAB_URL`. The exporter needs Playwright and Chromium, configurable through `PLAYWRIGHT_PATH` and `CHROMIUM_PATH`. Set `TREE_OUTPUT_DIR` to export without replacing approved assets.

## Verification

```sh
node tests/route-generation.mjs
node tests/procedural-buildings.mjs
node tests/physics-regression.mjs
node tests/climate-generation.mjs
node tests/postprocessing.mjs
node tests/regions.mjs
node tests/places-generation.mjs
node tests/driving-cameras.mjs
node tests/scenery-streaming.mjs
node tests/vegetation-assets.mjs
```

Browser interaction and visual checks are in `tests/*.cjs`; they require Playwright and Chromium. Add `?qa=1` only for deterministic QA hooks. Evidence and captures are in `artifacts/` and `public/review/`.

## Scope and credits

The route grades the terrain around a constrained, repeatable spline; it does not yet search for paths around mapped water or form hairpin loops. Buildings have scenery interiors that cannot be entered. Long-distance floating-origin rebasing remains future work. Screen-space ambient occlusion and dynamic shadows are disabled on coarse-pointer mobile devices; software-browser checks do not establish real-phone frame rates.

See [asset credits](ASSET-CREDITS.md), [library research](docs/REFERENCE-LIBRARIES.md), [road generation](docs/ROUTE-GENERATION.md), [procedural buildings](docs/PROCEDURAL-BUILDINGS.md), and [the scenery fidelity iteration](docs/SCENERY-FIDELITY.md). The repositories and Slow Roads author articles were studied directly; Slow Roads source/assets and infinite-cars GPL source are not included.
