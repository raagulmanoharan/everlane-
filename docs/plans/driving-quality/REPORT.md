# Driving quality review

23 November 2026. Main baseline `c237fe6`; preserved startup work `c2b1055`.
Feature branch `perf/clearer-faster-curved-drives`, implementation commit `bb30630`.
[Draft PR #1](https://github.com/raagulmanoharan/everlane-/pull/1). See [the kanban](KANBAN.md).

## What changed

**Image clarity.** The old adaptive floor could reach a 960×540-equivalent
image. The new floor protects a 1600×900-equivalent image on large displays and
native resolution on smaller ones. Optional scene work is reduced first; its
change must settle before resolution can fall. Pixels recover before expensive
scene detail returns. Texture dimensions and artwork are unchanged. This is a
quality contract, not proof that every GPU can sustain the same frame rate.

**Roads.** The offline bake adds 370 feasible bend sequences across 225 road
sections, using the same 954,925 road samples. Highway curves have at least a
240 m design radius; forest roads 120 m; coast/country roads 170 m. Smooth C2
joins and terrain/grade constraints preserve safe transitions. On Pine Highway,
bends visible within the 160 m misty sightline rise from 23.2% to 53.4%. The main
valley highway has stronger bends across 44.5% of its driver-visible length.
Real straights remain around protected connections and structures.

All destination addresses, parcel identities, clipped junctions, bridges,
measured River of Hills geography, discoveries and saved photos remain intact.
Bend railings follow the new pavement. Two random-start addresses move along
the same roads to show bends in both directions; session history IDs survive.
The final starts are Northshore 269, West Reach 391, Mere Downs 173, Pine Highway
526. Mere Downs retains its gentler constrained alignment.

**Loading.** Roads and terrain now use a reversible binary transport before
gzip, with bit-for-bit decode checks. This saves 10,729,803 bytes (10.23 MiB)
against the unencoded candidate. The complete atlas is about 43.75 MiB, versus
53.93 MiB previously; the tested initial asset/world transfer is about 102.85 MiB,
versus 113.02 MiB. Assets still render and simulate locally.

The car, driver and overcast lighting fetch concurrently with geography.
Empty countryside plans are cached, removing repeated seeded generation during
grass placement. Shared opening textures upload while CPU terrain preparation
continues. Large binary decodes yield to the browser. The loader still completes
its 220 m local opening and waits for the first actual GPU frame; it does not
hide missing roads behind a shorter timer.

## Work rejected during review

- The strongest Pine opening at index 479 required 357.2 MiB of initial foliage
  geometry and 3.13 million foliage triangles. It was rejected. Index 526 uses
  137.5 MiB / 1.19 million, compared with the old opening's 106.2 MiB / 0.55 million.
  The bends remain in the world; only the arrival address changes.
- West Reach 338, 342 and 185 were rejected as expensive opening choices.
  Final index 391 uses 238.4 MiB / 2.24 million foliage triangles, below the old
  269.5 MiB / 2.52 million. These are foliage allocations, not total GPU memory.
- Lossless image re-encoding produced negligible savings; no textures were
  replaced or downsampled to manufacture a smaller download.
- A validation fixture assumed an old road filename. It now rejects missing
  geography using the manifest's actual filename, and also checks missing terrain.
  An intermediate seal was stopped while final spawn choices were still changing;
  only a fresh source/file-hashed seal can select the release.

## Validation and practical limits

The recorded evidence distinguishes geometry tests, continuous physics drives,
streamed physics journeys and actual native gameplay captures. Native captures
use Chromium software WebGPU (SwiftShader), so their frame intervals cannot
qualify Windows/Mac GPU performance. External radio services are blocked by the
harness; radio control tests pass without claiming live station availability.

- 32 targeted regression suites pass, including the new binary codec tests;
  the additional opening-texture test also passes. Policies cover CPU/GPU pressure, hitches, resume, viewport sizes,
  staged adaptation and recovery. Historical atlas formats remain readable.
- Terrain audit: 51,886 lane probes, zero ground intrusions, maximum surface error
  0.0357 m. Bend audit: 5,182 support probes, maximum separation 0.203 m.
- Six continuous Jolt drives cover highway/forest/coast bends both ways, about
  12.7 km total, with zero recoveries. Eight more control drives exercise every
  final random start in both directions. No mid-drive teleports or recoveries
  count as completion. These tests do not render the scene.
- Native gameplay checks pass pause, notebook/map, C camera switching, trackpad
  look, photo mode, shutter, gallery and reopening the saved photo. Photo capture
  used the harness's 768 px cap; full 11 MP capture is not claimed here.

The isolated final forest outbound completes 798 m, zero recoveries, no missing
road/near-ground coverage and zero late publications. Its 2,639 world updates
have median 5.9 ms, p95 8.1 ms and p99 10 ms; two exceed 50 ms (maximum 125.1 ms).
These measure CPU world updates only, excluding rendered GPU cost. The return
also passes with zero late publications and full idle completion. Peak residency
is 91, below the existing 121 cap. A concurrent stress run published three tiles
late and did not drain within 600 updates; that result is retained, not erased.

The built-in-props production build passes. The complete release seal passes
county-atlas, county-districts, road-engineering and all 12 engineering drives.

A diagnostic repeat with CPU tracing reports p99 10.1 ms and maximum 41 ms
during driving, with zero late publications. Longer updates remain during idle
drain (maximum 102.5 ms). [The trace summary](evidence/outlier-diagnostic.json)
is kept as diagnostic evidence; it does not establish the cause of the earlier
outliers or erase them. Hardware qualification must include these long frames.

**Still open:** end-to-end first-frame time and sustained performance on hardware
GPUs; spatial delivery of the remaining county data. Early same-view local runs
were roughly 47–48 s on software graphics, and did not demonstrate a faster total
startup. The reduced bytes are measured; a universal loading-time or FPS gain is
not claimed. Larger final software captures and concurrent functional checks are
not timing comparisons. Existing Keeper support tolerance failure (0.0503547 m
vs 0.05 m) predates this branch and is tracked separately.

## Evidence

- [Native gameplay/control receipts](evidence/native-checks.json)
- [Road geometry checks](evidence/geometry.json), [bend drives](evidence/bend-drives.json)
  and [all final start drives](evidence/start-drives.json)
- [Streamed control journeys](evidence/streaming-checks.json) and [spawn-cost census](evidence/start-census.json)
- [Targeted regression results](evidence/targeted-tests.json)
- [Lossless transport checksums and byte savings](evidence/transport.json)
- [Production build verification](evidence/build.json)
- [Complete atlas acceptance seal](evidence/release-validation.json) and
  [selection/rollback receipt](evidence/selection.json)

The selected immutable release is
`1f707d6829540341fd7f730d7a2c0cea124e75c742e285b5ff53eb2bcffdbba6`.
Rollback was exercised before final selection. Native images below are short
render checks; the long journeys use actual Jolt controls and streaming but do
not render every frame. Complete rendered journeys on hardware remain in L03.

Final West Reach, ordinary cockpit and chase cameras (actual game, 640×360):

![West Reach cockpit](evidence/west-cockpit.png)
![West Reach chase](evidence/west-chase.png)

[Earlier Pine opening](evidence/pine-before.png) is retained as a historical
capture of the previous road/spawn, not a pixel-for-pixel quality comparison. Raw traces stay in `artifacts/driving-quality/` locally.
No concept images are presented as gameplay. No new visual assets were created;
road fitting reuses the repository's existing engineering reference art.
