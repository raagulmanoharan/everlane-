# Storm break in Mere County

[View the gameplay gallery and compare the two builds](storm-break/README.md)

Open `/?route=storm-break&view=chase` on the game server for the highway view under a break in the clouds. Press C to see the same light from the cabin.

## Visual plan

1. Place the car lower in the image so the road, sky and next bend stay readable. Pull back gradually at speed and preserve the original cockpit eye and manual look.
2. Carry light from the sky onto standing water, the scanned aggregate and the car. Preserve night lighting, rain, snow and the deserted wet climate.
3. Give the road a human scale with timber poles, reflector lenses, legible lane spacing and a licence plate. Use the existing atlas for every direction of travel and turn.
4. Test visibility and streaming separately. Verify terrain seams, grass placement, Jolt control and real frames before accepting a change.

## Concept

[ImageGen visual target](references/mere-storm-break-concept.webp)

The reference guided composition and lighting. Its suspension bridge, interchange and landscape are imagined. The shipped geographical release and original weathered sedan are retained.

## What changed

The first iteration made wet aggregate visible, but washed distant hills in orange. Limiting sunlight in the fog pass separately from direct illumination restored cool distant layers. A shared upper hemisphere from Poly Haven supplies fine cloud shapes. The existing wind-driven cloud field, sun vector, rain, mist and lightning still modulate the result. Both sky and water sample the same direction. The photograph is fixed in azimuth, so this is an approximation of an evolving cloud deck.

The sedan keeps its supplied rust, trim, normal and material maps. The body material applies an ochre tint to light exterior paint, with a separate wet coat. A small mipmapped diffuser resolves pairs of tail lamp reflectors. The parked camera rests a little to the left in open spaces. It centres when driving or near structures and looks through turns from the simulated steering angle. High-speed input and steering slew taper above 21 m/s. Jolt still simulates grip, braking, suspension and contact.

The utility pole is an offline Blender asset. It is baked with local vertices, colours and triangles. Hardware and three spans of cable share a single mesh for each eligible road tile. The existing 64 m pole spacing, setbacks and deterministic placement are retained. See [credits and rebuild instructions](../../ASSET-CREDITS.md).

## Driving the network

Press Escape, choose **Places**, and open **County map**. Click a road or use the arrow keys and Enter to select the map centre. The planner snaps the start and destination to the road geometry, includes partial distances, and checks tangent continuity through intersections. It uses a TinyQueue priority queue indexed by directed road sections. The route follows the stored curves, including ramps and highway segments. The planner is built only on first use. Reopening the map recalculates the route from the car.

The route is a planning aid on the paused map. It does not drive the car or show a moving GPS overlay. It uses the existing 25,776 graph edges. The map pin has no elevation, so a click directly on a stacked crossing can select either road. Zoom and click a little along the desired road to disambiguate.

Dashes follow road distance with a four-metre painted length in each twelve-metre cycle. Lane paint is clipped to the local grade, pavement boundaries and junction exclusions. Two-way routes use double centre lines on bridges and tight bends. Physical road topology, saved coordinates and terrain collision data remain unchanged.

## Gameplay evidence

These are the native Three.js WebGPU scene render targets from Chromium, captured after postprocessing. They exclude the HTML interface. The earlier frames are from `8fcc135`. Both runs used a 960 × 540 viewport, the same county release, a stationary car at (−19.16, 43.11, 180.00), and the opening weather. The chase mount changed. The cockpit eye stayed fixed. The comparison frames were taken during development before the final changes to nearby-wall handling, streaming and paused camera damping.

| View | Earlier frame | New frame |
| --- | --- | --- |
| Chase | [Before](storm-break/before-third-person.webp) | [Storm break](storm-break/after-third-person.webp) |
| Cockpit | [Before](storm-break/before-cockpit.webp) | [Storm break](storm-break/after-cockpit.webp) |

[After dark](storm-break/after-night.webp) · [County map with a plotted drive](storm-break/map.webp)

### Work submitted in the sampled frames

| View | Earlier triangles | New triangles | Earlier draws | New draws |
| --- | ---: | ---: | ---: | ---: |
| Chase | 2,336,872 | 1,962,359 | 405 | 520 |
| Cockpit | 4,884,519 | 3,427,466 | 567 | 720 |

The county kept all 314,638 loaded grass roots in the sampled scene. Each tile now has four independently culled patches with a shared tuft and material. Each distant mountain grid uses disjoint index ranges in the same vertex buffers. This trades more draw calls for fewer submitted triangles. The cost on a CPU-bound browser may differ from that on a GPU-bound one. These are single-frame counters. Mirrors refresh on a cadence, so counts vary. The available WebGPU adapter was SwiftShader. Hardware FPS, sustained GPU time and a real-device 60 FPS target remain unverified.

### Streaming

The [recorded summaries](storm-break-streaming.json) cover 4,386 updates on the same 600 m town probe using Jolt. The probe paces the simulation and measures world preparation independently of rendering. Run from an installed checkout with Chromium and the project's Playwright harness available.

```sh
PROFILE_PROJECT="$PWD" PROFILE_SCENARIO=town PROFILE_PHYSICS=1 \
PROFILE_DISTANCE=600 PROFILE_DRAIN_UPDATES=300 PROFILE_PACE_HZ=60 \
PROFILE_OUTPUT=/tmp/everwild-town node tools/profile-county-streaming.cjs town
```

| Metric | Original | First iteration | With terrain reuse |
| --- | ---: | ---: | ---: |
| Total time in world updates | 19.50 s | 19.42 s | 16.70 s |
| Total distant terrain work | 2.70 s | 2.61 s | 0.49 s |
| Median update | 5.0 ms | 5.0 ms | 4.3 ms |
| 95th percentile | 8.2 ms | 8.4 ms | 7.8 ms |
| 99th percentile | 13.0 ms | 13.5 ms | 13.0 ms |
| Longest update | 83.7 ms | 55.8 ms | 81.4 ms |
| Above 16 ms | 21 | 25 | 21 |
| Above 50 ms | 5 | 2 | 4 |
| Queues empty after 300 drain updates | No | No | Yes |

All three runs passed continuous driving, road coverage and detailed terrain coverage. No near-ground samples were missing. The first change alone left the distant builder behind. Reusing unchanged samples between neighbouring terrain grids reduced new samples for a 256 m shift along one axis from 16,641 to 2,064. River fitting, neighbour-dependent shading and normals are rebuilt for every grid. Tests compare every resulting attribute and index against a cold build. The worst spikes are still visible. One run per version is too little to characterize their frequency reliably.

## Verification

[Final chase camera, 1280 × 720](storm-break/final-third-person.webp) · [Final cockpit, 1280 × 720](storm-break/final-cockpit.webp)

The final readback at 1280 × 720 with `?qa=1&route=storm-break&view=chase` returned the same submitted triangle and draw counts as the 960 × 540 iteration in both views. The map's keyboard, pointer, drag and clear actions were checked in Chromium. The comparison uses direct renderer readback, with no generated background composited onto the game frames.

- `npm run build`, `npm run build:game` and `node tests/game-build.mjs` passed.
- `npm run test:world` passed all 11 checks. All ten checks from the county script were exercised across the regression suite and individual driving runs.
- The first `npm test` run passed 183 of 186 checks. The missing showers output directory, grass residency anchor and camera clearance were corrected. Their focused reruns passed, along with new tests for highway steering, county routing, terrain sector coverage and grass patch reuse. The full quick suite was not repeated after these fixes.
- Two additional standalone legacy tests also failed on the original branch. `tests/procedural-buildings.mjs` asserts a lane grading tolerance and `tests/housing.mjs` lacks a linear gradient in its canvas mock. Those issues remain open.
