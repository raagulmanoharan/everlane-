# Mere City — isolated WebGPU renderer study

This is a **prototype**, not the live game or a finished photorealistic district. Read the [plan](../../docs/plans/webgpu-sector/PLAN.md) and [results](../../docs/plans/webgpu-sector/RESULTS.md). Three.js r187 is pinned here; the production game keeps r180.

## Run locally

From the repository root, install the root dependencies with `npm ci`, then:

```sh
npm ci --prefix experiments/webgpu-sector
npm run validate --prefix experiments/webgpu-sector
npm run dev --prefix experiments/webgpu-sector
```

Open the localhost address Vite prints in a desktop browser with WebGPU. WebGL fallback is explicitly rejected. Browser support and hardware are not implied by the software-adapter test.

W/Up drives, S/Down reverses, A/D or Left/Right steers, Space is the handbrake. C switches the original cockpit/chase rig. Click for pointer-lock mouse look; Escape releases it. Backspace resets the local test car. 1–4 select diagnostic cameras (these are not driving evidence); N changes day/dusk; G, R and V toggle indirect lighting, screen-space reflections and volumetric mist. The slice has finite edges; it is not an open-world release.

## Build and reproduce captures

```sh
npm run build --prefix experiments/webgpu-sector
python -m http.server 5263 --directory artifacts/webgpu-sector/dist
node experiments/webgpu-sector/final-captures.cjs
```

The capture helper uses the environment's existing Playwright installation and Chromium/SwiftShader paths, which must be changed on another machine. It runs actual browser key events and production Jolt input, then captures the presented WebGPU canvas after queue completion. `capture.json` records adapter, effects, poses, errors, geometry/resource counts and the limited driving check. It does not claim an entire destination journey or hardware FPS.

Build output includes only the asset files this experiment uses. It does not copy the county. The initial root Vite server supplies existing assets from `public/assets`; the standalone packaging step copies those exact admitted files. No game save keys, photographs, radio, controller pairing or streaming state are accessed.

## Extraction and preservation

`sector.json` is the committed finite snapshot. Re-extraction requires the original candidate atlas at `artifacts/pattern-language-pilots-2026-11-05/pilot-design-r2/atlas`; it deliberately fails if missing. The original pilot recipe is `tools/world/prepare-pattern-pilots.mjs`. Do not silently substitute production atlas data. Frozen parcels, civic layout and road/ground sampling come from that candidate, not a new city generator.

Geometry comes from the original building/civic/EZ Tree sources. GLSL hooks are not used: materials are explicitly converted or authored as nodes. Existing car geometry, Jolt vehicle input and driving cameras are reused, but animated wheels, driver body, weather-glass/wipers, mirrors, radio and photography have **not** been ported.

Photographed masonry and concrete maps are CC0 Poly Haven assets; exact URLs and SHA-256 hashes are in `assets/manifest.json`. Existing road HDR/material, botanical assets and user-provided sedan keep their repository provenance. `concept-only.png` is generated reference artwork, never gameplay evidence.

Do not merge or deploy this experiment. Branch-specific Vercel Git deployment is disabled.
