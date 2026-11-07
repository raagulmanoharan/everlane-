# Megascans props for the native browser game

Researched 6 November 2026 against `f3934a2` on `feature/webgpu-full-port`. Fresh main fetch remains `9c3e639`. **Catalog research and proposed budgets only: no model acquired, optimized, admitted, merged or deployed.**

The best first use is a small library of believable foreground objects: wet stones, exposed rock strata, decomposing wood and a few abandoned maintenance props. Keep the existing forest system for broad coverage. Replacing every tree with a scan would not itself improve streaming, wind, silhouette quality or performance.

## Acquisition follow-up — 7 November 2026

Five free P1 models have now been acquired and prepared. The original research below is historical; see [the import report](MEGASCANS-IMPORT.md) for measured geometry, payloads, actual captures and current limitations. The paid pine stump remains unacquired.

## Verified catalog shortlist

These are specific Quixel listings, checked for actual model formats and stated physical dimensions. Dimensions below preserve the listing's order; axis conventions must be verified after import. Triangle counts are **proposed optimized near-LOD targets**, not reported source counts. Source bytes, topology, material counts and achievable simplification remain unmeasured.

| Priority / asset | Intended use | Published dimensions / format | Proposed near-LOD triangles |
| --- | --- | --- | ---: |
| P1 [Mossy Rock](https://www.fab.com/listings/c0f1969a-308f-425c-9f2b-d81e59b8178e) | Small buried groups at forest banks and drainage edges; darker wet stone between plants | 0.77 × 0.71 × 0.26 m; FBX/glTF/converted GLB; open mesh | 500–1,500 |
| P1 [Coast English Rock Shelf Stone Medium 09](https://www.fab.com/listings/2854ca12-58fc-4b5e-80c7-33c73823f8bd) | Low interlocking strata at Keeper Pier, below the existing drive/viewpoint; break the smooth shore | 1.92 × 4.06 × 0.53 m; FBX/glTF/converted GLB; open mesh | 3,000–6,000 |
| P1 [Mossy Pine Stump](https://www.fab.com/listings/cfa4e752-52ee-4a93-9a41-2256b921b155) | Sparse rooted remnants among established trees, with moss facing plausible damp exposure | 1.40 × 1.28 × 0.36 m; FBX/glTF/converted GLB; open mesh | 1,500–3,000 |
| P1 [Fallen Tree](https://www.fab.com/listings/823c168e-17da-4d93-91f6-59bf40b5d8d3) | A few decayed logs on forest shoulders, lying with slope/gravity and clear of the route | 1.28 × 2.60 × 0.79 m; FBX/glTF/converted GLB; open mesh | 2,000–4,000 |
| P1 [Concrete Barrier](https://www.fab.com/listings/0f0cef28-61e0-463c-add3-c93e11f5130e) | An abandoned work bay/service edge where barriers have a purpose; no duplicate railings or blocked entrances | 0.46 × 3.04 × 0.79 m; FBX/glTF/converted GLB; closed mesh | 500–1,200 |
| P1 [Rusty Metal Barrel](https://www.fab.com/listings/5f4c0800-6c8d-4945-8fdf-6855ab6a566d) | One or two at an existing service back, with drainage staining and weeds rooted in adjacent dirt | 0.60 × 0.58 × 0.88 m; FBX/glTF/converted GLB; closed mesh | 500–1,000 |
| Reserve [Wooden Pallet](https://www.fab.com/listings/6622c5d8-691b-4f1b-a29c-80c0e9d54af8?lang=en) | A neglected loading/service area; reuse the current scanned bench where a seat is needed | 1.18 × 1.24 × 0.14 m; FBX/glTF/converted GLB; closed mesh | 500–1,200 |
| Reserve [Construction Rubble](https://www.fab.com/listings/ce35173e-902e-4a8e-a462-2f25803c5b9b) | A damaged wall or broken pavement corner, joined to exposed dirt; never scatter uniformly | 0.78 × 1.02 × 0.37 m; FBX/glTF/converted GLB; open mesh; indexed page is older | 800–2,000 |
| Trial only [Fern](https://www.fab.com/listings/bc67dbc4-912f-46ca-ab17-197211fa5d3f) | Compare one scanned clump with existing folded ferns in damp soil; test alpha coverage, wind and full lighting | FBX/glTF; dimensions and source triangle counts unreported | 300–1,000 per clump |

The fern listing has a low aggregate user rating. It is an inspection candidate, not a recommendation to replace the current plants. Require a visible improvement over the existing native ferns before admitting it.

**Full trees:** [European Black Alder](https://www.fab.com/listings/9de7ce19-5813-42d2-a5f0-5e6447006f72) has 22 variants and authored LOD/wind options, but its listed delivery format is Unreal Engine. It is not a browser-ready GLB. Keep it outside the first batch; a later licensed export would require material/wind reconstruction, geometry and alpha-overdraw measurements, and near/middle/far coverage matching. The newer Megaplants workflow must not be confused with portable static Megascans models.

**Rejected category mismatches:** the inspected [Old Oak](https://www.fab.com/listings/646e703f-847c-4259-9f9f-d7749760f0f2?lang=en), [Mossy Rock surface](https://www.fab.com/listings/8d4287ef-627d-449a-8bcb-5bdff48aa2dc?lang=en), [Rubble surface](https://www.fab.com/listings/310fcac2-2c91-45e7-9d23-2aece1afca2b) and [Sword Fern](https://www.fab.com/listings/48cce90b-04c2-48b8-b314-b5fc465e3b0e?lang=en) are surface/atlas listings, not the requested volumetric props. A glTF badge alone does not establish that an item contains a useful 3D model.

## Cost and license

- [Quixel's 5 November 2026 announcement](https://quixel.com/news/update-megascans-are-going-free-again) says the full Megascans library is becoming free on Fab. Several inspected listings show Free; others still expose a license-selection placeholder in the indexed page. Record the actual selected license and price at acquisition rather than assuming a search result is an entitlement.
- [Fab's Standard License summary](https://www.fab.com/eula) permits compatible non-Unreal tools, modifications and distribution within a project, but prohibits standalone asset redistribution. Keep Megascans files separately licensed from the open-source code; do not commit source scans or an extractable asset library into a future public source release. Shipping assets as part of the game and publishing a reusable scan library are different distribution cases.
- [Fab's download documentation](https://dev.epicgames.com/documentation/en-us/fab/purchasing-and-downloading-assets-in-fab) permits anonymous downloads of free products after accepting their applicable EULA. Signing in is needed to add products to a personal library. No login, license acceptance or purchase was performed here; no credentials are requested.
- Recheck the binding license attached to each downloaded package, especially old Unreal-only acquisitions. The project may retain an entirely CC0 asset distribution if public source-asset reuse is required.

## Browser preparation and bounded pilot

These are proposed admission ceilings to measure against the existing game, **not a claim of current performance or a replacement global budget**:

- Six first-batch prototypes; at most 64 resident placements, 60,000 additional visible triangles and 12 additional main-view draws. Measure shadow/mirror work separately. Start with one material per opaque prototype and three authored LODs. The middle/far LODs should preserve silhouette rather than simply target a fixed percentage.
- Prefer 1K base colour, normal and packed surface maps; 512px for small distant props. Allow one 2K coastal rock set only if native photo/cockpit crops show the need. Target at most 8 MiB total transferred runtime payload and 48 MiB incremental tracked texture/geometry residency for the six-prototype pilot; include mip chains and decoded GPU formats. If the fallback cannot fit the cap, reduce resolution/admission instead of silently expanding it.
- Export compact GLB with the pinned, compatible Meshopt extension, quantized attributes and deduplicated buffers. Use KTX2/Basis textures only after the runtime decoder/transcoder path is qualified. Transfer compression and GPU-memory compression are different things; a small JPEG/GLB alone does not establish low GPU residency.
- Bake fine scan detail into normals; do not ship raw scan meshes, 8K maps, displacement geometry or a Nanite-only asset. Preserve real metre scale. Verify normal handedness, sRGB colour versus linear data maps, AO/roughness/metalness packing, and roughness versus gloss. Use the existing wet material response without making moss polished metal or embedding permanent bright highlights.
- Opaque rocks/logs/barriers use the existing batching/instancing approach. Alpha-tested plants need separate overdraw and shadow evaluation. Do not introduce runtime meshlet preprocessing for small static props; the experimental foliage pipeline has separate acceptance gates.
- Load by location and distance, prefetch ahead of the route, decode off the driving thread where supported, and stage uploads/compilation before visibility. Do not add the whole catalog to startup's `world.ready` promise. Retain cheap existing proxies while waiting; never introduce an object in a clear foreground view.
- Share source geometry/maps between placements and explicitly release chunk instance buffers and evicted prototype resources. Retain existing chunk, worker, vegetation and light caps. Use cheap collision proxies only where needed; open-bottom scans must be embedded in terrain, never exposed above a road.

The current game already uses Meshopt for its imported car and 630-triangle scanned bench. `src/world.js` and `src/cockpit.js` wire that decoder; there is currently no KTX2 loader setup in `src`. The pinned Three r187 loader supports native WebGPU capability detection, but that is not evidence of a configured game import path. Useful sources: [GLTFLoader](https://threejs.org/docs/pages/GLTFLoader.html), [KTX2Loader](https://threejs.org/docs/pages/KTX2Loader.html), [meshoptimizer](https://github.com/zeux/meshoptimizer).

Likely integration points after actual package inspection: `src/rock-shapes.js` for retained cheap proxies; `src/world.js`, `src/world-streaming.js` and `src/world-resources.js` for asynchronous shared ownership; existing authored site renderers for frozen placement. No changes to destination IDs, roads, physics, photo data or the world bake are needed for this study.

## Next validation and current limits

1. Acquire only selected files with their actual license receipts; inspect topology, material slots, dimensions, UVs, alpha, original sizes and source hashes. The optional Game Development Studio `game-dev` CLI is absent here, so its canonical package verification/admission has not run. No alternative provider or installer was started.
2. Follow `AGENTS.md`: generate and inspect an ImageGen art-direction reference before authoring the new placement/material assets. Keep catalog previews, concept art and actual game captures clearly separate.
3. Pilot rocks/wood at the existing coastal approach and maintenance props at the civic service edge, preserving frozen addresses and clear entrances. Do not expand into A19–A22 or repeat the same clutter at every destination.
4. Compare native cockpit/chase/photo views, nonwinter day/dusk/night, from identical poses. Check embedded open meshes, normal orientation, wetness, alpha edges, LOD popping and distant proxy consistency.
5. Drive the complete receiving-road → arrival/photo → exit route in both directions without recovery. Measure cold/warm frame pacing, compile/upload spikes, full-pass draw costs and five-loop resource plateau on representative hardware before calling the models lightweight in this game.

Fresh evidence: official listing descriptions, categories, formats and stated dimensions; local loader/resource source inspection. Product preview CDN downloads returned HTTP 403, so no preview was visually approved and no gameplay capture is claimed. Actual model bytes were not requested. All model triangle counts, download sizes, converted appearance and hardware costs remain unverified. The accompanying JSON preserves these unknowns explicitly.
