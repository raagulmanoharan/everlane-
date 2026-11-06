# Regional discovery relocation — 6 November 2026

The existing twelve discoveries are now distributed across the larger county. Eleven move; Echo Underpass stays at the Mere City eastern approach. This is a relocation of existing places, not a second set of copies. Their footprint spans **49.21 km east–west and 64.61 km north–south**, with more than 4 km between each pair.

The user's latest instruction, “Spread the existing ones across the”, explicitly changes the earlier keep-addresses-frozen proposal. The migration records this authorization and the exact previous address of every destination. IDs, registry order, models, arrival definitions, discovered-state keys and photograph records remain intact. This does not retroactively pass the historical pattern-language pilot gates.

## Map

![Measured county map before and after](evidence/regional-relocation-2026-11-06/before-after-map.png)

This is an offline diagram of the actual baked road network and destination coordinates, not a gameplay capture or generated concept image. It reveals secret locations for review; undiscovered in-game pins are still hidden. The county road network itself has not been replaced.

## Placement

Coordinates below are world x/z in kilometres, not longitude/latitude. Exact values, including elevation and orientation, are in [the migration receipt](evidence/regional-relocation-2026-11-06/migration.json).

| Existing destination | Region | Previous x, z (km) | New x, z (km) | Change |
| --- | --- | --- | --- | --- |
| Mere Lantern Wharf (`keeper_pier`) | Greywater Coast | 0.08, -1.94 | -24.79, -58.69 | Moved |
| North Meridian Observatory (`north_observatory`) | Northern Uplands | 1.99, -5.96 | 12.34, -2.87 | Moved |
| Last Mile Survey Terrace (`last_mile_overlook`) | Pine Reach Escarpment | 1.00, -8.34 | 24.42, -24.35 | Moved |
| Stillwater Gauge House (`reservoir_steps`) | Mere Reservoir | 0.30, -9.80 | 18.17, -48.57 | Moved |
| Orchard Picture Field (`orchard_screen`) | North Fell Countryside | -0.65, -11.91 | -10.74, -6.80 | Moved |
| Mere Departure Court (`departure_court`) | Dunwich Outskirts | -0.56, -13.25 | 13.92, -55.31 | Moved |
| Hollow Relay Station (`relay_garden`) | Southern Uplands | -1.79, -16.58 | -5.52, -67.47 | Moved |
| Blue Hour Baths (`blue_hour_lido`) | Bracken Lakes | -2.72, -17.86 | -23.82, -6.38 | Moved |
| Return Crossing (`echo_underpass`) | Mere City Eastern Approach | -3.46, -21.34 | -3.46, -21.34 | Retained |
| Morrow Winter Garden (`winter_conservatory`) | Mere Downs | -3.19, -25.21 | -19.31, -49.07 | Moved |
| The Old-Growth Grove (`hollow_grove`) | Blackwater Forest | -1.61, -26.41 | -21.64, -28.45 | Moved |
| Sad Hill Cemetery (`sad_hill`) | Ash Basin | -2.52, -29.86 | 19.32, -63.61 | Moved |

The lighthouse is on a southwestern coastal headland and keeps its existing local water basin. It is about 2 km inland from the county sea boundary; **this is not yet a sea-connected pier reconstruction**. Bracken Lido occupies the northern Bracken region and keeps its pool; it is not relocated onto the central lake shoreline. These are explicit limits of the current placements.

## What changed

- Each moved site connects to a verified section of an existing baked regional road. Its individual approach, arrival court, optional routes, exit, foundations and roadside clues are rebuilt together.
- Local signage, printed maps, regional directories, notebook hints, copied directions and existing `destination=` links follow the new receiving road. Remote reference billboards remain references, without misleading trunk-only turn instructions.
- The road surface and physics use the same rail-opening decision. Openings are limited to the connected side of the receiving carriageway and the actual merge runout.
- Regional road grading remains active through the joins. Sloping joins sample the real carriageway height instead of an unrelated point on the old north–south trunk.
- Seven obstructing Dunwich lots are explicitly removed. All **33,370 surviving parcels retain their exact previous records and appearances**. See [parcel edits](evidence/regional-relocation-2026-11-06/parcel-edits.json).
- Placement is baked offline. Runtime uses immutable samples, cached road adapters and a bounded 2,048-cell rail decision cache. No per-frame site search or additional resident destination copies.
- Existing assets are reused. No new 3D art or texture asset was generated; the repository's existing road-engineering concept reference was reviewed. Gameplay evidence below is separate from that reference.

## Branch and recoverability

- Feature branch: `feature/regional-discovery-relocation`.
- Starting checkout: `ce0d80af7ce03b33957be125e52ba7f878132863`, with a clean working tree.
- Remote main verified at `9c3e639d6a157f8b3a5051f06b19e5a581987283`; the source feature branch was preserved.
- Old selected atlas: `/world/mere-v2`; its manifest SHA-256 is `0042f1150a4dacb064e23aa9f812fe46b77ea27bd89646502dc7b5c472cc4c6a`.
- Candidate construction, intermediate failed candidates and raw logs are isolated in `artifacts/regional-relocation-2026-11-06/`. Historic pilot evidence was not overwritten.
- Final sites SHA-256: `400c12e318faa8d9f7c525258e1d455759123f132e937bf48be8d8e04fbb061a`.
- Local selected atlas: `/world/releases/cc617d3b4d4cc1f5a35dd7f8073fccdcf9fa3a930b821d865d85256e2dc6c912`. The candidate passed its final seal before selection. No merge or deployment was performed.

## Verification

| Check | Result and scope |
| --- | --- |
| Full candidate seal | PASS: county atlas, districts, road engineering and road engineering drives. [Seal](evidence/regional-relocation-2026-11-06/validated.json). |
| Relocation invariants | PASS: all 12 IDs and model specifications, 24 road joins, 615 route-support samples, 103 signs, actual baked receiving-road samples and preserved parcel records. |
| Complete journeys | PASS: 12 sites × 2 directions; **58.35 km** of continuous production physics using ordinary analogue controls, arrival stop held for 1.5 seconds, then exit to receiving road. No recovery or intermediate repositioning. [Per-trip results](evidence/regional-relocation-2026-11-06/journeys.json); [raw traces, gzip](evidence/regional-relocation-2026-11-06/journey-traces.json.gz). |
| Streaming during those journeys | No additional emergency collider builds after the initial spawn build. This is not a hardware frame-time measurement. |
| Signage and revisits | PASS: billboard navigation in both load orders, geometric clearance and four repeated sign-cache visits without cache growth. |
| Saved discoveries and photos | PASS: actual browser storage, all twelve legacy discovery IDs, two reloads, unchanged historical coordinates/metadata and JPEG bytes; copied directions use the new region and road. [Receipt](evidence/regional-relocation-2026-11-06/persistence.json). The image is a synthetic JPEG fixture, not a new 4K native photograph. |
| Native behaviour contracts | PASS: photography, vehicle controls, driving cameras, radio controls and parcel identity tests. Radio's external station service was not live-tested. |
| Recoverability | PASS: isolated immutable-release selection followed by rollback restores the exact previous pointer. [Receipt](evidence/regional-relocation-2026-11-06/rollback-check.json). |
| Build | PASS. Existing large-bundle warning remains. |
| Native visual review | PASS for capture integrity: twelve actual native-camera frames, no local asset/shader/runtime errors or black frames, frozen source/tooling verified. Visual limitations are documented; this is not final realism approval. |

The largest tracking deviation was 5.275 m on a wide receiving highway and remained inside the test's road-width/vehicle-clearance allowance. It is not reported as zero error. The journeys use the production Jolt vehicle in a headless physics test; they are not continuously rendered native-browser journeys.

Only `manifest.json.gz` and `sites.json` differ in the atlas. The full road, pavement and terrain binaries match the previous atlas exactly: [file hashes](evidence/regional-relocation-2026-11-06/atlas-file-diff.json). Runtime geometry and lighting budgets were not increased for this migration. Native snapshots show at most 81 streamed chunks and zero pending terrain chunks at each capture. The largest tracked GPU-resource total was about 959 MiB on this software adapter (buffers, textures and related objects, not total process memory). This is a measurement of these stills, not a hardware performance or peak-memory guarantee.

### Native capture review

Captures use production WebGPU materials, LODs, lighting and postprocessing at **960 × 540**, in nonwinter day/dusk/night conditions, with the native cockpit or chase camera. QA placement establishes each shot; it is not evidence of a drive between shots. The environment uses a software GPU, so capture duration must not be interpreted as hardware FPS. No external audio services are required for these frames.

The twelve reviewed scenes show supported access surfaces and distinct regional settings. They also expose inherited visual weaknesses: broad flat areas at some forecourts, coarse foliage silhouettes, and too-uniform shoulder edges. This relocation does not certify the reference-image realism target.



The screenshots were captured with a test-only URL override to the validated candidate before the local release pointer was switched. All atlas bytes match the selected release; the only later source edit is `src/county-release.js`. [Selection comparison](evidence/regional-relocation-2026-11-06/capture-selection.json).

[Full capture metadata](evidence/regional-relocation-2026-11-06/native/capture.json) · [Per-frame visual critique](evidence/regional-relocation-2026-11-06/visual-review.json). There are five cockpit and seven chase views: eight daytime, two dusk and two night.

**Mere Lantern Wharf — third-person**

![keeper-coast-arrival](evidence/regional-relocation-2026-11-06/native/keeper-coast-arrival-canvas.png)

Supported quay approach and distant mountain silhouette. Review view does not establish a sea-connected pier; broad basin edge and smooth shoulder remain visually artificial.

**North Meridian Observatory — cockpit**

![northern-observatory-cockpit](evidence/regional-relocation-2026-11-06/native/northern-observatory-cockpit-canvas.png)

Dome is visible from the approaching cockpit. Road and barriers remain continuous. Dome surface and nearby shoulder still read too uniform.

**The Old-Growth Grove — cockpit**

![blackwater-grove-cockpit](evidence/regional-relocation-2026-11-06/native/blackwater-grove-cockpit-canvas.png)

Enclosing canopy and irregular vegetated edge survive relocation. Some foliage clusters and track material remain coarse; no entrance blockage is visible.

**Sad Hill Cemetery — third-person**

![ash-basin-cemetery-arrival](evidence/regional-relocation-2026-11-06/native/ash-basin-cemetery-arrival-canvas.png)

Open hill and winding dirt approach fit Ash Basin. This view faces along the arrival loop, not across the complete grave field; it is not a full grave-material audit.

**Stillwater Gauge House — third-person**

![reservoir-waterworks-arrival](evidence/regional-relocation-2026-11-06/native/reservoir-waterworks-arrival-canvas.png)

Wet curved arrival road reaches the reservoir landscape. Broad far shore and flat foreground transitions need stronger terrain articulation; waterworks building is not fully inspected in this view.

**Mere Departure Court — third-person**

![dunwich-bus-court-night](evidence/regional-relocation-2026-11-06/native/dunwich-bus-court-night-canvas.png)

Night road marking and headlamp pools keep the loop readable. Court surroundings are very dark; this is not sufficient evidence to accept the entire bus-building facade.

**Hollow Relay Station — cockpit**

![southern-relay-night](evidence/regional-relocation-2026-11-06/native/southern-relay-night-canvas.png)

Red-lit threshold, antenna, dome and service block give the approach a distinct silhouette. Canopy aperture is visible; distant ground and structures still have coarse edges.

**Morrow Winter Garden — third-person**

![downs-conservatory-arrival](evidence/regional-relocation-2026-11-06/native/downs-conservatory-arrival-canvas.png)

Supported wet circuit passes the side of the conservatory and warm practical light. Shoulder strips remain too straight and uniform; approach geometry is intact.

**Orchard Picture Field — cockpit**

![north-fell-orchard-cockpit](evidence/regional-relocation-2026-11-06/native/north-fell-orchard-cockpit-canvas.png)

Winding lane and field boundaries suit the countryside. Pale side pads and sparse foreground detail remain weaknesses; cinema screen is not fully shown by this approach-facing view.

**Blue Hour Baths — third-person**

![bracken-lido-arrival](evidence/regional-relocation-2026-11-06/native/bracken-lido-arrival-canvas.png)

Existing building sits beside its supported circuit. Dense ground cover softens the edge, but the pool and its water surface are not fully visible in this frame.

**Last Mile Survey Terrace — cockpit**

![pine-reach-overlook-cockpit](evidence/regional-relocation-2026-11-06/native/pine-reach-overlook-cockpit-canvas.png)

Large pylons, elevated road and mountain backdrop remain readable from the cockpit. Road under the structures is open. Broad flat paved areas still need visual refinement.

**Return Crossing — third-person**

![mere-underpass-retained](evidence/regional-relocation-2026-11-06/native/mere-underpass-retained-canvas.png)

Retained underpass structure, clearance and lighting are visible. Large paved forecourt and straight grass panels remain too regular; unchanged address is intentional.

## Corrections made during verification

The first parcel-clearance pass lacked the destination spatial index, so the intended seven removals were not applied. The baker now indexes every resolved journey before clue and parcel clearance. Subsequent physics drives exposed wrong receiving-lane heights on sloped roads and guardrails continuing through merge runouts; both the shared render/physics contract and the approach heights were corrected. Final clue footing heights were recomputed after terrain grading.

The old billboard-clearance test assumed the legacy atlas still needed two runtime repairs. The admitted candidate contains repaired board positions already, so that branch of the test now correctly expects zero runtime changes. This did not relax the geometric clearance assertions. An initial storage-test thumbnail was an invalid fixture image; it was replaced with a valid JPEG. The first native capture batch requested a nonexistent `campus` edge at the unchanged Echo Underpass; it has only `main` and `exit`. The corrected main-edge shot completed with the same source/tooling, preserving the first eleven captures; this was a capture-configuration error, not a production crash. A browser sandbox launch failure without localhost networking was an environment issue, not an application regression.

## Remaining acceptance work

This report does not certify all-world visual quality, hardware FPS parity, unfamiliar-player navigation, or a continuous **rendered** drive across the whole county. Native stills and complete physics journeys are different evidence types. The inherited A18 pilot gate remains open; A19–A20 are not certified by this migration. The former A21 proposal to add sites is superseded by the explicit instruction to spread the existing sites. Regional address and clue work associated with A22 is implemented, while human navigation and county pacing review remain open.

The new geography makes journeys meaningfully longer; pacing and clue density need a human exploration pass. Further coastal earthwork and a true sea-linked lighthouse approach are separate, visible follow-up work rather than claimed complete.

## Rechecking and rollback

The immutable release is selected only on this feature branch. Recheck the relocation against the retained original atlas with:

```sh
COUNTY_ATLAS_ROOT=public/world/releases/cc617d3b4d4cc1f5a35dd7f8073fccdcf9fa3a930b821d865d85256e2dc6c912 node tests/discovery-relocation.mjs
DESTINATION_STOP=arrival DESTINATION_SITE=keeper_pier COUNTY_ATLAS_ROOT=public/world/releases/cc617d3b4d4cc1f5a35dd7f8073fccdcf9fa3a930b821d865d85256e2dc6c912 node tools/pilot-campus-driving.mjs
npm run build
```

The local candidate workspace can be rolled back using `node tools/world/candidate-atlas.mjs rollback --workspace artifacts/regional-relocation-2026-11-06/candidate-final`. On another checkout, restore `src/county-release.js` from `ce0d80af7ce03b33957be125e52ba7f878132863` to return to the retained `/world/mere-v2` atlas; no save deletion or photo migration is required. The exact previous pointer is also recorded in [the rollback receipt](evidence/regional-relocation-2026-11-06/selection-rollback.json). Do not overwrite a newer selection without reviewing it first.
