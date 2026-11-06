# Pilot review — unfamiliar player gate (A18)

Status: **not performed**. Assistant inspection and scripted physics drives cannot fulfil this gate.

Current review package: [6 November repairs and receiving-road start links](FIXES-2026-11-06.md#first-time-player-review), with [a new blank record](PLAYER-REVIEW-2026-11-06.json). The older candidate and record below are retained as historical context; they are not a fresh acceptance result.

The local candidate is separate from the active world. Do not merge, select or deploy it to arrange this review. A19–A22 remain gated until A16, A17 and this review pass.

For a fresh checkout of the feature branch:

```sh
npm ci
node tools/world/prepare-pattern-pilots.mjs --workspace artifacts/pattern-pilot-review
node tools/pilot-preview.mjs --workspace artifacts/pattern-pilot-review
```

This starts a normal local game at `http://127.0.0.1:5255`, using the isolated candidate without QA control or camera overrides. It does not change the production atlas pointer. Use the candidate already tested in this workspace when possible: `artifacts/pattern-language-pilots-2026-11-05/pilot-design-r2`.

Reviewer setup: prepare the car on the receiving road before each pilot; preparing the start is not counted as a journey. Give the unfamiliar player only the place name. Do not tell them where to turn, park, find service access or exit. Use normal controls and native cameras, in nonwinter weather. Repeat from the other road direction. Record any reset or lost route as a failed attempt, not a completed trip.

Tasks for the player:

1. Find the entrance, a plausible stopping/photo place, and the way back to the receiving road.
2. At North Meridian, identify public reception and the optional instrumentation route; drive the hall circuit if they find it.
3. Describe what people formerly did in each space, and which side was public versus service. Record their own words before discussing signs.
4. Take a photograph, switch cameras, open the notebook/map, then reload and find the photograph again.

Record date, candidate hashes, device/browser, familiarity with the layout, approach direction, chosen route, missed turns, hesitation, misunderstood signs, collisions/recoveries, stopping place, exit, and former-use description. Preserve mistakes and screenshots. A clean automated run or the implementing assistant’s understanding is not a substitute.

Use [the blank review record](PLAYER-REVIEW-RECORD.json) to capture the result. Empty fields are unverified, not passes.

Outcome: **pending**. No player evidence has been supplied yet.
