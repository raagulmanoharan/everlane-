# Faint natural illumination at night

The user asked for a faint blue night sky that subtly illuminates the world, keeping unlit areas from becoming pitch black. This revision tunes the existing natural-sky lighting against the established [night reference](../../public/review/road-grit-red-fill-reference.png); it creates no new visual asset or artificial blue fixture.

`src/environment.js` lifts the night sky/fog color from `#283444` to `#34465c` and cools the existing hemisphere's night color from `#9eafbd` to `#a4bdd5`. An additional `.20 * (1-daylight)` ambient contribution gives terrain, buildings and road surfaces more faint sky illumination. It fades continuously to zero at the daytime endpoint. The original daylight intensity and color remain unchanged.

Film exposure and grading, gritty asphalt, wet-reflection roughness, red bay lights, sun behavior, the single neutral startup reflection bake and reflection energy are unchanged. The existing hemisphere is reused; no light, texture, shadow map, geometry or render pass is added. The two red research sectors retain their broad local red illumination. Cool contrast outside comes from the sky.

The [comparison gallery](../../public/review/night-sky-fill.html) and [before/after PDF](../reviews/night-sky-fill-before-after.pdf) contain five matched actual gameplay comparisons: four foggy-night views at the checkpoint, highway and two red bays, plus a daylight checkpoint control. Only the highway closeup uses a labelled QA inspection camera at 1.1 m; other views use production cockpit/chase cameras. Original screenshot pixels are preserved.

All five camera pairs match exactly. The daylight-control JPEG is byte-identical to its baseline. The 35 quick checks, targeted night-scene and solar-clock checks, and production build pass.

The baseline is source-equivalent to commit `a107f0b`, complete `src/` SHA-256 `87c0bd1a458398b7704cf900d5d0c5fbb06393e48f6b1e65010c0dfa63c1320d`. The candidate source digest is `234f75aa2ea367341be09d15706787b91199e4f94766f942bd95986a801140c5`. Previously inspected screenshots preserve their original capture metadata and image hashes. Candidate source and exact per-image visual inspection are bound by the capture reports and publication checks; candidate HEAD records the parent of its working tree. The baseline predates the added hemisphere telemetry, so its original reports are retained without invented measurements.

`tests/night-scene.mjs` checks restrained cool night illumination, zero night sun, unchanged daytime endpoints, continuous dusk transitions and stable light counts. Publication requires passing source-bound validation, error-free reviewed captures, unchanged source and image hashes, matching actual cameras/FOV/weather, fixed local-light budgets, no artificial blue practical source, unchanged probe intensity and valid natural-sky telemetry. Rendering uses Chromium/SwiftShader with production resources; hardware FPS parity and continuous physical driving are not established by these captures.

```sh
CAPTURE_LABEL=after-night node tools/capture-night-sky-fill.cjs
CAPTURE_LABEL=after node tools/capture-night-sky-fill.cjs
python tools/make-night-sky-fill-review.py --reviewed-after-sha <exact-src-sha256>
```

Capture JSON and `review.json` in the gallery preserve the tested source, validation commands, camera matching, lighting telemetry, image hashes and software-rendering limitations. Earlier road and campus reviews remain unchanged historical records.
