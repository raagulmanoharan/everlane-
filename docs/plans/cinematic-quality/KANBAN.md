# Cinematic quality kanban

Updated 7 December 2026. Main inspected at `783a59e`.

**Planning only.** No runtime changes, new gameplay captures, merge or deployment in this pass.

[Full plan](PLAN.md) · [Acceptance gates](VALIDATION.md) · [Machine-readable backlog](BACKLOG.json)

The user confirmed the recent Dot work is included. Earlier November reports remain historical; their pending hardware/regional-download work is carried forward.

## Ready to start

| ID | Item | Gate | Depends on |
| --- | --- | --- | --- |
| CQ01 | Capture fresh startup, frame-time and long-session baseline | G0 | CQ00 |
| CQ02 | Freeze noir shot deck and four pilot journeys | G0 | CQ00 |

## Queued by dependency

| ID | Item | Gate | Depends on |
| --- | --- | --- | --- |
| CQ03 | Diagnose degradation and audit resource ownership | G1 | CQ01 |
| CQ04 | Repair demonstrated lifetime and queue failures | G1 | CQ03 |
| CQ05 | Design and validate spatial package format | G2 | CQ01 |
| CQ06 | Implement complete local opening and safe regional delivery | G2 | CQ04, CQ05 |
| CQ07 | Move expensive deterministic preparation offline or to workers | G2 | CQ03, CQ05 |
| CQ08 | Stage GPU resources before publishing visible objects | G2 | CQ04, CQ07 |
| CQ09 | Predict approaches, forks and reversals within budgets | G2 | CQ06, CQ08 |
| CQ10 | Make silhouettes, LOD and atmospheric visibility agree | G2 | CQ09, CQ02 |
| CQ11 | Protect sharp presentation and stable quality recovery | G3 | CQ04, CQ10 |
| CQ12 | Deliver mipmapped GPU-compressed texture tiers | G3 | CQ06, CQ11 |
| CQ13 | Calibrate shared PBR material families and weathering | G4 | CQ02, CQ12 |
| CQ14 | Ground terrain, roads and sparse volumetric props | G4 | CQ10, CQ13 |
| CQ15 | Improve forest/grass mass and qualify meshlets selectively | G4 | CQ10, CQ12, CQ13 |
| CQ16 | Unify moving fog, clouds and mountain separation | G4 | CQ10, CQ11, CQ02 |
| CQ17 | Make practical lights and shadows illuminate the world | G4 | CQ13, CQ16 |
| CQ18 | Refine water and cinematic post without losing clarity | G4 | CQ11, CQ16, CQ17 |
| CQ19 | Prototype realistic windshield beads, rivulets and wiper film | G4 | CQ08, CQ11, CQ13 |
| CQ20 | Connect exterior rain, shelter, ripples and tyre spray | G4 | CQ09, CQ16, CQ19 |
| CQ21 | Finish recorded driving and quiet weather soundscape | G4 | CQ01, CQ20 |
| CQ24 | Complete four cinematic pilot journeys | G4 | CQ14, CQ15, CQ18, CQ20, CQ21 |
| CQ22 | Calibrate sedan weight, suspension, slip and controls | G5 | CQ01, CQ04 |
| CQ23 | Qualify curved atlas, all site mouths and road support | G5 | CQ00, CQ09, CQ22 |
| CQ25 | Integrate Second Bell as a separately qualified optional encounter | G5 | CQ21, CQ23, CQ24 |
| CQ29 | Expand proven quality across the county and all twelve sites | G5 | CQ23, CQ24 |
| CQ26 | Consolidate ownership and remove verified dead paths | G6 | CQ25, CQ29 |
| CQ27 | Qualify hardware, 60-minute soak and native feature regression | G6 | CQ26 |
| CQ28 | Deliver accessible before/after evidence and release decision | G6 | CQ27 |

## Done — planning verification only

| ID | Item | Gate | Depends on |
| --- | --- | --- | --- |
| CQ00 | Reconcile main, Dot work and historical evidence | G0 | — |

## Evidence still required

- Fresh native hardware startup and 45–60 minute performance baseline; no current universal FPS claim.
- Complete immutable curved-atlas availability and all site-access gates before promotion.
- Actual gameplay references and moving review for the four pilots; no generated concepts as after-images.
- Measured CPU/GPU/allocation budgets and all final rendered journeys.
- Second Bell remains a separate opt-in draft until its route/audio/presentation pass.

## Historical open-item mapping

- L03 hardware qualification → CQ01 and CQ27.
- L04 spatial regional delivery → CQ05–CQ09.
- E01 Keeper support tolerance → reproduce on the current atlas in CQ23.

Completed status means its stated evidence exists. Dependency order, not numerical ID alone, determines execution. The CQ29 expansion deliberately follows the four CQ24 pilots and CQ23 access decision.
