# Pre-rain gust fronts

The ImageGen [reference](references/pre-rain-gusts-reference.png) was generated
before implementation. It is a concept, not a gameplay screenshot: a grey road,
wind bending the verge, low broken wisps of loose dust, then rain settling the
dust. The deserted, damp woodland should not become an orange desert sandstorm.

## Research and choice

[NOAA's gust-front explanation](https://www.nesdis.noaa.gov/about/k-12-education/severe-weather/what-gust-front)
describes storm outflow arriving before local rainfall and lifting dust where
loose, dry material is available. This is the physical basis for the sequence;
it is an art-directed approximation, not a fluid simulation.

Evaluated on 2026-11-03:

| Option | Fit for this game |
| --- | --- |
| [Quarks](https://github.com/Alchemist0823/three.quarks), MIT | General particle editor/runtime with force, turbulence and batched rendering. Version 0.17.1 requires Three >=0.182; particle behavior updates run on the CPU. Useful for a broad effects pipeline, excessive for this single effect. |
| [Three Nebula](https://github.com/creativelifeform/three-nebula), MIT | Flexible emitters and behavior modules. Version 13.3.0 accepts our Three version; its simulation still visits particles on the CPU. |
| [NewKrok three-particles](https://github.com/NewKrok/three-particles), MIT | Version 3.0.0 offers a GPU compute path but needs WebGPURenderer and Three ^0.182; the game uses WebGL2 and Three 0.180. |
| Existing GPU weather and volume pass | Reuses the game's noise, depth, light scattering, vegetation wind and audio. No dependency upgrade, additional volume pass or fluid solver. Chosen for this bounded effect. |

The sequence is seeded and varies from front to front. About 78% of qualifying
dry-to-wet approaches get a gust. A front builds over eight seconds, holds with
slow variation, then releases. Rain opens gradually after a 22–38 second
approach. Established rain and snow are never stopped. A dry interval and a
three-to-six-minute cooldown prevent recurring gusts inside a persistent storm.

Wind strength feeds the existing trees, undergrowth, grass, precipitation and
weather audio. It changes amplitude without multiplying a changing speed by the
large elapsed clock. The added audio is a quiet, smoothed low-frequency rumble;
cabin filtering and attenuation remain active. There are no voices or animals.

Dust comes from dry shoulders and loose ground, weakens under forest cover, and
is suppressed on wet ground, snow, water, paved surfaces, building footprints
and authored interiors. Wisps may drift from the shoulder onto the road.
Damp locations receive a thinner moving mist. Rain washes the dust out, and
ground wetness now follows actual precipitation rather than cloud amount.

## Rendering budget

- Existing quarter-resolution fog ray march: still 24 steps, two draws including
  its denoiser, no new render targets or shadow maps. The dust branch exits when
  inactive; active samples use a small outdoor/height lookup.
- One 16×16 RGBA half-float terrain texture (2 KiB), one fixed 256-point pool,
  one additional draw only during the gust. Particle motion runs in GLSL.
- Four terrain samples at most per update, none while stationary after warmup.
  A 96 m reserve surrounds the 36 m soft effect radius. A ring cache retains
  overlapping particles in world space as the vehicle moves.
- The texture, particle shader and vertex buffers are initialized during loading,
  before driving, including one discarded 1×1 warmup draw.
  No texture generation, geometry creation or library loading starts with rain.

## Verification

`tests/gust-front.mjs` checks determinism, smooth attack/release, cooldown,
cancellation, wet/snow exclusions, and the real Environment transition. For
the evergreen test approach, wind exceeds 0.2 at 5.4 s and rain exceeds 0.01 at
25.3 s. The maximum rain increase at 60 Hz is 0.000834 per frame.
A separate 15-minute drive through the unmodified evergreen climate produced
two gust fronts across three rain episodes, so the sequence also triggers without
the QA forecast override.

`tests/pre-rain-dust.mjs` checks outdoor source masks, fixed buffers, four-query
limits, zero stationary cache work, and preservation of existing world-space
particle roots when the reserve moves. Both checks are in `npm test`.

`tests/gust-render.cjs` compiles the production dust and fog GLSL in WebGL2.
Actual volume pixels change with dust, change again with its movement, and
show weaker scattering for wet-ground mist. Scene depth stops the effect and
headlights illuminate it. No shader/GL errors or resource growth were found.
The fixture held at 15 geometries and 24 textures across dust/mist/off states.
Those counts also match the loading-time warmup, so the first gust allocates no
additional geometry or texture. The four full-world captures reported no runtime
or shader errors; dust is zero by the first-rain capture while rainfall rises.

`tests/weather-synthesis.mjs` verifies the added rumble against the quiet-weather
mix. Full-mix-scaled RMS is 0.00184 outdoors and 0.000875 in the cabin; peak cabin
amplitude is 0.00467, leaving ample headroom. Existing rain/thunder tests pass.

All 56 quick regression checks pass. Chromium here uses SwiftShader: these
results verify bounded resources and correct rendering, not hardware GPU FPS.
Active dust has a small sampling/math cost that still needs measurement on a
representative desktop GPU.

Actual world captures use `tools/capture-pre-rain-gusts.cjs`, the same seed and
roadside camera across before/gust/first-rain/rain states. Generated concept
art is kept separate from these game renders.

The initial road-level capture was too faint. Increasing dry-source density
from 0.040 to 0.075 made low wisps readable without increasing their height,
range or particle count. A same-weather gust-on/off capture confirms that the
change stays around ground and shoulders; the skyline and road remain legible.
The capture has 8,458 pixels changing by more than 3/255 in at least one channel.
The final shader probe reports dust pixel change 0.00695, advected change 0.00411,
and wet-mist change 0.000502 in its linear half-float volume buffer.

`/review/pre-rain-gusts.html` provides the actual-game comparison and a six-second
motion diagnostic using production shaders in an isolated test scene. These
review assets are not requested during game startup.
