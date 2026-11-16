# Recovery from the 16 November performance regression

Follow-up: [selective restoration of roads and lighter random starts](RESTORED-DRIVES.md).
The recovery and measurements below remain a historical record of the rollback.

The user reports FPS falling into the 30s and a subjective regression from 80%
to 40% after production release `1fa1b2e`. These scores are player assessments,
not benchmark percentages. Treat the regression as real; neither the previous
CPU-only test nor a software renderer can overrule the user's hardware result.

## Recovery completed

- Verified production still selected `1fa1b2e`; no later live or main changes
  existed. Used Vercel rollback to restore deployment
  `dpl_Bpb8c4eqftmxAHsrrBDqmt3HfFnG`, commit `7234144`, the last release the user
  described as substantially improved.
- Fetched the production HTML, entry script and game bundle over verified TLS.
  All three match archived bytes from that previous release exactly. See
  [live verification](regression-1fa1b2e/rollback-http.json).
- Revert commit `d7c4137` restores source and public assets to the same baseline.
  It preserves history: the random-start, road and streaming work remains on
  `feature/varied-drives-and-streaming` and at `1fa1b2e` for later selective work.
- The built-in-props production build passes. Its game code matches the restored
  deployment after normalizing hashed dependency filenames. No new runtime
  optimization was layered onto the emergency recovery.
- Existing tabs must reload to use the restored JavaScript. No save migration,
  storage clearing, photo deletion or discovery reset is part of the rollback.
  The randomized starts, forward-shifted tile window, fog retune and new road
  release are temporarily withdrawn together.

Vercel's rollback disables automatic production assignment. A future release
needs explicit production promotion and verification; do not assume pushing a
candidate silently restores production assignment.

## What the investigation establishes

The withdrawn release combined several changes, so it was not a controlled
performance experiment. Its 53 m earlier tile publication measured availability,
not GPU cost or displayed FPS. Peak residency also increased from 95 to 105 tiles
in that town run despite an unchanged maximum of 121. That is more resident work,
not proof of equal memory or rendering cost.

The [native workload census](regression-1fa1b2e/workload-census.json) separates
fresh baseline observations from historical withdrawn-release captures:

| Scene | Triangles submitted across render passes | Botanical geometry allocation |
| --- | ---: | ---: |
| Restored ordinary opening, fresh | 5.76 million | 346 MB |
| Restored forest road, fresh | 7.69 million | 596 MB |
| Withdrawn random forest start, historical | 7.93 million | 662 MB |
| Matched town, baseline / withdrawn | 4.56 / 4.56 million | 233 / 232 MB |

The forest already carries high rendering cost in the older release. Random
starts can place the player in that workload immediately, rather than introducing
the county through the former opening. The forest location in the withdrawn
release has roughly 38% more submitted triangles and 91% more botanical geometry
allocation than the restored opening. This is a demonstrated workload difference
and a plausible contributor, **not proof of the user's exact bottleneck**.

The forest comparison uses the same road ID/index; the road's alignment moved,
so position and heading differ slightly. These are not identical-view FPS tests.
The fresh runs use the real WebGPU renderer, full scene and ordinary controls,
but only two submitted driving frames on SwiftShader. Their final GPU queues
still contain pending frames. They are workload censuses, not completed rendered
journeys. The prior forest follow-up screenshot timed out; that unqualified
result should have blocked treating all new starting areas as performance-ready.

Source inspection also shows why a fixed tile count is insufficient: tree detail
is admitted by distance and the total record cap, while 8 MiB botanical limits
apply per batch page, not to all detailed foliage collectively. Dense regions
can therefore admit substantially more geometry. No claim is made that fog
parameters alone caused the regression, or that reducing pixels fixes geometry
and streaming work.

## Before reintroducing the withdrawn work

1. Keep this live recovery stable. Confirm the user's result after reload; do not
   assign another percentage without a real device observation.
2. Compare the same starting pose, view, weather, resolution and complete journey
   on the same hardware. Include opening, town and dense forest. Compare p95/p99
   frame times, long stalls, completion distance, GPU work and residency—not just
   typical streaming callback time.
3. Qualify starting areas individually. Fixed addresses and no-repeat selection
   can remain, but a spawn must meet rendering budgets as well as driving safety.
4. Investigate a total detailed-foliage geometry budget with continuous impostor
   coverage. Keep density and stable tree identities; avoid solving load by
   leaving bare land. This is remaining implementation work, not a shipped fix.
5. Reintroduce road geometry, visibility changes and streaming policy separately.
   A failed forest capture or incomplete rendered journey is an unresolved gate,
   not a passing visual/performance result.

`tools/profile-native-drive.cjs` now accepts `PROFILE_SCENARIO=opening`,
`forest-circuit`, or the existing default `town`. The fixtures use frozen road
addresses and work on the restored runtime without importing random-start code.
They change only initial QA placement/weather. For example:

```sh
PROFILE_SCENARIO=forest-circuit PROFILE_WIDTH=1280 PROFILE_HEIGHT=720 \
  PROFILE_DPR=2 PROFILE_FRAMES=720 node tools/profile-native-drive.cjs mac-forest
```

Run on the actual Mac with matching power/display/browser conditions; the cloud
environment cannot qualify Mac FPS. The two fresh census scenarios were checked
here for initialization, recorded workload and source stability only.

See [recovery checks](regression-1fa1b2e/verification.json). The whole historical
test suite was not rerun for an exact runtime/asset revert. The rebuild and byte
comparison verify the restored release; a successful hardware recovery and the
ultimate source of the user's 30 FPS result remain unconfirmed.
