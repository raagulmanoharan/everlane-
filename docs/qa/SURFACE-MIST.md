# Ground-hugging surface mist

Concept reference: `artifacts/surface-fog-reference.png`, generated before implementation (original `exec-b5be986b-f7d2-4328-b4d0-c7f1b5a33c75.png`). It establishes low drifting bands that soften coarse terrain while leaving tree crowns and the near road readable. The concept is not gameplay.

The existing shared fog shader now has an optional low surface layer. Terrain supplies its fragment height; native trees, understory and grass supply their transformed root height; distant tree cards supply their world root. A three-metre exponential layer follows these local ground references. This is an analytic approximation using the terminal surface/root, not a full volumetric terrain ray march.

Two low-frequency sine fields move with the existing atmosphere drift, breaking the layer into soft banks. Surface extinction fades in over 10–55 metres, is capped to retain detail, and falls off above plant bases. The car and sky keep their existing air fog. Road paint participates with the road so markings do not float above its veil. The earlier air-fog correction remains intact.

The feature adds one ground-height varying and a small amount of shader arithmetic to participating materials. Root-height extraction uses transform translation columns rather than another full matrix multiplication. No terrain queries, new height map, fog mesh, particle buffer, texture, render target or render pass is introduced. Hardware frame rate has not been benchmarked.

The GPU probe in `tests/mist-shaders.cjs` measures equal results at the terrain surface, native roots, batched roots and custom tree-card roots. It checks that the crown contribution falls below 35% of the ground contribution, and that the immediate driving space is unchanged. Existing continuity, camera-transform and drifting-air checks remain active. The controlled ground test added about 21/255 blue-channel intensity; the crown test added less than 1/255.

Run `GAME_URL=http://127.0.0.1:5402 node tests/mist-shaders.cjs` against the development server. Run `FOG_PREFIX=surface-fog SURFACE_COMPARE=1 node tools/check-fog-game.cjs` against the production preview on port 5403. Matched actual gameplay captures are `artifacts/surface-fog-{drive,slopes}.png` and their `-off.png` controls. QA toggle: `__everwild.surfaceFog(false/true)`. The shared uniform uses the same object-identity approach as drifting fog, so all material paths change together.

## Streaming visibility revision

The later visibility pass strengthens the existing mist without changing its cool grey palette. A continuous, bounded bank rises beyond the first 30 metres and veils the 150–260 metre detail-streaming interval. Its contribution decays above the camera so elevated mountain silhouettes retain separation. It follows the same slow wind drift as the other air layers. Surface mist strength rises from .018 to .022, with its near-road clearance and height falloff retained.

Terrain, trees and other fogged objects use the same bank; the existing coverage fade remains separate. At 250 metres the controlled GPU probe now approaches over 92% of its distant fog colour, while a 50-metre sample remains below 25%. The probe also verifies cool colour, continuity, matching standard/custom/batched shader paths, drifting banks and visible high ridges. The change adds shader arithmetic only: no additional fog pass, texture, particle system or shadow map. No hardware frame-rate improvement is claimed.

Matched actual game views are `artifacts/mist-before-drive.png` and `artifacts/mist-after-drive.png`; the road and car remain readable while the distant tree line is substantially obscured. This adjusts existing atmosphere and follows the user's supplied highway/mist references rather than adding a new visual asset.

## Continuous precipitation

Rain and snow no longer switch at an integer season boundary. A continuous winter weight is damped over 12 seconds, precipitation intensity over 6 seconds, and the two fields crossfade. This weight also drives foliage and ground snow coverage. Rain audio and storm charge use the rendered rain intensity instead of abruptly turning off when the season label changes.

The existing 2,400 flakes and 2,400 line drops retain fixed buffers. A second 28.8 KB position array preserves their separate fall speeds during mixed weather. Particle opacity changes smoothly rather than inserting a block of flakes. The two existing draw calls overlap during transitions; no new particle mesh or material is created. Explicit QA weather snapshots remain immediate, while normal driving and weather evolution use the gradual transitions.

`tests/precipitation-transitions.mjs` exercises the real Environment class at season entry/exit and wrap boundaries, abrupt regional moves, wet-front onset, independent falling speeds, audio continuity and buffer reuse. It is included in `npm test`. Existing climate continuity, storm budgets, wind movement and particle disposal checks remain active.

## Visible wind-driven mist

The earlier kilometre-scale drift was effectively static during a short stop.
The shared atmosphere shader now adds smaller, irregular banks using two octaves
of world-space value noise. Quintic interpolation keeps density and its slope
continuous. Both octaves move with the same wind, with a slow, continuous gust
offset; they do not reset, fade in and out together, or follow the camera.

Mid-distance air mist and the ground layer reuse this field. This replaces the
ground layer's two regular sine bands. Nearby driving space stays clear, and
the dense distant streaming veil stays independent: a passing gap in a wisp
cannot expose the loading boundary. Colours, mountain height falloff, weather
timing and the number of render passes are unchanged.

There are no new assets, dependencies, textures, render targets, particle systems
or per-frame scene allocations. CPU animation still updates two shared numbers.
There is extra fragment-shader arithmetic for the two noise samples; this is an
analytic fog approximation, not ray-marched volumetric fog. Hardware FPS has not
been measured in the software-rendered review environment.

The real WebGL probe now checks a parked view over six seconds at seven spatial
positions. Density must increase in some positions and decrease in others by
more than 1/255, while a 1/60-second step stays below 1/255. Existing shared shader,
neutral colour, smooth distance rolloff, streaming coverage and height tests pass.

`GAME_URL=http://127.0.0.1:5421 node tools/check-moving-mist.cjs` captures actual
gameplay at 0, 6 and 12 seconds with weather, camera, vegetation and film grain
frozen. The QA-only `mistFrame(seconds)` hook advances fog alone. Road and slope
captures and draw-call/geometry/texture counts are saved under
`artifacts/moving-mist/`; the script checks that those resource counts stay fixed.
These are gameplay captures, not generated visual references.

## Layered distance instead of an opaque fog wall

The earlier streaming veil approached the final fog colour by 250 metres, and
dense ground fog then kept accumulating along the entire ray to distant mountains.
That made separate ridges converge on the same pale silhouette. This revision
supersedes that near-opaque target while retaining moving mist and the independent
150–260 metre coverage dissolve.

Dense valley air now has a smoothly bounded effective path of 320 metres; its
height integral and wind sample both use that same section of the ray. A thinner
aerial haze continues accumulating over kilometres. The intermediate bank has a
broader, lower-density falloff, with no cutoff plane. Shadowed valley mist blends
from a slightly darker neutral grey toward the distant sky colour. Nearby road
contrast, shared tree/terrain shading and soft wind advection are preserved.

The WebGL probe now checks four mountain surfaces along the same apparent slope,
from 900 to 12,000 metres. Each successive ridge must gain haze while retaining
contrast; 250-metre extinction must no longer saturate. This also catches a subtle
failure where bounding ray length but integrating the mountain's full height
would make fog decrease along a receding uphill ray. Camera-transform, ground/root,
cool-colour, moving-mist and streaming-dissolve checks remain active.
The same probe run against the previous shader fails the new opaque-wall check;
before/after measurements are recorded in `layered-fog-verification.json`.

Matched before captures are `artifacts/layered-fog/before-{road,slopes}.png`;
after captures use `artifacts/moving-mist/{road,slopes}-{0,6,12}.png` from the same
stationary game review. The adjustment changes shader arithmetic only, with no
new assets, noise samples, render passes, lights or streaming allocations.

## Remove the camera-height shelf

The low layer previously treated the destination surface's elevation as the
ground beneath the viewer too. On a rising rock face, this made mist strongest
in a horizontal strip at camera height. Changing overall fog density could not
remove that artifact.

The viewer now supplies its own local ground reference, sampled once per game
render from the existing cached terrain triangles. Surface and plant-root
references still supply the far end. The layer broadens from 3 to 4.5 metres,
and smooth exponential saturation replaces the 110-metre path cap and .9
optical-depth clamp. It overlaps the existing valley mist and fades gradually
into aerial haze; no fog mesh or cutoff plane is added. Wind motion, neutral
colour, the darker mountain layers and independent streaming dissolve remain.

The new WebGL regression samples a rock face from 24 metres below to 24 metres
above eye height. Previously its added mist peaked at 11/255 near eye height
versus 2/255 at either end. It now ranges from 3–5/255 with no eye-height peak.
Native, batched and imposter roots still agree, and nearby driving space stays
clear. `fog-boundary-verification.json` records the measured before/after data.

Actual matched gameplay captures cover the forward road and flyover cutting:
`artifacts/fog-boundary/{before,after}-{drive,flyover}-{on,off}.png`.
Repeat with `GAME_URL=http://127.0.0.1:5421 FOG_PREFIX=review node tools/check-fog-boundary.cjs`.
The change adds one cached CPU ground query per game render and shader
arithmetic, without additional draw calls, textures or render targets.
Hardware frame time has not been measured.
