# West Reach · Story Mode V6

[Sole narrative brief](../elsewhere-narrative/STORY_MODE_V6.md) · [Owners and phases](IMPLEMENTATION_PLAN.md) · [Script](SCRIPT.md) · [Assets](ASSET_REGISTER.md) · [QA and limitations](QA_REPORT.md)

**Implemented** means code or assets are present. **Tested** refers to the stated automated checks. **Driven** means a path was exercised in the actual browser build with Jolt. **Seen** means a rendered frame was inspected. Neither label implies a hardware benchmark or blind player approval. Scene numbers and statuses are internal only.

The [check register](evidence/checks.json) covers 66 passing groups. Both [declining both rides](evidence/full-solo.json) and [taking both rides](evidence/driven.json) reached continuing play on the in-browser physics simulation. Only selected checkpoints were rendered on the full passes. Hardware performance, a real-time uninterrupted hour and unbriefed listener reviews remain open in Phase 5.

| Time | Scene and owner | Conditions and fallback | Picture and sound | Evidence and open work |
| --- | --- | --- | --- | --- |
| Shared | Modes, map, saves · Lead, A, B | V6 slot in Story Mode only. Retain old slots and Free Roam bookmarks. | Quiet travelled map, no Story Mode destination browser. | Tested slot protection and mode switching, road survey and desktop/mobile web map. Physical device checks open. |
| 0–0:45 | Opening · D | First play or explicit replay. Skip at any time to a parked car. | Black room, chair/page, rain, sedan, pane, road, title. 15 takes. Key by player. | Seen and driven. Full and skip paths. Check speaker delivery on hardware. |
| 3–5 | 01 Window · A, B, D | After 120 driving seconds at a hidden coast. Defer to a suitable approach if turned around. | Glass hesitates, sea enters before coast. Four lines. | Driven both paths. Both window events passed a 140-case speed, opening and reload sweep. [Side view](evidence/window.jpg). |
| 7–9 | 02 Familiarity · A, B | Authored turn ahead. Wait for reveal. Expire without it. | Four lines over the actual bend. | Driven, both paths. |
| 10–20 | Photographer · A, B, C | Safe coastal stop for two seconds. Drive past without consequence. | Raised hand, SLR at wet glass, dashboard cut, belt, shutter. 14 lines. | Driven both paths. Glass and dash inspected. Revised roadside site driven at 12:20 and departure at 15:17. Parked and unseen exits tested separately. |
| 12+ | 03 Second photograph · A, D | At least 120 s after departure, alone and quiet. Cancel after subsequent boarding. | Same shutter once. No camera effect. | Driven with and without passenger. Save/restore tested. |
| 20–23 | 04 Red house · A, B | Only if trees and suitable empty plot. Restore when out of sight or stay absent. | Four lines, muted red cottage. | Driven at 22:02 on the focused middle pass. [Empty](evidence/empty.jpg) and [remembered](evidence/cottage.jpg) are posed comparisons. |
| 23–27 | 05 Cinema · A, B | Screen or adapted frontage in view. Skip if missed. | Three lines. The Long Afternoon marquee. | Driven at 23:31 and correctly skipped on an early arrival. [Marquee](evidence/cinema.jpg). |
| 27–30 | 06 Driver · A, D | Quiet driving with engine running. Leave radio unchanged. | Four lines and existing motor. | Driven with motor running in both middle passes. |
| 30–40 | Stranger · A, B, C, D | Isolated pull-in. Wait 30 s of driving. Ignore or leave unseen. | Second cast member, 19 lines, same page after Wait. | Driven both branches. First simulated stop correctly vetoed near junction. Departures at 38:26 on the focused drive and 37:59 on the complete run. |
| 40–50 | 07–10 Observation · A, B | New road, voluntary stop, facility approach. Only destination essential. | Road, stop, North Meridian and destination takes. | Driven through unfamiliar road, Meridian and destination. Voluntary stop tested with controlled inputs. [Facility](evidence/meridian.jpg). |
| 50–55 | Reveal · A, D | After quiet driving. | First use of June, returning room, five seconds of car alone. | Recorded and driven on both complete passes, including the driver's reply. Review delivery by ear. |
| 55–57 | Last memory · A, D | No progression tasks. | Distant fog and map fade, quiet loss, eight seconds black. | Driven on both full passes. [Blackout](evidence/black.jpg) and [second key](evidence/second-key.jpg) inspected. The silent interval and held actor are covered by tests. |
| 57+ | Restart and final window · Lead, A, B, D | Restore at the recorded bend only under black. Driver turns key. | Same pane, regulator and sea. Title after quiet driving, credits and continuing drive. | Driven to continued play at 58:06 solo and [58:08 with both riders](evidence/continued.jpg). Tested fresh, reloaded and damaged addresses. Continuous real-time verification open. |

The production credits, timed study media and earlier work registers are kept outside the runtime. [V3 register](../elsewhere-narrative/progress/remaining.md) preserves historical decisions and hardware debt only.
