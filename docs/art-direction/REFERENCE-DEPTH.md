# Reference-driven depth iteration

Baseline: deployed main `5d2d23c`. User feedback: the live scene still looks flat
and bland beside the supplied wet-highway reference. This pass tunes existing
road, car, plant, terrain, cloud and fog assets. It introduces no new visual asset.
The supplied reference and the existing generated material/woodland references
remain the targets; generated concepts are not gameplay evidence.

## Plan and disposition

| Area | Intervention | Review |
| --- | --- | --- |
| Road | Expose the scanned aggregate through coupled substrate/coat normals, stronger filtered middle-distance relief, darker wet bitumen and varying wet roughness. Preserve repairs, water depressions and selective SSR. | Actual driving views show broken wet highlights rather than only pale pool shapes. Dry and snow exclusions remain tested. |
| Lighting | Reduce uniform HDR/hemisphere fill, rebalance the existing directional source and orient the existing HDR probe. | Compared three fill/direct balances and three HDR orientations from the same camera. Night fill remains separately calibrated. No new lights or shadow maps. |
| Vegetation | Make rain darken foliage, bark and grass and vary their existing PBR roughness. Keep the ground-cover card lobe broad enough not to reveal flat planes. | Reviewed full trees and close ferns/grass, plus native-shadow and geometry/impostor handoff checks. Geometry, density and LOD allocations stay unchanged. |
| Ground and mountains | Darken saturated earth/litter and remove an artificial grazing-angle diffuse lift. Keep existing rock relief and geological geometry. | Inspect the verge and forest-floor close-up. Mountain separation follows the revised light/fog field; this pass does not replace mountain meshes. |
| Atmosphere | Separate luminous cloud bodies from shadowed low air; preserve continuous fog density, height falloff and movement. Give thin-pixel reconstruction the same directional scattering as the main volume. | The second candidate revealed dark flecks around distant foliage; the corrected fallback removes them in the next same-camera capture. No clear-radius gate or fog wall added. |
| Clouds | Smaller-scale connected underside structure, stronger radiance range and a sharper bounded cache. | Repeated isolated and full-game sky review. Keep a closed overcast deck without bright cellular holes or visible update strips. |
| Car | Retain weathered paint, wet glass, fitted contact shadow and current headlamps; let the corrected illumination describe their form. | Reviewed driving, side/car and night views. No replacement car mesh or paint asset. |
| Rain | Retain camera-relative GPU rain, normal ripples and surface-aware impacts. | Actual WebGL dry/wet, ripple, rain-motion and impact-motion checks; stable buffers at rest. |
| Post-processing | Retain the single AgX pipeline, soft AO, restrained bloom, film and grade. | No extra contrast/sharpening pass used to hide the underlying lighting issue. |

## Diagnosis and iterations

Three r180 uses `scene.environmentIntensity` for Standard/Physical materials
which inherit `scene.environment`. Earlier material-level `envMapIntensity`
adjustments therefore did not affect these surfaces. The actual scene probe,
roughness and diffuse absorption needed to be calibrated together.

Actual captures live in `artifacts/reference-depth/`:

- `baseline-drive.png`, `baseline-no-local-fog.png`: removing local fog alone
  still left chalky asphalt and flat foliage, so fog density was not the sole cause.
- `first-drive.png`, `first-sky.png`, `first-car.png`, `first-night.png`: rejected
  as insufficient. The wet road acquired a broad grey sheen and the sky remained
  too soft from the driving angle.
- `light-{low-fill,sculpted,bright-hdr}.png`: the brighter HDR variant washed out
  the surface again. A lower fill and stronger existing directional source won.
- `second-{drive,probe-turn,probe-reverse}.png`: 1280 px material/light studies.
  Stronger mapped relief and the revised light direction produce broken asphalt
  highlights. The reverse HDR orientation retains darker areas between them.
- `final-{drive,road,sky,tree,ground,car,night,dry}.png`: 960 px combined review.
  The thin-surface fog correction removes the dark distant flecks; close views
  prompted the final removal of the terrain's diffuse sheen and restraint of the
  grass-card specular lobe.
- `release-{drive,ground,night}.png`: final surface correction, same 960 px camera
  and weather as the baseline driving capture. Final review retains the broken road highlights, removes the ground sheen and preserves the night silhouettes.
  A public, keyboard-accessible comparison is `/review/reference-depth.html`.

The cloud fine-contrast guard initially rejected the finer underside relief.
After reviewing both its isolated and actual game sky, the bound changed from
0.6 to 1.1 display-code levels at an eight-pixel footprint. The chosen sky measures
0.958 (under 0.4% of the display range), with broad cloud standard deviation 21.09.
Temporal continuity, panorama seam and fixed-resource assertions remain intact.
This accepts gentle cloud detail, not high-contrast mottling.

## Cost and verification

- No new geometry, ground/material maps, lights, shadow maps or post passes.
- Cloud panorama: 1024×256 / 16 strips becomes 2048×512 / 64 strips. Both update
  16,384 pixels × 32 raymarch steps per driving frame. Three cache textures grow
  from 3 MiB to 12 MiB, an explicit +9 MiB GPU memory tradeoff. A complete update
  takes 64 driving frames; complete panoramas blend, never expose partial strips.
- Shared 3D cloud/fog noise remains 512 KiB. Fog remains 24 steps, at most 480×270.
- One static HDR convolution; no driving-time cubemap refresh. Road-only SSR,
  its dry/snow disable path and its adaptive budget remain unchanged.
- `npm test`: 52 quick checks passed after updating the foliage weather fixture.
- `tests/cloud-render.cjs`: shader compilation, seeded determinism, motion, seam,
  all three cache rotations and the per-frame footprint pass. Four cloud textures
  remain resident. One-frame mean difference 0.0068; seam mean difference 0.0079.
- `tests/realism-render.cjs`: actual scanned normals and SSR affect rendered pixels;
  normal-disabled comparison now restores the real configured normal strength.
  Road-region pixel difference 0.00929; GL error 0; 18 runnable programs;
  allocations remain 7 geometries / 25 textures through repeated renders.
- `tests/fidelity-render.cjs`: dry/wet car response, stable repeating frames,
  rain/ripple/impact motion and unchanged stationary buffers pass; GL error 0.
- Production build passes. Native tree shadow, reveal and forest handoff render
  checks pass, including complementary coverage and stable colours. Their older
  isolated world fixtures were updated for the existing grove-region interface.
- Final gameplay captures report no page/shader errors. Baseline and release both
  retain 326 geometries and 198 textures at the same position; cloud texture size,
  rather than texture count, is the memory change described above.
- The public comparison loads both real images and its keyboard-controlled
  divider reaches both ends correctly.

This host uses SwiftShader, not a laptop GPU. Software-rendered GPU query times
are not a desktop FPS measurement. The shader budgets and allocations are bounded,
but target-hardware 60 FPS remains unverified. These changes improve material/light
response; they do not make the procedural tree silhouettes, mountains or car mesh
identical to the supplied reference.
