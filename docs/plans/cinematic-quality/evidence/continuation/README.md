# Continuation evidence — 7 December 2026

**Follow-up:** [Eleven-check regression repairs](../regression-repairs/README.md).
The old pilot physics fixture used 750 kg, not the production 1,350 kg sedan.
Six new complete journeys at the correct mass now pass; the original reports
below remain historical. See the follow-up for test-fixture and acceptance corrections.

**The CQ00–CQ29 program is not finished or release-qualified.** This batch adds
measured allocation/query work, an opt-in texture delivery candidate, candidate
regional packaging, stronger route validation, and repairs a demonstrated
Return Crossing support defect. It does not replace G1–G6 with still images.

Open the [private phone-accessible review Page](https://chatgpt.com/space/page_bdf78c60276c81919f5122f3f2e8858d) for actual native captures and the task board. Page readback and all four file access receipts are verified; actual phone-client rendering was not manually tested.

Download [the self-contained review](../../REVIEW.html) for native comparisons
and the complete task board. It embeds its four images and has no CDN dependency.
Desktop (1440 px) and phone-sized (390 px) layout, image loading, card expansion
and sliders passed headless Chromium checks. This verifies the file's contents,
**not a deployed game or a hardware visual gate**. The Cloud environment currently has no HTTP portal; the private Page uses persistent Files attachments instead. No public site or game was deployed.

## Source and selected world

Base: foundation `60ff8c5e7011dd47e73086f09f90e1f4be77598a`. Main was freshly
fetched and remained `783a59e274fd8d86f0452752e889669d6964f8cf`. Changes are isolated
on `feat/cinematic-quality-continuation`. Original and candidate reports record
source hashes; an uncommitted report's base SHA alone does not identify its code.

The selected county remains `269e4d3dd6e0f087daaca5751985195c6e099e3d076385f783816d3592b26800`.
No atlas, destination ID/address, discovery, photo database or save migration was
rewritten. The curved-road and Second Bell drafts remain unselected. The final
Return Crossing source fix happened after the city/forest texture captures;
those captures are not mislabeled as native validation of the foundation fix.

## Spatial queries and rejected cache

`query-before.json.gz` / `query-after.json.gz` are a fresh matched pair. They use
real World/assets/workers and production Jolt controls, with cockpit/chase
transforms, but **no scene rendering**. Each covers ~301 m in 2,209 updates;
all queues drain, zero recovery, zero road/detailed-ground coverage gaps, and
81 tiles / 525 tree records at the end.

| Observation | Foundation | Visitor-query candidate |
| --- | ---: | ---: |
| World update p95 / p99 | 10.0 / 19.6 ms | 9.8 / 17.9 ms |
| World update maximum | 80.4 ms | 70.1 ms |
| Driving updates >50 ms | 2 | 2 |
| Sum of measured update CPU | 12,839.5 ms | 12,471.5 ms |
| Drain wall time | 16,678.0 ms | 10,961.7 ms |
| Drain updates | 2,156 | 1,567 |
| Drain maximum | 122.2 ms | 102.8 ms |

This removes per-record iterator result allocation while retaining Float64
bounds, original tie order and dynamic distance contraction. Existing arrays
and generator APIs remain available. 3,021 ordered queries, 6,800 exact surface
parity queries, and cache eviction/membership tests pass. One pair is not a
variance-controlled hardware claim; completed upload counts also differ slightly
with scheduling. Remaining >50/>100 ms events fail the sustained-performance gate.

An exact-coordinate terrain/grade cache was tried and **removed**: p95/p99 worsened
10.2/16.5 → 10.6/19.1 ms, with worse maximum/drain time and only ~20% hit rate.
Its source/patch and both traces are retained in `rejected-exact-cache.json.gz`
and `cache-*.json.gz`. It is not part of the runtime.

`hitch-diagnostic-*` is a later sampling-profiler run concurrent with correctness
tests, not the matched comparison. It identifies continued spatial queries,
understory updates and ~1.59 s of sampled GC across a 56.48 s trace. Sampling
and concurrent work inflate timings. This does not establish the cause of the
user's minutes-later deterioration or justify blaming every spike on GC.

## Original-size texture candidate

Only `?textures=compressed` enables the new loader. Normal play keeps the original
TextureLoader and original files. Sixteen previously admitted maps pass offline
PSNR/normal-angle/alpha-coverage and transfer-growth thresholds, with complete
mip chains and physically consistent image orientation. Rejected road-colour,
road-normal and leaf candidates remain original art; a much larger UASTC road
variant was also rejected. Source/output hashes and quality metrics are recorded.

- Existing source files: 12,947,594 bytes; accepted KTX2: 13,656,436 bytes.
- **Download cost increases 708,842 bytes**, plus the ~585 KiB pinned decoder.
  Do not describe this as a network or startup win.
- Distinct-map estimate: RGBA+mips 117,440,476 bytes → BC7+mips 29,360,672 bytes.
- Actual city Three texture allocation estimate: 422,447,274 → 310,627,147 bytes,
  **111,820,127 bytes (~106.6 MiB) lower**, with 202 textures in both captures.
- Actual rainy-forest estimate: 334,009,914 → 255,735,823 bytes, ~74.6 MiB lower,
  with 209 textures in both. Asynchronous geometry buffer allocation differs
  slightly between forest runs; these are not identical-work timing samples.

`texture-native-probe.json` verifies all 16 maps actually transcode and upload
as compressed textures, zero original fallbacks, correct orientation and native
sample comparisons (minimum native-probe RGB PSNR 34.03 dB). An initial rejected
probe silently used original files because r187's KTX2 parse API is callback-based;
that integration was fixed, and the failed report is retained separately. Offline
source-image admission and sampled native presentation error are different metrics.

`city-compressed.json.gz` and `forest-*.json.gz` are full native WebGPU game smokes
at 640×360, SwiftShader, two input frames, no recorded application/device/local
asset error. Forest day-state is dusk with rain 0.85. This is **not a complete
journey, mature wet-film check, 1080p art approval, hardware FPS result or soak**.
The city run overlaps correctness testing during its final frames; no startup
or performance conclusion is taken from it. Both forest runs explicitly record
concurrent correctness context. All screenshots are raw game output.

Visible critique: distant forest trees remain pale and some crowns read thin;
the cabin is dark. Neither texture compression nor tiny stills establishes the
requested Max Payne-like cinematic quality. No extra grading was applied.

Loader owner: three requests, two decoder workers, 96 queued jobs maximum,
20 s decode timeout; world/material owners retain textures. Unsupported adapters,
wrong hash, decode failure and missing files fall back to originals. Late results
are retired, queued promises reject on disposal, workers retire after opening.
BC/ASTC/ETC adapter coverage, moving foliage/glass quality and hardware decode/
render timings remain unqualified. No quality/resolution/density reduction.

## Spatial package prototype

`regions.json` records a candidate built outside `public` under `/tmp`; it does
not select or deploy a new county. 300 real 1,024 m regions, 160 m ownership halos,
33,370 preserved parcel IDs/ordinals; exact full-manifest reassembly asserted.
Only `decay`, `rooms`, `signVariant`, `litWindows` move to regional detail. All
other values, including physical massing/footprints/roads/terrain, stay in the
safety/proxy core. This avoids inventing a lossy physical descriptor.

The compressed manifest only drops 10,514,104 → 10,087,401 bytes. The conservative
split is **insufficient for the startup target**. Index is 23,701 bytes and all
regional payloads total 651,702 bytes. Most of the 56.5 MB county is still needed.
Runtime wiring, a meaningful safety-core split and complete local opening remain
implementation work; this unused candidate protocol is not a shipping saving.

Delivery owner: two requests, 24 desired regions, 12 MiB serialized decoded
resident-detail budget, 2 MiB decoded / 4 MiB encoded per packet, 15 s timeout.
Budgets refer to serialized payload estimates, not total JavaScript heap. Tests
cover exact reconstruction, halo ownership, missing parcels, wrong hash/version,
safety-field replacement, encoded/decompression limits, stale cancellation,
disposal and explicit retry. Missing detail never mutates physical data.

## Complete physics journeys and actual support repair

`pilots.json` and `PILOT-SHOT-DECK.md` freeze exact four-pilot addresses/lighting.
Keeper/Grove: both travel directions, actual receiving road, photo spur, stopped
car, reverse out, onward circulation and return; ~7.84 km total, zero recovery.
The harness now follows relocated sites' real receiving roads instead of the
legacy trunk. Native journeys additionally require an actual saved Polaroid;
a screenshot alone cannot pass. Unit tests reject movement, recovery, invalid
photo dimensions and duplicate acknowledgement. These tests are not photographs.

Return Crossing: the first two proposed parking manoeuvres failed support near
the apron. Diagnostic samples found county grading lowering the existing
foundation by ~2.7 m outside the central lane. The old hard-coded central-lane
photo stop had hidden this. `return-crossing-*-failed.json` preserves those runs.

The fix protects **only this demonstrated existing apron footprint**, feathered
12 m beyond its boundary, from the later county cut/fill pass. No new building,
pavement, road or site relocation. A 513-point regression fails before the fix
and has zero measured support gap afterward; actual county driving lanes are
excluded from that footprint and the underpass retains ~9 m clearance.
`return-crossing-fixed.json` records both complete ordinary-control drives:
2,480.10 m / 470.68 s and 2,481.22 m / 471.02 s simulation, zero recovery.

Combined, the three pilots have ~12.8 km of complete production physics drives.
This is not rendered acceptance. Mere City's selected release has no civic plan
or defined safe off-lane stopping circuit. Native day/dusk/night reviews,
photographs and complete fourth pilot remain open.

## Test failures and genuine prerequisites

See `checks.json` for exact run statuses, provenance and reruns:

- Initial quick sweep: 161/172 passed; 11 failures. The road-profile fixture was
  subsequently corrected and passed, leaving ten original failed checks.
- World sweep: 10/11 passed; corrected rollover timing subsequently passes.
- County checks: 9/10 passed, including five reused passing static checks and
  five fresh driving checks. Roadworks-2 still fails identically on main.
- Ten targeted final-source checks pass, including the new photo barrier and
  apron support, query parity, compressed textures and bounded region protocol.
- Production build passes; the existing large-chunk warning is retained.

The eleven remaining failed checks (ten quick, one county) are baseline failures
or missing historical evidence. They remain open; this is not an all-green suite:


- Selected road curvature and River of Hills graph mismatch with the newer
  proposed network; the sharper atlas has not been selected.
- Missing ignored historical rail and badlands capture fixtures. They were
  searched for; no fabricated historical evidence is substituted.
- Keeper support discrepancy 0.0503547 m versus the 0.05 m assertion. Continuous
  route controls passed; the tolerance is not relaxed or the roads rebuilt.
- River recognition return-cache expectation.
- Native handbrake/handling/traction-assist expectations on the merged Dot tune.
- Roadworks-2 outbound starts outside its narrow test lane after settling:
  1.12793094 m error at station 0, reproduced identically on unchanged main.
  The fixture aborts before later district journeys; those skipped journeys
  are not silently counted as passed.
- Recorded-car roster/budgets still expect 11/300 KB/<6 MB; merged manifest has
  13 clips/346,476 bytes/7,330,292 decoded bytes. Clips were not removed or the
  budget silently raised to make the test pass.

The road-profile test had a demonstrable fixture defect: a fixed
8.38 m cutoff classified a supported wheel beyond it as bare terrain, although
the actual edge is ragged in Z. It now reads the existing cross-section bounds;
the 0.025 m contact tolerance remains unchanged and the full test passes.

The broad world run also failed its historical 90-frame rollover expectation.
A native physics trace shows roof contact is detected, but begins after the
initial airborne fall; recovery occurs at frame 94, after the unchanged 1.2 s
grounded delay. The fixture now measures that contact interval, asserts no
airborne reset and retains a bounded recovery deadline. No runtime recovery
behaviour was changed. `rollover-diagnostic.json` retains the observation.

No hardware-GPU browser runner is connected here (adapter reports SwiftShader).
Thus real GPU budgets, native hour-long plateau, moving 1080p material review and
all-hardware qualification cannot pass here. External radio streams, analytics
and controller signalling were unavailable in the network-isolated native
harness; this is separate from application defects. This is **not the only remaining
work**: regional runtime/GPU-ready publication, the city circuit, weather/audio/
handling refinement and the later expansion/release stages still require
implementation and their stated acceptance gates. Broad regressions and missing
fixtures also remain visible. No universal performance percentage is claimed.

The final production build passes with Vite’s existing large-chunk warning.
The quick sweep began before the narrowly scoped Return Crossing fix; final
513-point apron coverage and both complete Return Crossing drives validate that
change. Targeted final-source tests and corrected fixture reruns are recorded
separately, rather than relabeling the earlier broad sweep as a final all-pass.
The duplicate county-atlas rerun was stopped after its earlier successful quick
sweep; remaining county checks ran separately with reused results identified.

Before pushing, `vercel.json` disables Git deployments for this feature branch
only. This keeps the authorised Git save from automatically deploying a gated
preview. Production branch settings are untouched.

Rollback: omit `textures=compressed` to keep original delivery; no candidate
region release is selected. Revert individual branch commits to remove query or
Return Crossing changes without touching saves or unrelated main work. No merge
or deployment has occurred.
