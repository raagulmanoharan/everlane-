# Pattern-language pilots — implementation record

Work is isolated on `feature/pattern-language-pilots-2026-11-05`. No merge, deployment or active-atlas selection has occurred. The production pointer remains `/world/mere-v2`.

The proposal came from `caf086c8f8742957e17d3fbfbfca346d84c99136`; its stated baseline was `9c3e639d6a157f8b3a5051f06b19e5a581987283`. The actual starting checkout was `d3911b66827fcc56893a43a5b660c936f849cf30`, containing later visual work. That work was preserved, with a recovery branch and file/appearance/save baselines. The original proposal files are unchanged. Fresh observations and implementation status are recorded separately.

A01–A17 are implemented and have passed their recorded, bounded technical checks. **A18 remains open** for an unfamiliar player. This is pilot engineering completion, not a claim of perfect visual fidelity or exhaustive county drivability.

[Open the phone-friendly review](https://everwild-pilot-review.vercel.app) or [the local before/after viewer](evidence/review.html). A portable single-file HTML viewer and ZIP archive are also available under `artifacts/pattern-language-pilots-2026-11-05/pilot-review.*`. All ten embedded images and both keyboard-operable comparison sliders passed the browser report check.

## What changed

- Candidate bakes write outside `public`, validate a complete output, seal source/input/output hashes, and support immutable selection plus exact rollback. No real candidate was activated. Publication/rollback safety was exercised in an isolated test directory.
- A parcel registry retains all existing identities and appearance inputs. Two explicitly selected Mere City parcels keep their IDs and original appearance seeds while changing placement/massing. All other 33,375 parcel records remain identical.
- Selected destinations rebuild at their frozen address with their journeys, foundations and dependent clues. Eleven untouched destination records and all county road/terrain buffers remain unchanged in this pilot.
- Mere City now has one shared pedestrian court, municipal frontage, a closed cafe facing the court, connected shelter, off-lane visitor bays, two pedestrian links and a separate rear service yard. The service lane supports arrival, a full stop and reverse-out; it is not a second public through-road.
- North Meridian keeps its dome, instrumentation hall and frozen address. Reception and visitor parking are on the primary route; the existing hall/perimeter drive is a separate optional service circuit. A staff walk crosses the court to a normal-scale side entrance under shelter.
- Small details follow use: roof runoff and drains, a rear loading edge and grounded door landing, closed notices, limited dirt/rubble at protected margins and existing volumetric plants in soil. Vehicle corridors, doors and photo bays remain clear. No generic clutter pass was applied to the rest of the county.
- Practical fixtures use the existing fixed light pools. The only new print is a lazy, kit-owned 512×96 café label; other geometry, materials and plants reuse the existing kit. Court pavement partitioning is baked offline rather than clipped when the chunk streams.

## Changed files and ownership

| Area | Main files | Scope |
| --- | --- | --- |
| Recovery and safe baking | `tools/world/record-pilot-baseline.mjs`, `candidate-paths.mjs`, `candidate-atlas.mjs`, `src/county-release.js` | Separate output, hash validation, reversible selection; active pointer unchanged |
| Stable identity | `tools/world/parcel-registry.mjs`, district/base bake scripts | Preserve existing appearance streams; independent new identities |
| Frozen site revision | `tools/world/rebuild-frozen-sites.mjs`, `src/pilot-site-layouts.js`, `authored-journeys.js` | Selected North Meridian dependencies only |
| Civic pilot | `tools/world/build-civic-pilot.mjs`, `src/civic-spaces.js`, `civic-space-renderer.js`, `county-street-plan.js` | Two parcels, roads, paving, grading, shelter and soil planting |
| Fronts and wayfinding | `src/fog-town.js`, `buildings.js`, `authored-discovery-scenes.js`, `journey-wayfinding.js` | Public/service thresholds, limited details and corrected supported arrow |
| Reproduction and acceptance | `tools/world/prepare-pattern-pilots.mjs`, `tools/pilot-*.mjs`, `tools/pilot-*.cjs`, `tests/pilot-*.mjs` | Isolated recipe, continuous physics journeys, native captures/UI and resource evidence |

## Current evidence

The [fresh observation notes](FRESH-OBSERVATIONS.md) distinguish current captures from the incomplete historical audit. Actual gameplay captures are retained under [evidence](evidence/). The ImageGen court reference is **concept art**, not a gameplay or fidelity claim.

All twelve survey sites were reviewed from current native cockpit/chase captures. Lighthouse entry, quay/photo stop and exit were additionally checked in nonwinter day/dusk/night views. Existing continuous lighthouse access passed in both directions; no speculative road rebuild was made there.

The pilot lighting review contains 18 native day/dusk/night frames. Their source remained unchanged during capture. Later isolated corrections replace a misleading inherited laundry label on the café, connect its neighbouring municipal rear door to the service yard, expose that door beyond an obscuring facade pilaster, and move the observatory bench out of the walking line; final close views check those changes separately. The [visual critique log](evidence/detail-visual-review.json) and [final threshold review](evidence/final-visual-review.json) record observations and limitations. Native photo controls successfully frame the full dome; the default chase view crops it. The grass beside the staff walk still reads too uniform, and the metal service door catches a strong local headlamp/fixture hotspot. Those are recorded visual limitations, not hidden behind a blanket realism pass. Two earlier close-ups had a QA heading fallback error; corrected straight native views supersede them. Matched world-pose resource comparisons are unaffected.

## Validation

- All **107 existing quick checks passed**. After the café label and threshold/bench corrections, targeted settlement/threshold/service-drive checks and the production build passed again. Vite's existing large-chunk warning remains.
- Twelve targeted road-engineering drives passed, **3.9276 km**, maximum tracking error **1.373 m**, no recovery. This is fresh evidence, not the historical audit's smaller error figure.
- North visitor itineraries: **2.080 km each direction**. Optional instrumentation itineraries: **2.613 km each direction**, through the actual hall. No recovery. Each starts with one emergency collider build and remains at one; do not describe these as zero total emergency builds.
- Both pilots' photo trips include an actual full stop, reverse-out and continuation to the receiving road using ordinary analogue controls on the production Jolt car. Mere City's rear service trip also passes both approach directions. Tests initialize the vehicle once per journey and never teleport between its phases.
- A first service-test path cut a corner while reversing. The harness turn was corrected to follow the lane; the road was not widened to conceal it. The failed attempt remains in the working artifacts.
- Six civic build/unload cycles dispose every owned geometry and retain the shared materials. This is a component lifecycle check, not a whole-world GPU leak or FPS claim.
- Rebuilding the pilot with the committed recipe reproduces every candidate atlas file byte for byte.

The native UI suite passed camera switching, mouse/trackpad look, Escape pause, notebook/map, radio power/previous/next, a 3840×2880 sensor capture (4186×3514 framed print), gallery viewing and reload persistence. The full JPEG hash, metadata and discoveries matched after reload. Its wrapper rejected the mixed-source visual run because a bench-placement correction occurred during it; this is recorded separately in `evidence/native-ui/scope.json`. No camera, radio or photography module changed. A prior simultaneous software-WebGL run produced widespread blank shader validation errors and was excluded. The final source-stable threshold and photo-framing run is recorded separately; see `PROGRESS.json`. External HTTPS services are deliberately unavailable in capture testing, so radio-stream availability and phone infrastructure are not established by those runs.

## Repeated-visit resource evidence

The same two requested world poses, native chase camera, nonwinter weather and software-WebGL device were used in the preserved pre-pilot checkout and the candidate, three visits each. Warm second/third visits retained these counts:

| Place | Baseline geometries / textures | Candidate geometries / textures | Change |
| --- | --- | --- | --- |
| Mere City | 487 / 265 | 498 / 270 | +11 geometries, +5 textures |
| North Meridian | 201 / 121 | 218 / 126 | +17 geometries, +5 textures |

Both planning caches stayed at 121 tree entries and 24 building entries. All six candidate measurements had 81 resident chunks and no pending chunks, tree jobs or tree uploads. The city retained 48 tree pages; all pages released at each observatory visit. Warm undergrowth groups, batches and grass pools also stayed stable, with no dropped instances and no triangle-cap breach. The cooperative ground-detail job can still report pending in a frozen capture; this is not a claim that every refinement stage finished.

Tree-buffer capacity varies with worker completion order because the existing allocator sizes pages from their first record. Baseline peak was 449,464,832 bytes; candidate peak was 449,759,744 bytes (+294,912 bytes). The comparison retains every raw value and checks stable page counts, complete departure release and a conservative one-standard-page allocation allowance. These paired measurements precede the final rear-door frame/handle correction. A before/after construction probe confirms that correction adds 48 triangles to each of the two selected buildings, retaining the exact shared material groups and 12 draws per building; no texture or runtime pool was added. It does not change production budgets or claim deterministic allocation size.

These repeated QA relocations test unload/re-entry; they are **not** uninterrupted drives. The ordinary-control physics journeys above are separate evidence. Three visits cannot prove absence of all long-session leaks. No hardware FPS was measured. An initial baseline attempt crashed under environment memory pressure; prior preview files were preserved and relocated off RAM-backed `/tmp`, with original paths retained as symlinks. The sequential retry completed. No game quality setting was reduced to obtain the result.

## Review and remaining gates

Use [the local preview instructions](PLAYER-REVIEW.md). They keep the candidate separate and use normal gameplay controls. The candidate can be rebuilt from the feature branch; ignored temporary bake outputs are not its only authoring source.

A18 requires a genuinely unfamiliar player. Assistant inspection, scripted steering and QA camera placement do not fulfil that requirement. Record hesitation, missed turns, mistaken signs and the player's description of former use, not simply a pass label.

A19–A22 have not started. The isolated bake, identity migration and selective rebuilding tools are ready for later batches; subjective pilot acceptance remains blocked by A18.

| Expansion | Readiness and remaining work |
| --- | --- |
| A19 | Fresh survey views exist for the ten remaining locations, but their place-specific layouts, full two-way drives, photo and streaming checks are not implemented. Start small batches only after A18. |
| A20 | Village centres and Greyhaven/Dunwich still need individual briefs, selected parcels, connected fronts/common spaces and access validation. Do not copy the civic court everywhere. |
| A21 | Reserved western/southern parcels still need verification, regional purpose, new IDs and access design after A19/A20. |
| A22 | County-map hierarchy and long-route pacing review follows those locations; undiscovered locations must stay hidden. |

 The pilots do not establish that every road or off-road surface in the county is glitch-free. No hardware FPS parity has been measured.
