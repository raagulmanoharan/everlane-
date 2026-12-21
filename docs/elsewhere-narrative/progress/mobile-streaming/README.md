# Elsewhere · Memory from first throttle through passenger changes

**Runtime** `f3463bf` on `feat/west-reach-homecoming`. The baseline uses the previous branch build at `cbc2832`. The West Reach address still returned `7f890d4` when the player reported a black screen or graphics error on iPhone. This is local evidence. The phone model, OS, exact failure and system memory pressure remain unconfirmed.

## Before and after

Both builds used the same Chromium iPhone 13 landscape profile, new save, skipped opening, touch throttle, steering and an 80 m minimum. The controller reached about 57 km/h on the [previous](before128.json) and [candidate](after128.json) builds. These two tests use a 128 MiB V8 old-space limit. They exercise resource loading, Jolt and steering with raster calls suppressed.

| Measured in decimal MB | Previous | Updated | Reduction |
|---|---:|---:|---:|
| Retained JS heap at the wheel | 111.3 | 87.1 | 21.7% |
| Retained JS heap after acceleration | 114.8 | 90.8 | 20.9% |
| ArrayBuffer and other backing storage after acceleration | 173.7 | 169.3 | 2.5% |
| Tracked textures at the wheel | 107.7 | 73.7 | 31.6% |
| Tracked graphics at the wheel | 158.9 | 124.9 | 21.4% |
| Highest sampled graphics in the first 80 m | 162.6 | 128.6 | 20.9% |

The stricter 96 MiB runs exposed two failures. The [previous build](mobile-96.json) crashed while loading nearby terrain. An initial road and texture pass [accelerated](pages-96.json), then a [subsequent build crashed](intermediate-failure.json) before the loading screen closed. Sharing road names and removing the parcel order table reduced retained heap again. The [next attempt](pressure96.json) reached 57.4 km/h. On [the release candidate](after96.json) the same 96 MiB test completed 82.7 m at 57.5 km/h with 90.1 MB retained JS, no errors and no vehicle recovery.

### Full rendering

[WebKit 26.5, skipped intro](webkit.json) used an iPhone 13 layout on Linux, the default iPhone path, actual WebGL2 draws and touch controls. It reached 50.6 km/h, opened and closed the map, changed toolbar height and rotated twice. There were no browser errors or WebGL canvas dimension writes during resize. Screenshot luminance and variance checks used the displayed page. The [full intro](full-opening.json) ran through its natural handoff, reached 50.5 km/h with the engine running and passed the same map, toolbar and rotation checks. Both runs kept all 49 tiles through every sample. [Handoff](full-opening-start.jpg) · [Driving](full-opening-drive.jpg) · [Rotated back](full-opening-landscape.jpg).

A [separate recovery test](retry.json) on the updated shipping build forced a WebGL disconnect after 136 m. The game paused, saved, released audio and offered Try again. Continue resumed within 8.27 m at 0.53 km/h and accelerated again to 9.21 km/h. Chromium ran this recovery check with raster calls suppressed.

| First control | Accelerating | Back to landscape |
|---|---|---|
| ![Off-white sedan at rest](webkit-start.jpg) | ![Coastal departure at 51 km/h](webkit-drive.jpg) | ![After map and rotation](webkit-landscape.jpg) |

[Portrait](webkit-portrait.jpg) · [Toolbar](webkit-toolbar.jpg) · [Previous departure](../iphone-drive/start.jpg)

[Chromium, 1,050.9 m](run.json) used the initial road and texture candidate, including the ordered road index and lower texture levels, before the parcel reference and chapter cleanup changes. It completed the run without a spontaneous tab or context loss, peaked at 131.0 MB of sampled graphics and saved and paused on an intentionally forced WebGL disconnect. This test does **not** validate scenery throughput. At software-rendering speed the active tile count fell from 49 to three, with visibly sparse roadside detail. The [prior run](../iphone-drive/rendered.json) also reached three. Do not credit the late drop in graphics memory to the optimisation. Check foreground tile availability and road furniture on hardware before sign-off.

[First bend](bend.jpg) · [Sparse coast](coast.jpg) · [End of drive](exit.jpg)

[Phone suite](suite.json) passed 25 checks, including character boarding and departure, lot disposal, billboard sharing and cache limits. [Mobile entry](entry.json) passed 16 checks. The [county sweep](atlas.json) on the index candidate checked 30,121 driving surfaces, 488 deck samples and a bounded 4,096-entry road cache. After changing parcel storage, an [independent comparison](parity.json) against the previous Git revision matched 96,022 lot queries and target order around all 14,149 junction nodes. The separate passenger retry, shared streaming deadline and missing-image fallback tests passed.

Three.js estimates tracked graphics resources. Chrome DevTools reports JavaScript heap and backing storage separately after an explicit collection. The figures can overlap and exclude browser, compositor, decoder and driver costs. They cannot establish an iOS tab memory limit. Machine load varied during the runs. Timing and frame cadence here are unsuitable for hardware speed comparisons.

## Keeping later chapters small

- [County package](../../../../tools/world/phone-manifest.mjs) · Build the spatial directory once. [The reader](../../../../src/phone-manifest.js) expands tables in groups of 1,024, shares names between records, releases 5,772,491 archive bytes and defers movement metadata. Retained compressed data is 7,031,428 bytes. The existing local parcel cache holds at most 1,024 detailed lots. Both spatial indexes now use the parcel number directly.
- [Driving queries](../../../../src/county-road-grid.js) · A 1,000,968-byte ordered index resolves at most 128 cached buckets in each of two tables. The existing separate bounds cache still has its own budget. Packed junction links replace precomputed target objects. The source roads, lane shape, Jolt contact coordinates, controls, steering and saves are unchanged.
- [County comparison](county.json) · All 1,198,170 segment references in 27,289 road cells and 7,601 apron cells matched the original order. Also checked 959,688 pavement offsets, 31,749 parcels and 1,168 spatial queries. An intermediate packer wrongly assumed sorted segment numbers. The test now walks every cell including out-of-order connections.
- [Surface textures](../../../../src/render/phone-textures.js) · Safe mode selects 50 smaller versions of existing materials and permits two simultaneous texture loads. Sky and map use their ordinary phone levels. The 52-file set drops from 4,689,012 to 2,062,812 bytes. The phone county package grew by 660,094 bytes to 12,803,919. These two groups together shrink by 1,966,106 bytes if all are requested. Actual transfer depends on which files the player requests. Close surface detail is softer. Mobile also stages one landmark LOD pair at a time.
- [Travelling cast](passengers.json) · A passenger still loads only on a real invitation or saved ride. Each of five phone GLBs keeps the full skeleton, mesh, accessories and animation streams. Each uses four images capped at 512 px. The decoded image area falls from 3,407,872–4,194,304 pixels to 1,048,576. The decoded RGBA8 size before mipmaps falls from 13–16 MiB to 4 MiB. The files are alternatives to the originals. They add 5,652,044 bytes to the distribution and are never preloaded as a set. Chromium decoded all five desktop models and two rounds of all five mobile models. Every tracked image closed, and every tracked geometry, material and texture disposed once. This isolated test does not simulate a GPU driver reclaiming memory.
- [Location effects](../../../../src/narrative/variants.js) · Leaving a mobile location retires the private lot, curtain, light, pool or summit reflection. Margins outside the visible ranges limit rebuilds when circling a site. The director still owns evidence, visits and narrative state. One-shot effects retain up to eight recent buffers. Playback retains its own source.
- [Roadside prints](../../../../tests/billboard-navigation.mjs) · Overlapping chunks share a directional sign. Its final mobile release disposes both maps and materials and clears the 2D canvases. Two trips through all 24 clues returned the private print counts to baseline after each location. Keeping all 12 pairs could otherwise retain 45 MiB of raw RGBA8 canvas pixels before GPU copies. Shared reference art stays resident.

## Reproducing the pressure test

Use a game build and the Chromium and WebKit Playwright browsers. Run one graphics test at a time on a software renderer. The harness accepts `GAME_DIST`, `CHROMIUM_PATH` and `WEBKIT_BIN`. Run the current harness against an earlier build using `--measure-only` on the takeoff test to collect a baseline above the new thresholds.

```sh
npm run build:game
npm run test:phone
TEST_OLD_SPACE_MIB=96 npm run test:phone-memory
TEST_OLD_SPACE_MIB=128 node tests/phone-road-run.cjs --takeoff
TEST_OLD_SPACE_MIB=128 node tests/phone-road-run.cjs --render --kilometre
TEST_OLD_SPACE_MIB=128 node tests/phone-road-run.cjs --retry
node tests/iphone-webkit.cjs
node tests/iphone-webkit.cjs --watch
node tests/mobile-entry.cjs
```

For new assets, run `node tools/assets/phone-mips.cjs --compact` or `node tools/assets/phone-vehicle.cjs --passengers` with sharp 0.35.5 and commit the resized levels together with the originals. The phone checks compare every non-image stream and verify disposal of all five rigs. The new coastal test flags a peak above 140 MiB of tracked scene resources or 110 MiB of retained JS after the first acceleration. These regression thresholds apply to this route. Actual device limits vary.

## What remains open

PERF01, PERF05, PERF07, PERF09 and QA04 still need hardware evidence. On the affected iPhone, compare a full intro against skipping, accelerate immediately, open and dismiss the map, rotate, then drive into town and through a passenger encounter. Check for a tab reload, a graphics notice, a missing picture with continuing sound, or scenery failing to arrive. Record iOS version, phone model, browser, frames, process footprint and thermal drift through a wet 15-minute drive. Repeat on Android. Do not approve a chapter on asset disposal counters alone.
