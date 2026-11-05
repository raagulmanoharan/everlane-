# Reclaimed county — visual closeout review

[Download the interactive before/after report](reclaimed-county-closeout-2026-11-05.zip) · [Report verification](closeout-report-verification-2026-11-05.json)

On GitHub, select **Download raw file**, extract the ZIP, then open
`everwild-closeout-review/index.html`. It works offline. Sign into the account
with repository access if GitHub shows a 404.

The changes are saved on the audit branch at
[source commit `34ceb887`](https://github.com/raagulmanoharan/everlane-/commit/34ceb887bb26e8a6bbb143865f1d43ce7b507868).
**Main and the live app are unchanged. The review is complete; release acceptance
is still incomplete.**

The report contains ten before/after sliders comparing the candidate reviewed at
`46cce27` with the final R8 build. All images are unchanged gameplay PNGs. Ten
nearby views and separately labelled daylight, native-weather, material and
diagnostic controls support the comparisons. All 29 final R8 scene images were
personally inspected by the independent reviewer. Concept images are not used as
proof of the game’s appearance.

Five implementation agents addressed darker wet roads and contrast, physical
highway split guidance, restored hills and valleys, fuller winter groundcover,
and nature reclaiming abandoned settlements. Actual screenshot reviews rejected
earlier grass and ivy versions. The final pass fixes the giant white grass
stakes, photographic atlas clipping and regular path-cell plant placement. It
also preserves housing entrances and replaces a discontinuous road-cut blend.

| Independent acceptance | Pass | Partial | Unverified | Blocked |
| --- | ---: | ---: | ---: | ---: |
| Original 40 criteria | 32 | 7 | 1 | 0 |
| Ten new corrections | 6 | 4 | 0 | 0 |
| Seven system gates | 1 | 5 | 0 | 1 |

The separate shader and functional gates pass. Streaming remains unverified;
physical-GPU performance remains blocked. The full report preserves every
original acceptance condition, the reviewer’s findings, and the next action for
every unresolved item.

The remaining work is concrete:

- Basal grass still reveals some flat, repeated clump shapes, especially in the
  snowy village and broad Sad Hill field. Natural snow gaps also remain.
- Black Fell’s middle slopes need more coherent weathering, and winter road
  shoulders still look too smooth and continuous.
- Bridge marks remain unexplained, and actual road reflections are still too
  weak. Component improvements do not close these scene-level findings.
- Roads are visibly darker, but the planned locked wet/dry or albedo-isolation
  control was not captured. This is an evidence gap, not a finding that the
  darker treatment failed.
- Native asset publication during approach, retreat and reentry still needs a
  hardware run. Settled screenshots cannot demonstrate a hitch-free handoff.

The 107-check integration suite passed, followed by 12 source-frozen R7 checks
and six R8 grass checks. One R8 test retained an outdated exact triangle count;
its initial failure and correction to measured geometry within the existing
budget are both included. Independent code checks covered 226 housing lots,
36 terrain continuity cases and 22 interleaved woodland results.

Ten connected production-Jolt routes covered 14.149 km without recoveries; two
legal split drives covered another 2.750 km. Those longer traces used earlier
integration source, with unchanged road-atlas bytes. The report labels their
version limits instead of presenting them as new R8 drives.

The actual contrast control holds camera, time, weather and exposure fixed. Native
contrast increases whole-image luminance variation by 7.05%, with no pure-black
or clipped-highlight pixels; restoring it reproduces the exact original PNG.
Older reflection, bridge and shared-material controls are labelled R6, with
explicit unchanged-source proofs. Legacy mud and stone do not have complete
scanned normal/roughness sets.

Geometry savings are not described as free performance. Full-alpha basal cards
use 12 triangles instead of 18, but cover more transparent area. The reflection
pass keeps bounded steps while processing more eligible pixels. Physical GPU
hardware was unavailable, and the short native boundary diagnostic crossed a
boundary without reaching forest publication. These limits remain open.

Report verification passed all **13 integrity tests**, all ten sliders and
keyboard controls, 20 decoded primary images, mobile-width overflow checks,
offline interaction and an exact-byte evidence download. There were no external
requests or browser errors. Test fixtures and invalid captures are excluded.

ZIP: **48,065,868 bytes (45.84 MiB)**.
SHA-256: `60e5b719e39acd8c31cef20ca9d6a925e87ba0d7ac1ed609d7a86b42243d4614`.
