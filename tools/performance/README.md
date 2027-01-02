# Driving performance loop

Run from the repository root. Use Node 24, the project dependencies and installed county assets. Browser runs need the optional Playwright package (e.g. `npm install --no-save --package-lock=false playwright`) and a Chromium executable. Set `CHROMIUM_PATH` if it isn't `/usr/bin/chromium`.

## Start with a reproducible drive

```sh
npm run lint
npm run test:performance
npm run build:game
npm run preview -- --outDir dist-game --port 4173
```

Use a second terminal. Keep a previous game build running separately on 4174 for comparisons. Run one benchmark at a time on an idle device. Pin browser, power policy, viewport, orientation and connection. Use the served page with its hashed entry point. Dev server results cannot qualify.

```sh
game=http://127.0.0.1:4173/
npm run bench:drive -- "$game" --repeat 1 --routes opening --export
npm run bench:drive -- "$game" --against http://127.0.0.1:4174/ --repeat 3 --seconds 8 --out artifacts/performance/pair
npm run bench:drive -- "$game" --mode profile --routes forest --profiles mobile --repeat 1
npm run bench:drive -- "$game" --mode parity --routes opening --repeat 1
node tools/performance/report.mjs artifacts/performance/pair/summary.json
node tools/performance/html.mjs artifacts/performance/pair/summary.json artifacts/performance/pair/review.html
```

Each trial uses an isolated browser context. Local runs launch Chromium with ANGLE and permit software fallback for repeatability. They **cannot pass the hardware gate**. Mobile means an iPhone 13 landscape layout at DPR 1 in Chromium. Desktop is 1024 × 576 DPR 1. These settings are diagnostic. Neither reproduces the physical panel's workload. Use a fresh output directory. A summary is checkpointed after each trial and remains incomplete if interrupted.

The default matrix covers opening street in chase view, rainy forest in cockpit, Northshore bridge in chase and Meridian in cockpit. Each tests the first six seconds of acceleration with ArrowUp. The script does not steer. Inspect the final JPEG and end position. Longer intervals (3–30 seconds allowed) can drive off a bend. These are departure tests. Add sustained manual drives through turns, streaming boundaries, mirrors, camera swaps, tunnels and weather changes before release.

## Run on a device

On a dedicated test browser with local-only remote debugging, supply a CDP endpoint and a truthful physical model label. For Android Chrome use a forwarded debugging socket and a game URL reachable **from the phone**. Keep the game in front. Never expose debugging on a public address.

```sh
npm run bench:drive -- "$game" --cdp http://127.0.0.1:9222 --device 'replace with actual model and GPU' --repeat 3 --export
```

This path uses the native viewport and the game's selected profile. The label is operator attestation. Verify the actual machine, GPU, thermal state, orientation and browser yourself. A missing adapter ID, fallback renderer or failed isolated context cannot qualify. Some mobile CDP implementations cannot create browser contexts. No physical CDP session has been verified here.

For manual trials including Safari, open the game with `?stats=1&view=chase&time=day`, start driving, then use **Pause → Settings → Save drive report**. Save a fresh report for each route and record device, route, browser and battery state separately. For forest use `?stats=1&route=forest-fork&view=cockpit&weather=rain&time=day&menu=1`. The JSON stays local. It contains the rolling last 600 submitted intervals, device graphics metadata, queue, available pipeline diagnostics and memory estimates. Manual exports do not certify frame presentation, controlled startup or location. No automatic upload.

## Decide whether to keep a change

1. Run timing first. Trials alternate the build order across repeats. Use at least three repeats and inspect each route. Compare matching conditions only. FPS is frame submissions divided by elapsed time. Skipped callbacks never count as frames. If the 600-interval window wraps, the harness uses the full callback trace and refuses cross-clock comparisons. Startup is navigation through the automated Drive action to playing. It includes menu and automation time. A fresh context does not guarantee cold OS or driver caches.
2. Use profile mode to explain the worst case. Open the V8 `.cpuprofile` in DevTools and correlate the raw JSON trace with shader link times, pipeline owners, physics steps, queue pressure and draw volume. Optional WebGL elapsed queries include command gaps and discard disjoint samples. WebGPU needs timestamp support. Missing samples mean unknown. A synchronous call duration alone cannot measure asynchronous compilation. Profiling perturbs timing.
3. Change one subsystem. Use parity mode for the experimental street visibility work. Normal play does not enable wall rejection. At rest or departure and at the first samples above 20 and 50 km/h, render the same scene state three times. Compare two unculled HDR buffers for drift, then compare against the culled draw. A black frame, pixel disagreement or no geometry savings on opening fails. This does not validate the final grade, motion or other locations. Inspect screens separately.
4. Replay timing. Exit 1 means invalid or incomplete evidence. Exit 2 means missed targets, insufficient coverage or regression. Exit 0 applies only to the selected mode and scenarios. A passing diagnostic run carries no FPS approval. Keep the raw files, including losses.

Timing requires startup below 10 s, 30 mobile or 60 desktop submissions/s, p95 intervals at most 50 or 25 ms respectively, no gaps over 100 ms, 30+ samples and at least 90% of the requested duration (minimum 3 s). It rejects new shader links after entry, runtime errors, missing movement, output resizing and unverified hardware. Paired median guardrails flag more than 5% slower FPS or p95, more than 10% slower p99 or startup, a worse final quality tier or fewer scene pixels. The supplied checks cannot prove identical graphics across builds. Review the images and the actual adaptive settings.

[Recorded run and limitations](../../docs/qa/drive-lab/README.md)
