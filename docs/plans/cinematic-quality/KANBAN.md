# Cinematic quality kanban

Updated 7 December 2026. Main rechecked at `783a59e`; branch
`feat/atmosphere-and-visible-world`, preserving continuation `d15aa42a`, foundation `60ff8c5` and Dot’s
merged work. **The program is incomplete; no main merge or production promotion.**

8 December: [approved June voice A and small yellow subtitles](evidence/june-a-app/README.md)
are integrated for a playable preview of the implemented branch work.
This preview is not acceptance of the remaining cinematic or hardware gates.

[Open the private review on your phone](https://chatgpt.com/space/page_bdf78c60276c81919f5122f3f2e8858d) · [Offline before/after sliders](REVIEW.html) · [Latest repairs](evidence/regression-repairs/README.md) · [Execution](EXECUTION.md) · [Plan](PLAN.md) · [Gates](VALIDATION.md)

The preceding batch repaired the eleven failing checks (174/174 broad checks plus the new clutch check): authored road support, parking-clutch behaviour, bounded recorded audio, and obsolete test fixtures. Production-car journeys were revalidated. The earlier query, texture and regional-package work is retained. These repairs do not close the full cinematic or performance gates.

## Current atmosphere pass

[Scope and gates](ATMOSPHERE-PASS.md) · [Actual captures and validation](evidence/atmosphere-pass/README.md) · [Current forest slider](evidence/atmosphere-pass/review.html). CQ15, CQ20, CQ21 and CQ25 now have implemented substeps: bounded overgrowth, passing showers, audio variation and an opt-in visible June at the verified turnout. Their full visual/journey gates remain open; the queued table below describes remaining qualification, not absent source code.

The current source (`9a555be`) passes 178/178 regression checks, the production
build, targeted audio/browser lifecycle checks and both Return Crossing parking
interaction drives. Native forest camera switches and June captures pass at
640×360 on software WebGPU. Hardware performance and long-session gates stay open.

## In progress

| ID | Item | Gate | Depends on |
| --- | --- | --- | --- |
| CQ01 | Capture fresh startup, frame-time and long-session baseline | G0 | CQ00 |
| CQ02 | Freeze noir shot deck and four pilot journeys | G0 | CQ00 |
| CQ03 | Diagnose degradation and audit resource ownership | G1 | CQ01 |
| CQ04 | Repair demonstrated lifetime and queue failures | G1 | CQ03 |
| CQ05 | Design and validate spatial package format | G2 | CQ01 |
| CQ06 | Implement complete local opening and safe regional delivery | G2 | CQ04, CQ05 |
| CQ12 | Deliver mipmapped GPU-compressed texture tiers | G3 | CQ06, CQ11 |
| CQ28 | Deliver accessible before/after evidence and release decision | G6 | CQ27 |

## Queued by dependency

| ID | Item | Gate | Depends on |
| --- | --- | --- | --- |
| CQ07 | Move expensive deterministic preparation offline or to workers | G2 | CQ03, CQ05 |
| CQ08 | Stage GPU resources before publishing visible objects | G2 | CQ04, CQ07 |
| CQ09 | Predict approaches, forks and reversals within budgets | G2 | CQ06, CQ08 |
| CQ10 | Make silhouettes, LOD and atmospheric visibility agree | G2 | CQ09, CQ02 |
| CQ11 | Protect sharp presentation and stable quality recovery | G3 | CQ04, CQ10 |
| CQ13 | Calibrate shared PBR material families and weathering | G4 | CQ02, CQ12 |
| CQ14 | Ground terrain, roads and sparse volumetric props | G4 | CQ10, CQ13 |
| CQ15 | Improve forest/grass mass and qualify meshlets selectively | G4 | CQ10, CQ12, CQ13 |
| CQ16 | Unify moving fog, clouds and mountain separation | G4 | CQ10, CQ11, CQ02 |
| CQ17 | Make practical lights and shadows illuminate the world | G4 | CQ13, CQ16 |
| CQ18 | Refine water and cinematic post without losing clarity | G4 | CQ11, CQ16, CQ17 |
| CQ19 | Prototype realistic windshield beads, rivulets and wiper film | G4 | CQ08, CQ11, CQ13 |
| CQ20 | Connect exterior rain, shelter, ripples and tyre spray | G4 | CQ09, CQ16, CQ19 |
| CQ21 | Finish recorded driving and quiet weather soundscape | G4 | CQ01, CQ20 |
| CQ22 | Calibrate sedan weight, suspension, slip and controls | G5 | CQ01, CQ04 |
| CQ23 | Qualify curved atlas, all site mouths and road support | G5 | CQ00, CQ09, CQ22 |
| CQ24 | Complete four cinematic pilot journeys | G4 | CQ14, CQ15, CQ18, CQ20, CQ21 |
| CQ25 | Integrate Second Bell as a separately qualified optional encounter | G5 | CQ21, CQ23, CQ24 |
| CQ26 | Consolidate ownership and remove verified dead paths | G6 | CQ25, CQ29 |
| CQ27 | Qualify hardware, 60-minute soak and native feature regression | G6 | CQ26 |
| CQ29 | Expand proven quality across the county and all twelve sites | G5 | CQ23, CQ24 |

## Done

| ID | Item | Gate | Depends on |
| --- | --- | --- | --- |
| CQ00 | Reconcile main, Dot work and historical evidence | G0 | — |

## Open acceptance gates

- G0: four exact pilot addresses and shot direction are frozen; Mere City still
  lacks a verified off-lane photo circuit. Hardware/long-session baseline is open.
- G1: isolated lifetime/query fixes pass, but recurring CPU hitches remain and
  minutes-later deterioration has not been reproduced or resolved.
- G2: the regional candidate preserves 33,370 parcel identities and all physical
  data, but the conservative split saves only 0.41 MiB of its manifest. Runtime
  regional opening, GPU-ready publication and predictive visibility remain work.
- G3: 16 opt-in compressed maps retain original dimensions and lower tracked city
  texture allocation by 106.6 MiB. Network transfer increases; no startup or
  hardware performance win is claimed. Motion and adapter qualification are open.
- G4–G6: about 12.8 km of complete production-physics visits across three pilots
  pass both directions, without recovery. These are not rendered journey passes.
  Cinematic materials/weather/audio, handling, all-site expansion and final
  release qualification remain gated. The curved atlas and Second Bell are not
  selected by this branch.

## Evidence and access

The private Page uses persistent, access-confirmed image files. The offline review
embeds its four images; 1440 px and 390 px responsive checks passed. This does not
prove manual phone-client rendering or a live game deployment. Captures are raw
640×360 software-WebGPU correctness frames, not AAA after shots or hardware FPS.

The [regression repair report](evidence/regression-repairs/README.md) tracks the eleven failing checks, actual repairs and explicit fixture/acceptance corrections. Earlier failures remain in the continuation report. The three pilot journeys have been revalidated at the actual 1,350 kg production mass; the earlier 750 kg fixture results remain historical.
Existing L03 hardware work maps to CQ01/CQ27, L04 regional delivery to CQ05–CQ09,
and E01 Keeper tolerance reproduction to CQ23. No tolerance is silently weakened.
