# Execution journal

## Continuation — 7 December 2026

Branch `feat/cinematic-quality-continuation` follows the preserved foundation.
Main was freshly fetched at `783a59e`. The full CQ00–CQ29 program remains
incomplete, and no merge, deployment or draft-atlas promotion was performed.

- `3354634`: ordered road-query visitors reduce per-record allocation with exact
  surface parity. Matched CPU p95/p99 10.0/19.6 → 9.8/17.9 ms, but recurring
  hitches still fail the gate. A slower coordinate cache was rejected and removed.
- `3d2275a`: repairs Return Crossing’s existing apron after real continuous
  drives demonstrated a support drop; adds actual photo-stop and saved-photo
  requirements. Three pilots now total about 12.8 km of complete physics drives
  in both directions, with no recovery. Native rendered journeys remain open.
- `981a9a0`: opt-in mipmapped compressed textures retain original dimensions;
  tracked city texture allocation is 106.6 MiB lower. Sixteen native transcodes
  pass without fallbacks. Transfer grows by 708,842 bytes plus the decoder, so
  this is not a startup saving. Default texture delivery is unchanged.
- `5097296`: bounded immutable regional detail protocol and exact reconstruction
  across 33,370 parcels. The conservative 0.41 MiB manifest saving is insufficient;
  the prototype is not wired into play or selected as a release.
- Broad test receipts retain all failures. Road-profile edge and rollover-timing
  fixtures were corrected against actual geometry/contact, without changing
  their runtime tolerance or recovery behaviour. Baseline failures remain visible.

[Detailed continuation evidence and remaining work](evidence/continuation/README.md) ·
[Private phone-accessible review](https://chatgpt.com/space/page_bdf78c60276c81919f5122f3f2e8858d) ·
[Offline before/after sliders and full board](REVIEW.html).

All images are actual game output. The only available adapter is SwiftShader;
no hardware FPS, hour-long stability, 1080p art approval or complete native
journey claim follows from these diagnostics. Regional opening, GPU publication,
city circulation and the visual/weather/audio work remain implementation tasks
as well as acceptance gates.

## Foundation — retained historical execution record

Started 7 December 2026 on `feat/cinematic-quality-foundation`, based on planning
commit `b9f3f68` and main `783a59e`. The original source is preserved in a detached
baseline worktree. The selected county remains `269e4d3d…b26800`. No merge,
deployment, release selection, asset replacement or destination relocation.

This is an **in-progress implementation report**, not completion of CQ00–CQ29.
The image, long-session and hardware gates remain open.

Evidence and reproduction commands are in
[the foundation report](evidence/foundation/README.md). Raw reports retain their
original result fields, with known reporting limitations explained alongside.
Main was rechecked during execution and still points to `783a59e`.
Runtime changes are saved in `ae864a3`; the final native source hash is
`af645808b485b9393e9457737ea3993a6dd11e7e7a6b7f424c6a9981de2333d4`.

## Implemented and checked

- **CQ04, glass ownership:** one pre-glass source per camera render/target;
  size/type/colour-space changes retire the old texture. Material disposal
  retires the final copy and restores owned mesh hooks/attributes. Borrowed
  geometry/textures remain with their owners. Rebinding is idempotent. Wiper
  rotations reuse a quaternion. Four failure-contract tests pass, including ten
  photo/driving resize cycles and a failed copy followed by retry.
- **CQ01/CQ03, diagnostics:** opt-in `?qa=1&stream-trace=1` records fixed phase/
  subsystem counters and a bounded ring of 128 slow CPU slices. It is absent
  during ordinary play. `__everwild.streamingDiagnostics()` reads a snapshot.
  The native profiler now includes scripts, WASM and document resource timing,
  reports resource-buffer overflow and bounds/disconnects its startup observer.
- **CQ04, terrain construction:** four expensive vertex samples per generator
  slice instead of sixteen; cavity shading yields in blocks. Fixed-size arrays
  replace growing intermediate arrays. Double-precision colour intermediates
  preserve the original final Float32 values. Near/far fixture hashes match main
  byte for byte across positions, normals, UVs, colours, masks and topology.
- **Capture tooling:** explicit final-post render-target readback produces
  verified nonblack native images when the headless compositor returns black.
  This adds no ordinary-frame capture work or permanent target. Captures retain
  the complete native post chain and are not externally graded.
- **Queue validation:** the CPU profiler now uses the same all-queue predicate
  to stop and report completion, including distant terrain. Previously its
  result field could report completion when only nearby work had finished.
  The bounded drain limit can be extended to 8,000 updates for this check.
- **Loading failure copy:** removed the stale WebGL 2 advice. Unsupported WebGPU
  still receives the renderer's specific compatibility message.

## Fresh observations

The available adapter is Chromium **SwiftShader**, a software WebGPU fallback.
All native frames below are correctness evidence, not Windows/Mac hardware FPS.
The native runs used 640×360 diagnostic output, the existing full scene tier,
native cockpit, fixed nonwinter wet overcast inputs and the same Mere City lane.
They are not high-resolution visual-quality qualification. No resolution policy,
fog density, tree density, lighting or material artwork was reduced.

1. A native baseline and the glass candidate both booted and submitted ordinary
   keyboard/RAF driving frames without recorded device/runtime/asset errors.
   The final implementation passed the same check after terrain changes, with
   stable source and no recorded errors. These were **two-frame smokes**, not
   complete journeys. The matched initial
   cockpit PNGs have the identical SHA-256
   `f188f75312e7ea65ebca4256c8fb24d070f1e0520bf2dd3bcec4af4e1d205625`.
2. The current sedan has **one merged glass mesh**. Multiple-pane fixtures prove
   the shared-source contract, but that optimisation does not reduce normal
   per-frame copies for this particular asset. The cleanup defect is real;
   it has not been established as the cause of minutes-later deterioration.
3. The candidate passed native Escape/menu, notebook, county map, resume,
   Polaroid entry/shutter, local save, gallery readback and photo exit. The
   photograph was inspected. The harness limited its sensor to 768×576; this
   does not qualify full 11 MP capture or persistence across browser restart.
4. Before the terrain change, a continuous 301 m Jolt town-route check completed
   2,209 updates, zero recoveries and zero missing near-road coverage samples.
   CPU-only World.update p95 was 12.5 ms, p99 24.5 ms, maximum 241.9 ms; eight
   updates exceeded 50 ms. A terrain generator step reached 219.8 ms. A shared
   deadline cannot interrupt such a step. This run had diagnostic CPU profiling
   enabled and **did not render the scene**. Its final 300-update drain did not
   complete. A successful route/measurement is not a hitch-free pass.
   A subsequent pair without CPU sampling completed the same route. Original
   World.update p95/p99 were 12.5/30.2 ms; the final candidate measured 10.4/16.3
   ms. Terrain slice p95 fell from 3.6 to 1.0 ms. The final candidate's complete
   drain recorded every queue empty and 81 resident tiles, with 525 tree records.
   **This is not a full performance pass:** an earlier candidate hit 156.6 ms
   while driving, the final one hit 128.3 ms during drain, and complete far-reserve
   preparation took longer after stopping (17.9 s versus 7.3 s). Stable retained
   coverage is preserved while replacements finish; predictive readiness still
   needs work. See the report for all runs, including the intermediate incomplete
   drain whose old result field incorrectly implied all-queue completion.
5. The released county alone requires **56,544,710 encoded bytes**. Its manifest
   expands to **67,794,422 bytes**, including 33,370 parcel records. Parcel values
   affect grading and collision, so dropping them without safety descriptors is
   unsafe. The existing lossless transport encoder already exists; rebuilding
   that prior work is not a new optimisation. The sharper/packed draft release
   remains gated by its access and completeness checks.
6. The local development boot reported 140,104,988 encoded same-origin bytes:
   56,544,710 world; 61,963,301 assets; 19,564,690 scripts; 2,024,728 WASM and URL
   wrappers; 7,559 document. Development module sizes are **not production bundle
   sizes**. This includes completed resource entries at opening, not future
   audio/radio transfers or an exact wire capture. The 20 MiB target is unmet.
7. At the baseline opening, Three tracked 658,542,016 resource bytes, including
   422,447,274 texture bytes. Initial mapped-buffer allocation traffic was about
   231 MB. These are Three/allocation estimates, not device-wide VRAM readings.
   Reducing screen pixels alone cannot resolve this largely fixed asset cost.

## Ownership review

| Resource | Current owner and retirement | Evidence / remaining qualification |
| --- | --- | --- |
| Terrain and authored geometry | Chunk/site owner; `releaseChunk`, independent site retirement | Lifecycle test; streamed town route. Five revisit loops still required. |
| Tree pages and jobs | Vegetation/botanical runtime; retired requests cancelled, empty pages disposed | Existing 320 MiB policy and two workers retained; cancellation/residency tests pass. `uncoveredAdmissions` exception needs long-session observation. |
| Grass instance buffers | Per-chunk pool; maximum eight retained per capacity; production uses one capacity | Pool test passes. Multiple-capacity growth was an unverified hypothesis, not a demonstrated production leak. |
| Car glass | One glazing owner; final texture retired on material/system disposal | New failure-contract tests and native preservation check. |
| Main post targets | Post owner; size reuse and explicit dispose | Existing photography resize test passes. Native full-size transient/return budget still required. |
| Shared materials/textures | World/material kits; released with world rather than each chunk | Source review; texture residency/compression remains a major open work item. |
| Recorded car sound | Driving audio/context owner; bounded two decode workers and three one-shots; dispose aborts jobs/stops voices | Existing ownership inspected; new listening and long-session audio gates pending. |
| Signs | World-level material maps; disposed with world | Need measured county-wide fill/plateau. Do not dispose a material still referenced by resident chunks. |
| Telemetry | Optional bounded CPU diagnostics, existing bounded GPU timing/frame rings | Unit tests; no full-scene traversal or readback in an ordinary frame. |

## Evidence classification and limitations

- The first isolated baseline attempt used symlinked dependencies and failed a
  Vite WASM import. Installing the same lockfile in the baseline checkout fixed
  it. This was a local test setup failure, not evidence of a released game bug.
- Headless compositor PNGs were all black. They are rejected captures; explicit
  native post-target readback and the native photograph succeeded.
- External HTTPS is deliberately unavailable in the native harness. Radio
  stations, peer signalling and analytics availability are not qualified by it.
- The original visual audit and old November screenshots remain historical.
  The coastal concept inspected for direction is explicitly **concept art**.
- No 45–60 minute rendered soak, hardware GPU comparison, dusk/night pilot or
  complete receiving-road → site → photo stop → exit journey has passed here.
  No AAA-complete, 90%-complete or universal FPS claim follows from these checks.

## Next acceptance work

Attribute remaining indivisible queries/allocation stalls and qualify
repeated-region plateau before expanding visual cost. CQ05 requires a lossless
spatial package/safety contract; CQ06–CQ10 require complete opening, GPU-ready
publication and predictive coverage. CQ11–CQ24 still cover presentation,
compressed materials, vegetation, atmosphere/light, windshield/exterior rain,
audio, handling and complete cinematic pilots. Draft curved roads/Second Bell
remain separate gates; no draft is silently promoted.

Rollback is the unchanged main source/release. This branch can be abandoned or
its individual implementation commit reverted without rewriting the world,
photos, discovery IDs or saved addresses. Do not reset unrelated user work.


## Regression repair follow-up — 7 December 2026

User requested repairs to all eleven failed checks. See [repair evidence](evidence/regression-repairs/README.md) for demonstrated runtime defects, corrected fixtures, explicit handling acceptance changes and fresh production-car journeys. The branch is `fix/cinematic-regression-checks`; no merge/deployment. This is bounded correctness work, not completion of G1–G6.
