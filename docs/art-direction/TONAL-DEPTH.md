# Restrained tonal depth

Baseline: live/main `ecedff6`. The user likes the current direction and asks for
a little more depth or contrast, plus an assessment against the supplied rainy
highway reference. This pass adjusts existing effects only; no new asset is made.

## Comparison and choice

`tools/capture-reference-depth.cjs` freezes the seed, camera and weather for
actual game captures. The QA-only `reviewTone` hook allows scalar comparisons
without changing geometry, illumination, exposure or fog between renders.

- `tone-study-drive.png`: existing live grade, AO strength 0.55.
- `tone-study-soft-contrast.png`: contrast 1.106, AO 0.55.
- `tone-study-local-depth.png`: contrast 1.106, AO 0.65; selected direction.
- `tone-study-strong-contrast.png`: contrast 1.15, AO 0.65; rejected because it
  closes the dark foliage without enough improvement in spatial separation.

The production settings add up to 0.035 contrast and 0.10 contact-occlusion
strength in daylight. Both additions fade continuously to zero at night. The
existing 2.5-second temporal smoothing also applies to contact shading, avoiding
a sudden change when the climate or time changes. Night retains the original
contrast and 0.55 occlusion. Exposure, bloom, fog, materials and lighting stay
at the approved baseline values.

## Remaining reference gaps, in priority order

1. **Foliage silhouettes and arrangement.** Tree crowns still have repeated
   clumps and cone-like pads. More asymmetrical branching, fine leaf sprays and
   varied understorey heights would improve the outline and depth more than
   increasing density or darkening the whole scene again.
2. **Mountain forms.** Broad, continuous slopes need stronger overlap between
   distinct ridges, saddles and exposed rock faces. Fog already separates depth;
   geometry needs to provide more readable planes beneath it.
3. **Water distribution on the road.** The current relief and reflections work,
   but puddles remain isolated shapes. The reference has thinner connected
   water films, runoff, wheel tracks and irregular aggregate edges.
4. **Car close-ups and local reflection accuracy.** Fine vehicle details and
   the static HDR fallback are still more apparent close up. Lower priority
   than the tree and mountain silhouettes from the normal driving camera.

These are follow-up interventions, not claims of completion in this small pass.
Each geometry/material pass should retain the reference-first asset workflow,
capture the same scene before and after, and measure streaming and GPU budgets.

## Validation

- Post-processing checks cover bounded targets, readable night settings,
  continuous dusk transitions, time smoothing, pause behavior and pass order.
- Photography checks cover optical framing, export caps and repeated target reuse.
- AO still uses the same 12 samples and two half-resolution targets; no new
  render passes, texture maps, geometry or lighting resources are introduced.
- Capture reports and images are under `artifacts/reference-depth/`. The
  comparison at `/review/tonal-depth.html` uses actual gameplay, not a concept.
- Final `tone-final-{drive,sky,night}.png` captures report no rendering errors.
  The driving scene retains 326 geometries and 198 textures, identical to the
  baseline, along with the same pass order and AO samples, targets and bytes.
  Daytime contrast is 1.105806 with AO 0.65; night returns to the prior grade.
- The comparison page's images decode and its divider responds in Chromium.
- The validation host uses SwiftShader. Resource invariance is verified;
  hardware frame rate is not measured by these captures.
