# West Reach · Story Mode V6

[Sole narrative brief](../elsewhere-narrative/STORY_MODE_V6.md) · [Owners and phases](IMPLEMENTATION_PLAN.md) · [Script](SCRIPT.md) · [Assets](ASSET_REGISTER.md) · [QA and limitations](QA_REPORT.md)

**Implemented** means code or assets are present. **Tested** refers to the stated automated checks. **Driven** means a path was exercised in the actual browser build with Jolt. **Seen** means a rendered frame was inspected. Neither label implies a hardware benchmark or blind player approval. Scene numbers and statuses are internal only.

## Scene direction

[Review, scores and frames](QA_REPORT.md#scene-direction) · [Checks](evidence/direction-checks.json) · [Listening test](evidence/listening.json)

- **Built** · The Photographer's request, camera and belt lead the first encounter. The Stranger waits in a fixed composition. A page turns. He looks up. A glance at the road separates matching occupied and empty profiles. The driver looks toward the Stranger as he boards. At the second ignition the left glove grips the key. The console, hand and case now have contact tests.
- **In the player's hands** · At the red house, the trees and driving direction determine what can be seen. The town and the research approach use actual doors, paths and light. The room goes quiet after the driver answers. The active driving camera and car continue through the conversation.
- **Driven** · [All 18 story entries completed](evidence/scene-b.json), including the voluntary stop and all 122 voice requests. The opening ran, both arrivals began at road speed without player braking and the drive resumed after credits. [Earlier skipped-opening drive](evidence/scene-a.json) covers the coast through the institute. These are accelerated browser drives with selected rendered frames.
- **Checked** · 23 narrative, 12 exploration and 32 phone groups passed. Eighteen focused runs cover the latest voice timing, camera and vehicle systems. The union is 80 distinct checks. Both window events and rolling credits passed 140 coastal speed combinations. The final offline mix includes 122 unique cues. [Release replay](evidence/replay-final-cut.json) and [another 58:25 drive](evidence/scene-f.json) passed. The latter includes the second key and continued driving.
- **Blind review** · [Combined scorecard](QA_REPORT.md#blind-review) gave story clarity 8.5, sound realism 6.5, visual realism 5 and performances 5 out of 10. [Software measurements](QA_REPORT.md#matched-cost) recorded 16-frame CPU medians of 70.9 ms for the previous preview, 86.9 ms on the first run and 73.8 ms on the isolated repeat. Check the 626.8 ms outlier on hardware.
- **Still open** · Confirm physical phone audio, sustained iPhone and Mac performance, fine finger and fabric contact at display speed, every camera occlusion and a first-time human playthrough. One unbriefed agent heard all 29 excerpts and then saw 47 numbered frames. The other passes separated sound and picture. Their feedback is evidence about those samples.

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
| 40–50 | 07–10 Observation · A, B | New road, voluntary stop, facility approach. Only destination essential. | Road, stop, North Meridian and destination takes. | Driven through unfamiliar road, Meridian and destination. [Voluntary stop](evidence/scene-b.json) and pull away triggered at 42:06 and 42:17 in the accelerated drive. [Facility](evidence/meridian.jpg). |
| 50–55 | Reveal · A, D | After quiet driving. | First use of June, returning room, five seconds of car alone. | Recorded and driven on both complete passes, including the driver's reply. The [review](QA_REPORT.md#scene-direction) covers the mixed cues and silence. Live device speakers still need checking. |
| 55–57 | Last memory · A, D | No progression tasks. | Distant fog and map fade, quiet loss, eight seconds black. | Driven on both full passes. [Blackout](evidence/black.jpg) and [second key](evidence/second-key.jpg) inspected. The silent interval and held actor are covered by tests. |
| 57+ | Restart and final window · Lead, A, B, D | Restore at the recorded bend only under black. Driver turns key. | Same pane, regulator and sea. Title after quiet driving, credits and continuing drive. | Driven to continued play at 58:06 solo and [58:08 with both riders](evidence/continued.jpg). Tested fresh, reloaded and damaged addresses. Continuous real-time verification open. |

The production credits, timed study media and earlier work registers are kept outside the runtime. [V3 register](../elsewhere-narrative/progress/remaining.md) preserves historical decisions and hardware debt only.
