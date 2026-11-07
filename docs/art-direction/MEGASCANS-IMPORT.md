# Megascans import — 7 November 2026

This follows the historical [shortlist](MEGASCANS-SHORTLIST.md). Work is isolated on `feature/megascan-props`, based on `8fbcef5`. Main was checked again and remains `9c3e639`; no merge or deployment is included.

## Acquired, not substituted

Five exact P1 listings were downloaded from Fab after accepting the displayed Fab Standard EULA. Each was free in the actual download flow; no paid purchase or account sign-in was performed. The [acquisition metadata](megascans-acquisition.json) records listing URLs, original names, timestamps and source hashes. The complete EULA and acquisition receipts remain with the private sources.

The **Mossy Pine Stump remains unacquired**: its listing exposed INR280.98 Personal / INR2818.29 Professional prices during inspection. Reserve pallet/rubble, trial fern and Unreal-only full trees are outside this first batch.

Fab Standard permits compatible non-Unreal use and modifications within a game. It does **not** make these files CC0 or part of the open-source code licence. Source scans and reusable optimized GLBs are excluded from public Git. See [Fab EULA](https://www.fab.com/eula) and [official download documentation](https://dev.epicgames.com/documentation/en-us/fab/purchasing-and-downloading-assets-in-fab).

## Measured preparation

| Model | Source triangles | Near / middle / far triangles | Runtime MiB |
| --- | ---: | ---: | ---: |
| mossy-rock | 508 | 508 / 228 / 90 | 1.12 |
| coastal-shelf | 1949 | 1949 / 877 / 311 | 1.87 |
| fallen-tree | 6394 | 4000 / 1796 / 640 | 2.51 |
| concrete-barrier | 1092 | 1092 / 1038 / 1038 | 0.85 |
| rusty-barrel | 838 | 838 / 376 / 222 | 0.99 |

Total payload: **7,694,616 bytes (7.34 MiB)**. Estimated decoded RGBA8 texture memory including mipmaps: **31.33 MiB**. Texture compression is JPEG for colour only and lossless PNG for normal/packed data maps; this is **not** GPU block compression. No unqualified KTX2 path is introduced.

Small objects use 512px maps. Shelf/log colour maps use 1024px, normals 768px and packed data 512px. The original model hierarchy's centimetre scale and orientation are baked into metre geometry, with bottom-centred origins. The first grove log is intentionally scaled 1.6× (about 4.16m long) to suit the old-growth forest; catalogue dimensions remain the unscaled source measurements. Three LODs share one texture set per prototype; deduplicated GLBs use Meshopt quantization/compression with pinned decoder-compatible tooling. The barrier simplifies poorly (1092 → 1038 triangles); it remains a small fixed cost, rather than claiming an invented reduction.

The native diagnostic measures about 0.46 MiB of source geometry/instance buffers for the shore pilot, including its diagnostic floor. The package fits the proposed 8 MiB transfer / 48 MiB tracked texture+geometry limits. These estimates exclude driver padding, shader pipelines and the existing world's memory; they are not total device usage.

## Placement and runtime

- Keeper Pier: low coastal shelves and small buried mossy stones, two fallen logs, one barrier and two barrels at the service side. 23 admitted placements.
- Old-Growth Grove: three fallen logs and nine small stones among established vegetation. 12 admitted placements.
- Existing destination IDs, frozen addresses, discovery records, roads and photograph data are unchanged. The first batch does not expand the world-plan rollout.
- A centreline/width query rejects props inside a driving corridor plus footprint radius and 2.5m clearance. Industrial props reject submerged terrain. Open scans are partially buried; logs/barrier/barrels get coarse bounded colliders only after their visuals are admitted.
- Five shared prototypes, at most two retained site groups, serialized fetch/decode, advance request radius 1100m, texture-upload yields and async shader preparation. Models arriving in the immediate foreground are deferred until another approach or an explicit loading curtain. An absent package fails locally and leaves the world usable.
- Distance LODs crossfade with alpha hashing. Only one pilot site renders at once; no per-instance shadow casters, reflection probes, lights or full-screen passes are added. Geometry upload still has a first-use cost; async compilation is not a guarantee of hitch-free hardware performance.

## Reproduce and rollback

Private inputs in this workspace:

```text
/workspace/everwild-licensed-assets/megascans/
  acquisition.json
  fab-eula.json
  source/<id>/<official-low-model.glb>
  runtime/<id>.glb
  runtime/manifest.json
```

Rebuild only from the acquired originals:

```sh
npm ci --prefix tools/vendor-props --cache /tmp/everwild-npm-cache
node tools/vendor-props/prepare-megascans.mjs PRIVATE_ACQUISITION_DIR PRIVATE_RUNTIME_DIR
node tools/vendor-props/install-megascans.mjs PRIVATE_RUNTIME_DIR
```

The installer checks every payload against `src/scanned-prop-catalog.js` before copying any. If repacking changes a hash, review the new manifest and update that metadata deliberately; do not bypass verification. No runtime binary belongs in a public Git commit.

Local `.env.local` enables `VITE_MEGASCANS_ASSET_BASE=/assets/licensed/megascans`. A clean public checkout defaults to disabled and makes no scan requests. A private game build must install the files and set that variable. Rollback: unset/empty the variable and rebuild; remove the ignored `public/assets/licensed/megascans` directory if desired. The world bake needs no rollback.

## Evidence and limits

The [ImageGen placement reference](references/megascans-placement-concept-2026-11-07.png) was generated and inspected before authoring. It is **concept art, not gameplay**. The model diagnostic is a separate plain-floor renderer test, not a game screenshot.

- Production build passes. A deliberately corrupt private payload is rejected by the installer without changing the previous installation.
- `tests/scanned-props.mjs`: deterministic placements on the frozen atlas, six repeat visits, shared disposal, late foreground admission, async shutdown, route clearance, LOD weights and resource caps pass.
- Existing world lifecycle, architectural glass and authored renderer checks pass.
- Actual optimized GLBs decode and compile in native WebGPU with verified hashes/metre dimensions; all five render with colour/normal/packed maps and no renderer errors.
- Keeper Pier: continuous production-physics drive passes in both directions across receiving highway → main → campus → exit → highway, with new prop colliders admitted. No recovery or intermediate teleport. About 1.8km each way; maximum tracking error 0.95m. This is a physics run using ordinary analogue controls, **not** a continuous rendered journey.
- Grove's broader journey driver leaves the receiving highway at 29m, before the new props. The same assertion reproduces with the scan system disabled. This remains a pre-existing route/driver issue; the whole grove journey is not declared passed.

The optional Game Development Studio `game-dev` executable is unavailable here; its canonical-package admission command did not run. Actual source/hash/format/licence checks and the repository's own native loader/tests provide the evidence above. Do not label this as a plugin admission certificate.

## Gameplay review

Initial native cockpit/chase captures revealed that the coastal shelves competed with the older revetment and the nearest fallen log was obscured by undergrowth. The shelves were moved into the narrow bank gap behind the existing rail; the first log moved nearer the forest verge, retaining the road-footprint clearance. Its 1.6× scale is an explicit art-direction choice, not a mistaken centimetre conversion. Existing trees and roads were retained.

The [service-side gameplay capture](evidence/megascans/keeper-service.png) shows the small barrier/barrel group under the car's actual headlamps. [Wide capture metadata](evidence/megascans/gameplay-wide.json) records the first placement iteration; it is historical relative to the final shelf/log adjustment. Native rendering had no errors. Grass clipping through the cabin at the off-road inspection poses and the older faceted revetment remain existing world issues; the scan import does not claim to resolve those. The [model diagnostic](evidence/megascans/native-diagnostic.json) and [continuous lighthouse physics drive](evidence/megascans/keeper-driving.json) provide separate decode/resource and access evidence. These are not substitutes for rendered full-route hardware checks.

Final iteration: [native woodland cockpit](evidence/megascans/grove-log-detail.png) and [native quay cockpit](evidence/megascans/keeper-rock-detail.png), with [unchanged-source capture metadata](evidence/megascans/gameplay-final.json). The log is now visible in the verge. The shelf remains a modest foreground detail; the larger existing boulders are still visibly faceted and are not claimed as improved scans. Actual active scan batches measured 5 draws / 28,558 triangles at the quay and 2 draws / 16,572 triangles in the grove, with five shared prototypes and no renderer errors. Counters describe the scan groups, not total frame cost across every pass.

Plain-floor **diagnostics, not gameplay**: [shelf](evidence/megascans/diagnostic-shelf.png), [fallen wood](evidence/megascans/diagnostic-wood.png), [barrier/barrels](evidence/megascans/diagnostic-service.png). They verify the actual acquired maps and geometry; they are not substituted for native game views.

The separately licensed runtime backup is `/workspace/everwild-licensed-assets/megascans-runtime-package.zip` (7,644,029 bytes). It contains optimized GLBs, hashes, acquisition metadata and the Fab EULA; it is outside public Git.

To repeat the final native placements (not continuous drives):

```sh
VITE_MEGASCANS_ASSET_BASE=/assets/licensed/megascans \
CAPTURE_BACKEND=webgpu \
CAPTURE_INPUTS=docs/art-direction/evidence/megascans/final-frames.json \
CAPTURE_OUTPUT=artifacts/megascans/review \
PILOT_ATLAS_ROOT=public/world/releases/cc617d3b4d4cc1f5a35dd7f8073fccdcf9fa3a930b821d865d85256e2dc6c912 \
node tools/pilot-current-captures.cjs
```

Native captures use SwiftShader software WebGPU. No hardware FPS parity, cold/warm frame-time percentile or no-hitch claim is made. Further hardware profiling and night/dusk route coverage remain release gates before wider population.
