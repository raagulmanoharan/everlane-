# 00 / Source and drive audit

The latest game is 629f529 on feat/west-reach-homecoming. The only later head was the supplied documentation commit. A partial clone allowed a linked worktree to start from the game while historical galleries downloaded. No user changes or pre-existing preview were present. Node 24.22.3, npm ci, Three 0.187.0, jolt-physics 1.1.1, Blender 4.3.2. Cloud Linux has four CPU equivalents and 16 GiB. No Mac measurements. The optional game-dev CLI was absent.

## Ownership

- src/main.js starts Jolt, handles activation and ignition, pose interpolation, input, camera, recovery, audio focus, photo mode, map and the one render loop. Its elapsed frame interval differs from the 100 ms physics cap. The full chart is a pause panel. Save before suspending. The progressive map belongs to knowledge.js.
- flags.js gates the reel. modes.js owns independent safe road addresses, generation swaps and stale-tab guards. The validator used to imply a V6 prefix. Keep the Free Roam key and bypass old return poses. Avoid publishing V7 as the default preference.
- narrative/index.js samples the active car and camera, runs places.js, mixes sound and updates a director. V6-only logic includes moving-time waits in v6-sequence, v6-lines, v6-clues, reach-memory, window, ending, automatic pull-in and an ignition gate. V7 must exclude all of those. Reuse the underlying world and cockpit, chart, climate callback, caption bus, one-current/one-prepared audio buffer pair, rig loading and boarding. V6 tests remain the regression reference.
- The old cast includes fitted Rocketbox MIT fisherman, teacher and reluctant rider bodies with desktop and phone GLBs. Validate new prop and pose work separately. Existing audio is 122 V6 recordings. The new reading copy has 200 distinct lines counting alternatives. Five fictional reference voices and a pinned offline Pocket recipe exist. No external voice fees approved.

## Location survey

Atlas ce803dc. These are numerical checks until corroborated by game frames.

| Subject | Survey | Limit |
|---|---|---|
| Approach | coast-feeder-88 430 descending, safe stops 415, 382, 353 | Over 3 km inland |
| Bay | peninsula-sound 215 increasing, Narrows turnout | Sea rays clear at yaw +0.49 rad, inspect rails |
| Cinema | coast-feeder-68 631 increasing to 637 | Centre (-29537.57, 115.17, -29922.40), confirm screen in glass |
| Gate | relay_garden:main 895–942 increasing | Require resident gate, terrain clearance, forward view |
| Tunnel | cross-4-5/part-1-2 stations 120–146 | Two mouths of one real passage |
| Western coast | greywater-coast/part-94-1 34 increasing | Check player eye, daylight and 200 continuous metres |
| Observatory | regional-148 above the valley | About 46.9 km from coast. No paired tunnel and legible office vista found. Use an isolated remembered drive with the real car, protecting the county and live position. |

Source audits and atlas tests cannot establish passenger fit, visibility, pacing, acting or frame costs. Historical V6 captures belong to their original builds.

## Reproduction

- npm run build:game passed. npm run test:narrative reached narrative-director and stopped on a missing historical Opening.ass in the partial tree. Restored the original, then ran narrative-director through narrative-perf-harness individually. All 26 files passed across these two batches.
- npm test failed in tests/upland-passes.mjs line 42 on an existing High Pass tree with ground normal y below 0.79. No V7 code was present. Inspect independently of script work.
- Chromium 156 headless, development build, 768 × 432, qa=1, entry=drive, view=cockpit, coast-feeder-88 #430, descending. Initial Story and Free Roam both reached 99% then lost the graphics device (44.0 s and 64.5 s, 147,233,668 and 147,227,415 network bytes respectively). Forced SwiftShader Vulkan reached 99% at 75.3 s under concurrent load but did not present by the 180 s timeout. No valid desktop frame benchmark from these attempts. Further surveys tracked separately. Existing [view from the bay](../../story/evidence/wr4-bay.jpg) and [lane](../../story/evidence/wr4-cinema.jpg) are historical.
