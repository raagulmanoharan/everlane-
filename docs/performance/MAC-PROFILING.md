# Measuring on a Mac

For the 16 November repeated-stall fix, use baseline `9ea0607` and the candidate
described in [FRAME-STABILITY.md](FRAME-STABILITY.md). The old revisions below
belong to earlier investigations. The native harness now supports
`PROFILE_CPU_TRACE=1` (writes `drive.cpuprofile`) and
`PROFILE_RENDER_BREAKDOWN=1` (bounded per-pass draws/triangles and sampled pass
timestamps). Run these diagnostics separately from clean comparisons: CPU
sampling and draw instrumentation add overhead. Neither software GPU timestamps
nor cloud callback rates qualify Mac performance.

The cloud environment uses software-rendered Chromium, so it cannot establish
Mac GPU frame rates. Run this workload locally on the Mac. It records frame
intervals while accelerating in the cockpit, the game's actual native WebGPU
backend and adapter, pixel dimensions, scene draw calls and triangles, recovery count,
startup time, light state, browser long tasks and the seed. It writes only local files under `artifacts/`.

Use Node.js 24, then install dependencies and the optional profiling tool:

```sh
npm ci
npm install --no-save --package-lock=false playwright
npx playwright install chromium
```

In one terminal, start the game:

```sh
npm run dev -- --port 5410 --strictPort
```

In a second terminal run the profile. Leave the opened browser visible and avoid
other heavy workloads during the test. It holds the accelerator for twelve seconds.

```sh
node tools/profile-laptop.cjs
# To start near neighborhood streetlights:
PROFILE_URL='http://127.0.0.1:5410/?mood=neighborhood' node tools/profile-laptop.cjs
```

The default backend is now `webgpu`. The tool reads `__everwild.rendererInfo()`;
it does not ask a WebGPU canvas for an incompatible WebGL context. To measure
the recoverable WebGL baseline, run this same tool against that build's local
URL with `PROFILE_BACKEND=webgl2`. A backend mismatch fails the run. Keep the
same physical machine, browser, route, quality, dimensions and power mode for
both, and collect at least three runs per workload.

Set `PROFILE_HARDWARE_ONLY=1` to check an adapter on the game's secure origin
before loading the world. Software or unclassified adapters are reported as
unavailable for hardware qualification. This preflight was tested with native
SwiftShader; the full real-hardware profiling path still needs hardware.

Use `PROFILE_OUTPUT=artifacts/my-native-run-1.json` for a separate result and
screenshot, preserving earlier baselines. The failed native software motion
attempts are documented in [WebGPU review 03](../plans/webgpu-port/REVIEW-03.md).

Results are written to `artifacts/laptop-profile.json` and a gameplay capture to
`artifacts/laptop-profile.png`. The default is a 1280 × 720 CSS viewport with
DPR 2 on macOS; the game's existing pixel-ratio cap still applies. Set
`PROFILE_DPR` to test another scale, `PROFILE_WIDTH` and `PROFILE_HEIGHT` to
choose another viewport, `PROFILE_SEED` for another world, and
`PROFILE_SECONDS` to a value from 2 to 120 for a longer route. To use an existing
Chrome installation instead of Playwright's Chromium, set `CHROMIUM_PATH` to its
executable before running the command.

For a comparison, save the JSON under a separate name, change the code under
review, and repeat with the same Mac, power mode, browser, window size, DPR,
seed and workload. Compare p95 and p99 frame intervals, rendered pixels,
reflection behavior, travelled distance, recoveries and visual captures. If the
car hits an obstacle, the tab becomes hidden, or the render resolution changes,
those runs need additional interpretation. A reported renderer and
`basicConditionsMet` are sanity checks, not proof of GPU timing accuracy or
hardware equivalence. The check also requires actual game frames, no recovery,
unchanged output pixel dimensions, and no reported native device loss/errors.
External service failures are recorded separately from local application errors.

Native `gpuTiming` samples bracket the complete game render callback, including
cached cloud work, mirrors, shadows, post and the finder. Old WebGL timestamps
cover only its main render. Those two GPU columns cannot be compared as equal
work. Frame intervals are separate, and unavailable GPU timings remain null.

Playwright's WebKit build can be profiled with `npx playwright install webkit`
and `PROFILE_BROWSER=webkit node tools/profile-laptop.cjs`. It is a WebKit test
build, not the installed Safari application. Validate Safari separately using
its Web Inspector and the same seed and viewport.

For a functionality-only cloud run, use `PROFILE_HEADLESS=1 PROFILE_SOFTWARE=1`.
The resulting software-rendered timings must not be presented as Mac FPS.

## Dense-town workload

For the town regression reported on Mac Pro, use the fixed released Mere City
street in the newer self-hosted tool. It changes only the initial QA spawn;
the driving trace uses real keyboard input, physics, world streaming, rendering
and animation frames. It does not move the car by writing poses during the run.

```sh
PROFILE_WIDTH=1280 PROFILE_HEIGHT=720 PROFILE_DPR=2 PROFILE_FRAMES=720 \
  node tools/profile-native-drive.cjs mac-town-candidate-1
```

The tool starts its own Vite server, opens visible Chromium and records up to
the requested frame count or a 60 s wall limit. The initial boot is also bounded;
a timeout is an incomplete run, not a passing performance result. Set
`CHROMIUM_PATH` to use the same installed Chrome as normal play. Artifacts are
written to a separate directory under `artifacts/performance/native-town-*`.

Repeat at least three times on both baseline `4f48ad3` and the candidate using
the same physical Mac, browser version, dimensions, DPR, power mode and route.
Run this same candidate harness with `PROFILE_PROJECT=/path/to/baseline` for
a separate baseline checkout with its matching dependencies installed.
Keep the window visible. Compare elapsed frame intervals and long frames,
distance travelled, pending/resident scenery, recoveries, adapter and output
dimensions. The same frame count can cover different distances when a game is
slow, so compare the actual motion and streaming records too. The default
640 by 360 diagnostic viewport is deliberately small; use normal play
dimensions for the hardware comparison.
The town tool defaults to DPR 2 on macOS and 1 elsewhere. Set `PROFILE_DPR`
to match normal play on your display, and compare the reported actual output
pixels as well as the requested CSS viewport.

Set `PROFILE_CAPTURE=compositor` for optional before/after canvas screenshots;
the default hardware run skips capture. `PROFILE_CAPTURE=runtime` explicitly
requests the more expensive GPU fence/readback. Captures run outside the
measured driving trace, and their success is reported independently. Inspect
the images: a nonempty-pixel check alone does not verify the game scene.

The complete CPU/component evidence and remaining cold-road regressions are
documented in [FRAME-PACING.md](FRAME-PACING.md). No cloud result qualifies
this branch as smooth on a Mac Pro.

## 50+ FPS follow-up

The reported device is a 2025 MacBook Pro. The second pass in
[TARGET-50-FPS.md](TARGET-50-FPS.md) targets an 18 ms render interval and adds
**Settings → Show FPS** for a local check without developer tools. The counter
is off by default, includes hitches, and samples normal gameplay rather than
pause, photography or recovery. It is a rounded callback-rate indicator; the
matched native profiler retains raw intervals, output dimensions and GPU data.

The native tool polls JavaScript readiness independently of animation frames,
so GPU/compositor backpressure cannot hide an already-created QA API. Readiness
still does not prove a presented frame. `PROFILE_BOOT_TIMEOUT_MS` can set a
bounded 30–300 second initialization limit (default 180 seconds); increasing
that limit is a capture diagnostic, not a performance improvement.
