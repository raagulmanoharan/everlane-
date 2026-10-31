# Evolving atmosphere and film treatment

The world uses Alea-seeded smooth regional fields instead of a fixed time-only rain cycle. See `src/climate.js`, `src/environment.js` and `src/sky.js`.

The climate target depends on longitudinal position, simulation time and altitude. Independent fields control rain, mist, cloud breaks, warmth and wind. Environmental values approach their targets with exponential damping: rain 32s, clouds 28s, mist 48s, warmth 42s, mood 38s, wind 20s. Wetness builds over 10s and dries over 150s. These are damping time constants, not hard state durations. Every property changes continuously; weather labels describe the continuous state rather than controlling it.

Three.js exponential distance fog uses the same colour as the shader sky horizon. The sun, hemisphere lighting and sky-derived image-based lighting share the climate state. The sky cubemap refreshes every 20 simulated seconds or after a large climate change; its resolution is 128 on mobile and 256 on desktop. Existing live mirrors render the same environment. Grass wind uses the climate wind value. Roadside and entrance lamps become brighter as outdoor light dims; reflective roadmarkers retain separate low-emission materials.

Automatic warm headlamp beams follow mist, rain and fading daylight. They are real scene lights attached to the vehicle, so road geometry and surfaces receive their illumination.

The film pipeline uses Three.js UnrealBloomPass for HDR highlights before tone mapping, followed by a restrained linear colour grade, ACES/sRGB conversion, FXAA, then fine monochrome grain/vignette. Grain changes at 24 Hz in physical-pixel coordinates. Full-screen fog is not faked by a grey overlay. Mobile bloom's brightest target is at most 450 pixels wide; desktop keeps SSAO, while mobile avoids its buffers. See `docs/POSTPROCESSING.md` for settings and limits.

`node tests/climate-generation.mjs` verifies 100 km spatial continuity, 20,000 seconds temporal variation, seed/cache determinism, smooth knot derivatives, relocation smoothing, rain/winter overrides, frame-rate consistency and disposal. `node tests/postprocessing.mjs` verifies effect bounds, linear/output ordering, smoothing, mobile resize budgets and cleanup. Browser checks cover real shader compilation, screenshots, controls and weather-linked cabin interactions. Software browser timings do not establish physical-phone frame rates.

QA-only controls at `?qa=1`: `__everwild.climate(state)` assigns a deterministic atmosphere, `evolve(seconds)` advances it without rendering every simulation tick, and `effects(bool)` toggles the film treatment for image comparisons. Production UI remains direct driving with no settings menu.
