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

## Further reference pass and visual document

The follow-up changes cloud shading from independent soft colour spots to warped density fields with denser interiors and thin, directionally lit edges. It keeps three density fields and three octaves per field. The final user-directed refinement uses a finer, nearly isotropic coordinate scale, less domain warp and softer edge light so clouds are smaller and less stretched. Smooth ridge crests remove the boundary height function's midpoint cusps. Longer-range aerosol and broader low banks separate the ridge layers.

Road and shared pavement materials now carry a wetness-controlled clearcoat lobe over their existing aggregate and base roughness. No clearcoat texture is used. Lake highlights use surface-normal ripples rather than diffuse colour ripples alone. The same four practical-light slots fade over 90–190 m instead of 55–100 m; their local illumination ranges and the total pool remain bounded. Authored amber emitters use lower, warmer radiance to limit whitening through tone mapping.

These changes add BRDF arithmetic and keep existing light slots active farther away. They do not establish hardware FPS parity. The original foliage, road-edge geometry, building detail and approximate reflection model still limit resemblance to the supplied concept.

### Matched capture method

`settleFilm()` is a QA-only hook: it converges grading without advancing weather or the solar clock. `captureState()` records the actual camera position, orientation and projection. The capture script fixes `evergreen`, elapsed time 13320, solar time `1800 * 7.74`, wetness .8, precipitation .35, cloud cover .96, mist .82, mood .86 and wind .32. It resets the car to the same road position before taking road, sky and lighthouse shore views.

The before build is based on `661294c` plus capture-only QA hooks and is retained locally at `artifacts/atmosphere-comparison/baseline-build/`. It is not a second Git checkout or worktree. The raw captures and generated documents remain in ignored `artifacts/`.

```sh
# Serve the preserved before build on 5404, and the candidate build on 5402.
CAPTURE_OUTPUT=artifacts/atmosphere-comparison/before GAME_URL=http://127.0.0.1:5404/ node tests/atmosphere-realism.cjs
CAPTURE_OUTPUT=artifacts/atmosphere-comparison/after GAME_URL=http://127.0.0.1:5402/ node tests/atmosphere-realism.cjs
node tools/make-atmosphere-review.cjs <reviewed-commit-sha>
node tools/print-atmosphere-review.cjs
```

The generator refuses mismatched weather or lenses, material camera differences, capture errors and increased texture allocations. Its self-contained HTML embeds unedited before/after screenshots and offers an overlay wipe. The five-page PDF retains side-by-side comparisons and records validation, resource counts and remaining limitations. Outputs are `artifacts/atmosphere-comparison/Atmosphere-before-after.html` and `.pdf`.

Validation for this follow-up: production build, all 28 quick checks, all six longer world checks, and targeted boundary, terrain-relief, pavement-contact and practical-light checks pass. Before and after capture reports record runtime/shader errors and renderer allocations; these are checked again when assembling the document.
