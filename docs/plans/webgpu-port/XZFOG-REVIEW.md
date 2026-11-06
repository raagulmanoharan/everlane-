# Player-centred horizontal fog in native WebGPU

The [XZFog idea requested by the user](https://discourse.threejs.org/t/xzfog-horizontal-distance-fog-for-three-js-top-down-isometric-games/87619) is implemented as a native horizontal visibility layer, combined with the existing moving, lit, height-dependent air. It is not installed as a WebGL material patcher. This is a bounded candidate on `feature/webgpu-full-port`, starting at `7e5a235775fc6d755ecd3d722a5bc8c7a7a2151c`. A fresh fetch still shows main at `9c3e639d6a157f8b3a5051f06b19e5a581987283`; the working branch was 34 commits ahead and zero behind. The clean baseline was preserved at `/workspace/everwild-xzfog-baseline`. No merge, deployment, world rebake or destination changes.

## Source evaluation

Read both posts in topic 87619: red-reddington's introduction/API/snippet dated 20 October 2025, and the 6 November 2025 correction describing an initially invisible ground mesh and subsequent patching improvements. The author describes XZFog as measuring `length(worldPosition.xz - playerPosition.xz)` and states MIT licensing. It supports colour or alpha fading and patches/clones WebGL materials through `onBeforeCompile`.

The linked CodePen JavaScript endpoint returned **HTTP 403**. The full patcher was not reviewed or copied. The implementation here is an independent native TSL expression of the documented horizontal-distance idea, with a source citation. No new package or third-party class/assets are shipped. The external demo's access failure is separate from application validation.

The post describes a visibility metric, not a volumetric mist generator. Horizontal distance is useful for consistent player-centred visibility when camera height changes. It cannot by itself create rolling banks, light scattering, terrain-aware density or remove streaming stalls. Also, the post's description of stock Three.js fog is imprecise: legacy fog uses view-space depth; this game's previous custom field used Euclidean range. The comparison here concerns this game's actual custom implementation.

## Implementation and ownership

| Part | Change |
| --- | --- |
| Distance field | `src/xz-fog.js` and `src/render/xz-fog-nodes.js` define the shared profile and native GPU expression. Distance ignores height and uses the interpolated car position. |
| Fade | A continuous exponential profile starts at zero distance. No empty inner radius, alpha disappearance, near/far step, or opaque cylindrical wall. The local span approaches 310 m smoothly, while a gentle long-range haze continues beyond it. |
| Layer balance | 16% of the nominal local extinction is assigned to horizontal visibility; 84% remains in the existing height/noise/light volume. This avoids stacking two complete fog systems. In a uniform ground-level medium the split preserves the original optical depth; real banks still vary with height/noise. |
| Surface path | `src/atmosphere.js` uses one `scene.fogNode` and shared live uniforms. No scene traversal, cloned materials, per-material update arrays or GLSL patching. Distant mountain colour uses height above the local ground reference, not camera height. |
| Anchor | `src/main.js` updates one existing-size `Vector2` from the car's interpolated position before main/mirror rendering. Photos retain that frozen player anchor. Invalid coordinates do not corrupt it. The QA fog-density control also calls the normal volume update so it cannot bypass the extinction split. |
| Local volume | `src/volumetric-fog.js` reduces the overlapping extinction and reports the horizontal policy. Existing drifting density, depth clipping, lamp locations, shadows, bilateral reconstruction and photo target limits remain. |
| Mirror/direct fallback | Retains analytical height fog, with the same reduced local share and the same XZ layer. The main post volume still owns local air only once. |

The ordinary layer changes smoothly under camera movement, but the **entire atmospheric image is not height-invariant**: physical local mist, perspective, lighting and occlusion still respond to the actual viewing ray. That is intentional for driving views. Alpha mode is not used; roads and foliage retain depth/occlusion rather than disappearing as transparent meshes.

No extra texture, geometry pass, render target, shadow map or draw is introduced. The existing volume keeps 24 ray intervals, six practical lights, two draws, quarter-size targets capped at 480 × 270 and shared seeded noise. The new distance expression adds fragment arithmetic and one constant-size anchor update; no zero-cost or hardware-FPS claim is made.

## Evidence and acceptance

[Open the before/after review](evidence/xzfog/index.html). Actual gameplay captures use native cockpit and third-person cameras at the same lighthouse approach, fixed nonwinter weather and identical frozen pilot atlas. They are stationary QA placements, **not completed drives**. Generated art direction is labelled separately.

Before, native chase camera:

![Actual native chase baseline](evidence/xzfog/before-chase.png)

After, the same camera and scene:

![Actual native chase with horizontal visibility](evidence/xzfog/after-chase.png)

Both cockpit and chase pairs match camera pose/FOV, car position, weather, headlamp state, site, atlas, chunks, sampled tree genomes and all **4,676 near-grass roots**. The existing fog target dimensions/bytes, ray intervals, light capacity and draws match. All four captures report unchanged source/tool hashes, no recovery and no reported shader/GPU errors. See the [comparison receipt](evidence/xzfog/comparison.json).

Visual review: the difference at driving height is modest, as expected from rebalancing the existing fog rather than adding another full layer. Road contrast remains readable, mountains retain their dark silhouette, and neither reviewed angle introduces a hard circular edge or a green cast. The elevated-camera numerical diagnostic supplies the stronger evidence for height-independent horizontal visibility. These images do **not** establish that every road boundary is solved: moving-camera transitions still need hardware inspection. Broad smooth terrain, coarse clouds and sparse distant detail remain realism limits untouched by this change.

The production XZ node was read back from a floating-point native WebGPU target at 1,024 samples. Maximum CPU/GPU transmission error was `2.01e-7`; height and translation differences were zero in the sampled cases, including an anchor at `(64000, -49000)`. This verifies the shader's distance rule, not every world coordinate or device.

Seven native diagnostic renders succeed: numerical gate, dusk, elevated camera, blue night, later moving-mist phase, direct/mirror fallback and photography composition. These use simple known primitives and the actual fog/post nodes, not a staged game location. Two mist times establish a changed rendered field, not temporal smoothness or frame pacing. No reported shader/GPU errors occur in the diagnostic.

Five targeted CPU checks pass: `xz-fog`, `volumetric-fog`, `county-silhouettes`, `postprocessing`, `photography`. They cover continuity, height/translation invariance, uniform-medium extinction balance, shared material identity, pass/target limits, ownership/disposal and photography contracts. The XZ test is registered for the next full quick run (112); this is not a new full-suite run. Both builds pass with the existing bundle-size/Jolt warnings.

Only software SwiftShader is available. Hardware performance, full rendered journeys in both directions, long streaming trips and the wider realism gates remain open. Geometry, materials, foliage layout, saved photos, discoveries, radio and ordinary driving controls are unchanged. This fog adaptation does not close WG28 or authorize WG29 expansion.

External radio is disabled by the offline capture harness; these captures do not qualify station availability. The CodePen HTTP 403 is a separate source-access limitation, not a game defect. The review gallery's images and all three sliders pass at a 390 × 844 phone viewport, with no horizontal overflow or failed image requests.
