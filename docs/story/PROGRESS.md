# West Reach · Story Mode V6

[Sole narrative brief](../elsewhere-narrative/STORY_MODE_V6.md) · [Owners and phases](IMPLEMENTATION_PLAN.md) · [Script](SCRIPT.md) · [Assets](ASSET_REGISTER.md) · [QA and limitations](QA_REPORT.md)

**Implemented** means code or assets are present. **Tested** refers to the stated automated checks. **Driven** means a path was exercised in the actual browser build with Jolt. **Seen** means a rendered frame was inspected. Neither label implies a hardware benchmark or blind player approval. Scene numbers and statuses are internal only.

## Phase 5 · Preview review

[Review, evidence and limitations](QA_REPORT.md#phase-5) · [Approach controls](../../src/narrative/pull-in.js) · [Jolt and camera rehearsal](../../tests/story-v6-pull-in.mjs)

- **Implemented** · Both riders start a short automatic arrival on a safe pass. The stop and belt remain physical. The player drives away and decides where to stop later.
- **Performed** · 44 revised recordings including a separate Stranger, linked phrases and breath edits. Two independent listening passes covered the full script. Two visual reviewers received sampled gameplay without the script or implementation notes.
- **Driven** · [Full opening, both riders and continuation](evidence/p5cut.json) at a 51 km/h target. The photographer's approach began at 12:20, the Stranger's at 33:55. Both driver brake inputs were zero. [20-minute follow-up](evidence/p5final.json) and [first rider missed](evidence/p5solo.json) passed separately.
- **Tests** · [67 groups](evidence/p5checks.json) plus 140 coastal combinations. [Short reference run](evidence/phase5.json) measured 189 final calls, 412,047 triangles and median 59.65 ms CPU on software WebGL. Mobile hardware sign-off is open.
- **Rechecked** · [Upland approach and belt](QA_REPORT.md#ridge-and-buckle-recheck). Forest filtering removed the sky streaks on the sampled approach. The clasp is now visible. Review the open-looking grip, wrist bend and distant silhouette during the next character pass.
- **Open** · Check the final deliveries with live cabin sound on a phone speaker, inspect hand and coat contact at display speed and test a sustained drive on an actual iPhone. The blind reviews cover different iterations. Later corrections are recorded separately.

## Existing V6 journey evidence

The [check register](evidence/checks.json) covers 66 passing groups. Both [declining both rides](evidence/full-solo.json) and [taking both rides](evidence/driven.json) reached continuing play on the in-browser physics simulation. Only selected checkpoints were rendered on the full passes. Hardware performance and a real-time uninterrupted hour remain open. The Phase 5 review above supersedes the original listening status.

| Time | Scene and owner | Conditions and fallback | Picture and sound | Evidence and open work |
| --- | --- | --- | --- | --- |
| Shared | Modes, map, saves · Lead, A, B | V6 slot in Story Mode only. Retain old slots and Free Roam bookmarks. | Quiet travelled map, no Story Mode destination browser. | Tested slot protection and mode switching, road survey and desktop/mobile web map. Physical device checks open. |
| 0–0:45 | Opening · D | First play or explicit replay. Skip at any time to a parked car. | Black room, chair/page, rain, sedan, empty seat and pane, road, title. 15 takes. Key by player. | Seen and driven. Full and skip paths. Check speaker delivery on hardware. |
| 3–5 | 01 Window · A, B, D | After 120 driving seconds at a hidden coast. Defer to a suitable approach if turned around. | Glass hesitates, sea enters before coast. Four lines. | Driven both paths. Both window events passed a 140-case speed, opening and reload sweep. [Side view](evidence/window.jpg). |
| 7–9 | 02 Familiarity · A, B | Authored turn ahead. Wait for reveal. Expire without it. | Four lines over the actual bend. | Driven, both paths. |
| 10–20 | Photographer · A, B, C | Automatic coastal arrival on a safe approach. Hold two seconds before boarding. Allow a miss. | Raised hand, tracking camera, SLR at wet glass, dashboard cut, visible belt and shutter. 14 lines. | Driven both paths. Glass and dash inspected. Revised roadside site driven at 12:20 and departure at 15:17. Parked and unseen exits tested separately. |
| 12+ | 03 Second photograph · A, D | At least 120 s after departure, alone and quiet. Cancel after subsequent boarding. | Same shutter once. No camera effect. | Driven with and without passenger. Save/restore tested. |
| 20–23 | 04 Red house · A, B | Only if trees and suitable empty plot. Restore when out of sight or stay absent. | Four lines, muted red cottage. | Driven at 22:02 on the focused middle pass. [Empty](evidence/empty.jpg) and [remembered](evidence/cottage.jpg) are posed comparisons. |
| 23–27 | 05 Cinema · A, B | Screen or adapted frontage in view. Skip if missed. | Three lines. The Long Afternoon marquee. | Driven at 23:31 and correctly skipped on an early arrival. [Marquee](evidence/cinema.jpg). |
| 27–30 | 06 Driver · A, D | Quiet driving with engine running. Leave radio unchanged. | Four lines and existing motor. | Driven with motor running in both middle passes. |
| 30–40 | Stranger · A, B, C, D | Automatic upland arrival. Wait 30 s of driving. Miss or leave unseen. | Separate synthetic voice, 19 lines, same page after Wait. | Driven both branches. First simulated stop correctly vetoed near junction. Departures at 38:26 on the focused drive and 37:59 on the complete run. |
| 40–50 | 07–10 Observation · A, B | New road, voluntary stop, facility approach. Only destination essential. | Road, stop, North Meridian and destination takes. | Driven through unfamiliar road, Meridian and destination. Voluntary stop tested with controlled inputs. [Facility](evidence/meridian.jpg). |
| 50–55 | Reveal · A, D | After quiet driving. | First use of June, returning room, five seconds of car alone. | Recorded and driven on both complete passes, including the driver's reply. Dry review complete. Check the live mix. |
| 55–57 | Last memory · A, D | No progression tasks. | Distant fog and map fade, quiet loss, eight seconds black. | Driven on both full passes. [Blackout](evidence/black.jpg) and [second key](evidence/second-key.jpg) inspected. The silent interval and held actor are covered by tests. |
| 57+ | Restart and final window · Lead, A, B, D | Restore at the recorded bend only under black. Driver turns key. | Same pane, regulator and sea. Title after quiet driving, credits and continuing drive. | Driven to continued play at 58:06 solo and [58:08 with both riders](evidence/continued.jpg). Tested fresh, reloaded and damaged addresses. Continuous real-time verification open. |

The production credits, timed study media and earlier work registers are kept outside the runtime. [V3 register](../elsewhere-narrative/progress/remaining.md) preserves historical decisions and hardware debt only.
