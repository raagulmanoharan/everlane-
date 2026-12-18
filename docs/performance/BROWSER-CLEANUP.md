# Browser build and streaming audit

Compared with `437e6ed` on `fix/live-navigation`. Both builds used the same dependencies, Vite 7.3.7 and the same active county. Sizes sum the uncompressed files on disk after a clean build.

| Distribution | Before | After | Reduction |
| --- | ---: | ---: | ---: |
| Published game and review galleries | 1,032,707,305 B | 386,637,394 B | 62.6% |
| Portable game with linked reviews | 290,683,906 B | 196,259,161 B | 32.5% |

## What ships

Both builds copy one immutable release from `src/county-release.js`. Historical releases and `mere-v2` stay in the checkout for survey comparisons, offline editing and rollback. This removed 606,172,432 bytes of previous geography from the full distribution. The current county still occupies 56,448,089 bytes. The full build retains all published review galleries.

Removed 54 obsolete public files totalling 39,896,416 bytes. These included six retired car models, their superseded materials, the old Draco decoder, obsolete tree assets and 19 map plates. Keep the driver, weathered sedan, current EZ Tree assets, license notices and the four county map layers together. Optional close-up map renders now go to the offline workspace. Earlier oak meshes still feed tree generation.

The browser already requested the selected geography on demand. The distribution savings measure storage and deployment size. Startup transfer and hardware frame rate require separate measurements. Jolt now fetches its WASM binary directly, eliminating a separate URL lookup module.

## Source and streaming

The source audit followed the desktop and controller entry points, workers and literal module imports. Of 371 source modules, 359 are reachable from the game. The other 12 support offline generation, diagnostics, reference implementations and test fixtures. The audit found no unused imports in the final code. It now scans each external reference file once.

The streaming comparison used the same road data and compared the ordered keys and scores before and after the change.

| Workload | Before | After | Result |
| --- | ---: | ---: | --- |
| Every eleventh county graph node, heading (0.6, −0.8), 1,287 queues of 81 tiles | 3,861 priority sorts | 1,287 | Identical ordering and scores |
| Full stationary preload at 16 centre and boundary positions | 1,328 tile sorts | 48 | Identical order for all 1,296 tile builds |

The first count covers journey prioritization. The second includes window construction and uses the lightweight geometry fixture from `tests/startup-reserve.mjs`. Scoring now finishes before sorting. Consuming a prefix while parked leaves the rest ordered. Movement inside a cell or replacing the queue forces a fresh ranking.

## Verification

The full regression run passed 198 of 201 checks initially. The same three failures reproduced on the original checkout. The corrected checks passed on rerun, including a group of 28 targeted checks. Road checks now distinguish drivable rural turns from the original full clearance areas, verify the three level crossings and their grade transitions, and compare the five additional peninsula waterways against the release manifest. The original rivers still match point for point.

Both distributions were checked against their public source files. Chromium with software Vulkan exercised all 16 map destinations and a short drive. The chase and cockpit frames were also inspected using WebGPU render-target readback.

```sh
npm run audit:source
node tools/audit-source-reachability.mjs --self-test
npm run build && node tests/game-build.mjs --full
npm run build:game && node tests/game-build.mjs
npm test
node tests/map-navigation.mjs
node tests/startup-reserve.mjs
node tests/stream-publication-budget.mjs
node tests/county-streaming.mjs
```

For the browser checks, install Playwright and Chromium with WebGPU support. Serve `dist` and set `GAME_URL` to that server for `node tests/map-menu.cjs`. Run `node tools/capture-headlands.cjs cleanup forest driver` for the two independent camera checks.
