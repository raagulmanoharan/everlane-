# Atmosphere realism pass

Based on `cb600cbe09a5cd6d31b4016e266e26a913796bdc`.

Clouds use three normalized noise octaves, with denser interiors darkened and thin edges lit from the same density fields. Lower ambient fill, stronger sun, broader weaker surface mist, and restrained film effects preserve the deserted overcast mood while improving nearby surface clarity. Driving distance blur is removed; depth-aware motion blur, headlamp scattering, lighthouse scattering, and photographic depth of field remain.

Wet asphalt uses a .34 wet base roughness. Irregular puddles retain a .085 roughness floor and aggregate relief derived from the existing gravel sample. The asphalt albedo is no longer sampled as a bump map. Light counts, shadow settings, render-pass counts, and texture allocations are unchanged.

## Validation

- `npm run build` succeeds (existing Vite bundle-size and Jolt browser-external warnings remain).
- `npm test`: 28 quick checks pass.
- Targeted `terrain-relief`, `postprocessing`, `mood-weather`, `cinematic-clock`, `light-dust`, `local-lighting`, and `storm-budget` checks pass.
- Actual gameplay capture: build, start preview on port 5402, then run `node tests/atmosphere-realism.cjs`. `GAME_URL`, `PLAYWRIGHT_PATH`, and `CHROMIUM_PATH` override defaults. Captures and runtime/shader-error evidence go to ignored `artifacts/atmosphere-realism/`.
- Candidate road, sky, and keeper-pier lighthouse captures are reviewed with Chromium/SwiftShader. The initial sky capture prompted stronger density-based interior/edge contrast. The user subsequently rejected the candidate as patchy and unlike the reference; visual acceptance is outstanding. The original highway photograph is not present in this checkout.

Hardware FPS parity has not been established. Software-renderer timings are not hardware performance evidence. The optional longer world suite is outside this rendering pass. A separate browser acceleration smoke run was interrupted to prioritize capture resources; it is not reported as passing.
