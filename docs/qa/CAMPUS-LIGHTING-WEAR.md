# Restricted campus access, lamps and material wear

The user requested many lamps, substantial aging and restrictive approaches with fences, guardrails, covered lanes and closed side entrances. Final lighting uses red practical sources and warm road/task lamps; the cool tint comes from the natural night sky. No blue/cyan campus light sources are introduced.

Implementation and concept provenance are in [the art-direction record](../art-direction/CAMPUS-LIGHTING-WEAR.md). The [gameplay gallery](../../public/review/campus-lighting-wear.html) and [before/after PDF](../reviews/campus-lighting-wear-before-after.pdf) are separate from the unchanged historical connected-road review.

## Access and surfaces

All ten sites have a roofed open vehicle approach, security fencing, guardrails and a physically closed maintenance gate away from the intended road. The three instrument/process halls also have apparatus-bank fencing beside the vehicle lane. Fence runs open around every actual generated road. Checkpoints adapt their span when neighboring lanes need to pass underneath; the coast's parallel-road case is covered without supports blocking either road.

The new fixtures share existing material batches and fixed light pools. Hall lights aim at equipment banks with narrower cones; checkpoint output is restrained to avoid pink-white wet-road streaks. Caged lamps and downward task lights have physical housings and actual surface illumination. Existing campus accent lenses are warm. There are no inhabitants, animals or active experiments.

Mapped concrete and machinery receive site-local runoff, damp bases, concrete pitting, paint loss, oxidation and roughness variation. Weathering reuses existing stone/albedo/bump samples and the shared wetness state, with no added texture reads. Snow still covers exposed upward surfaces after aging. Shared pavement retains its existing irregular puddles and aggregate.

## Geometry and driving evidence

The three-seed access audit covers seeds `42`, `1` and `-379914100`: 30 campus plans, 32,832 road stations, 709,380 full-vehicle separating-axis checks at the road center and both lane offsets, and 1,491 ground supports. It reports zero road conflicts and zero support-height error. Every generated site has a covered entry and closed side gate. The separate pole audit covers 309 grounded poles and 331,398 full-vehicle checks across those seeds.

North Meridian remains within the existing budget at 84,426 triangles **including both actual admitted records-model counts**, 62 collision solids and 271.5 m of security/equipment fencing. The per-site ceilings remain 85k triangles, 40 draws and 64 solids. The normal checkpoint keeps 11.35 m clear width and at least 6.375 m of actual beam clearance; wider variants keep supports outside parallel lanes. Shared authored geometry remains below 32 MiB.

The production Jolt car completed the uninterrupted approximately 2.57 km highway → checkpoint → campus → hall → exit → highway itinerary in both directions, with no recovery interruptions. Maximum tracking error was 0.567 m. Manual hall recovery still returns to the correct interior road. Full highway-access checks also passed.

The 33-check quick suite, material/snow checks, renderer ownership/budgets and production build passed. Light-only visual corrections subsequently reran affected fixture, renderer and build checks; the complete renderer/geometry report remains identical. The per-command source hashes in the public validation JSON distinguish the structural/driving run from later light-power, cone and lens-color corrections.

No per-fixture light object, shadow map, environment-probe bake or rendering pass was added. The fixed local pools remain twelve lights: four practical spots, two frontage/bounce spots, four point spills and two beacon spots. Existing texture families and limits are retained. Software rendering and CPU collision timings do not establish hardware FPS parity.

## Capture and publication

The baseline is the game source shared by commits `72c3efa` and `b71b080`, with complete `src/` SHA-256 `6ffd3db3d5cc415487c841886397ee5d0e4a5ac4948d23cd9096630c36feb2d2`. Previously inspected source-equivalent frames and fresh baseline views retain their original per-frame provenance and capture-segment hashes.

The final candidate's complete `src/` SHA-256 is `ec21bd67569dc00932a96cd56f799bb95b54584c067bce9887ea9137774f7318`, recorded in the published review JSON and each capture report. Capture HEAD identifies the parent commit of the then-uncommitted working tree; the complete source digest includes newly added modules. Source must remain unchanged through each capture run and match the checkout at publication.

Six overcast-day and five foggy-night pairs use actual 1280 × 720 full-world Chromium/SwiftShader rendering. QA-only placement settles the production Jolt car and uses ordinary cockpit/chase cameras. The night sanctuary pair is a closer production chase-camera orbit at local `(0,18)`, yaw `.85`, pitch `.12`; the day pair uses the road beyond the checkpoint at local `(0,-68)`, cockpit pitch `.25`, so its roof does not hide the monumental pylons. The covered-entry comparison uses the actual road at local `(0,-137)`. Each before/after pair must match its requested pose, actual camera within 0.15 m, FOV and recorded weather.

Earlier candidate lighting runs were rejected for excessive coral cabin wash, pink-white road reflections and overpowered street lamps at the sanctuary. They remain only in local rejected artifacts. Publication uses only inspected corrected captures. Original screenshot pixels are copied unchanged. Per-image `visualReview` SHA-256 values bind the assistant's review to the exact source and images; they are not human user approval.

Reproduce the candidate captures from the repository:

```sh
CAPTURE_LABEL=after node tools/capture-campus-lighting-wear.cjs
CAPTURE_LABEL=after-night node tools/capture-campus-lighting-wear.cjs
```

`CAPTURE_PROJECT` selects an isolated baseline checkout. The wrapper selects the six/five views and fixes the closer sanctuary night pose consistently. `CAPTURE_FRAMES` permits bounded recaptures. The harness records actual physical light colors, intensities, camera/weather/recovery state, render/memory counts and source hashes without changing production rendering budgets.

After all frames are inspected, source-bound validation is complete and image hashes are annotated, export:

```sh
python tools/make-campus-lighting-wear-review.py --reviewed-after-sha <exact-candidate-src-sha256>
```

The exporter rejects failed/incomplete captures, source or image changes, pending recovery, camera/weather mismatches, artificial blue/cyan practical sources, missing red night illumination at the research/entry views and changed lighting capacities. It preserves the baseline capture segments and exports original JPEGs, complete metadata, the gallery and PDF. Rejected views and dependency caches are excluded.
