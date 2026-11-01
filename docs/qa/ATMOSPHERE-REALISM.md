# Atmosphere realism pass

Based on `cb600cbe09a5cd6d31b4016e266e26a913796bdc`.

Clouds use three normalized noise octaves, with denser interiors darkened and thin edges lit from the same density fields. Lower ambient fill, stronger sun, broader weaker surface mist, and restrained film effects preserve the deserted overcast mood while improving nearby surface clarity. Driving distance blur is removed; depth-aware motion blur, headlamp scattering, lighthouse scattering, and photographic depth of field remain.

Wet asphalt uses a .34 wet base roughness. Irregular puddles retain a .085 roughness floor and aggregate relief derived from the existing gravel sample. The asphalt albedo is no longer sampled as a bump map. Light counts, shadow settings, render-pass counts, and texture allocations are unchanged.

## Validation

- `npm run build` succeeds (existing Vite bundle-size and Jolt browser-external warnings remain).
- `npm test`: 28 quick checks pass.
- Targeted `terrain-relief`, `postprocessing`, `mood-weather`, `cinematic-clock`, `light-dust`, `local-lighting`, and `storm-budget` checks pass.
- Actual gameplay capture: build, start preview on port 5402, then run `node tests/atmosphere-realism.cjs`. `GAME_URL`, `PLAYWRIGHT_PATH`, and `CHROMIUM_PATH` override defaults. Captures and runtime/shader-error evidence go to ignored `artifacts/atmosphere-realism/`. `CAPTURE_DAY=1 node tests/atmosphere-realism.cjs` checks daylight road/sky appearance separately in `artifacts/atmosphere-realism-day/`.
- Actual road, sky, and keeper-pier waterfront captures use Chromium/SwiftShader at blue hour after weather/film settings settle. Runtime and shader compiler errors are recorded separately from visual review.

## Visual target

The user supplied a four-panel night reference: lighthouse and pier, forest lodge sign, observatory, and neon diner. It is a concept target, not gameplay evidence. Its shared qualities are deep blue-grey cloud layers, low mist separating dark forested ridges, nearly continuous dark wet paving with fine aggregate, and localized warm/teal reflections from existing practical lights.

The road revision reduces broad dirt/stain tinting and roughness noise, and confines the smoothest water to sparse depressions rather than a high-coverage camouflage mask. Ground mottling is limited to a small luminance range. Existing gravel supplies surface-aware aggregate relief without another texture read. Cloud coordinates are stretched and less coarse; density-to-light contrast is restrained so the sky does not read as isolated soft circular spots. Night cloud luminance retains visible blue-grey structure; the existing lighthouse scattering is reduced to a faint beam rather than an opaque horizontal stripe. A QA-only shore camera provides a closer tower/pier view without changing game geometry. These changes retain the existing geometry and lighting allocations. Existing angular terrain silhouettes, native foliage forms, and approximate reflections remain visibly different from the supplied concept; these captures do not establish a photographic match.


Hardware FPS parity has not been established. Software-renderer timings are not hardware performance evidence. The optional longer world suite is outside this rendering pass. A separate browser acceleration smoke run was interrupted to prioritize capture resources; it is not reported as passing.
