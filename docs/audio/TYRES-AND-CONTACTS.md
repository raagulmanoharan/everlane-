# Tyres, surfaces and impacts

Follow-up: [quiet suspension, body and airflow details](VEHICLE-FOLEY.md) share
the existing processor and preserve the tyre-impact attenuation below.

**12 November update:** quiet CC0 road/gravel/skid recordings now supplement
this original contact DSP. See [recorded driving audio](../physics/PATCH-CAR-INTEGRATION.md)
for licences, loading limits and validation. This document's no-download claim
describes the original procedural contact layer, which remains in use.

Tyre strikes and granular stone ticks are now mixed at 6% of their earlier
amplitude (about -24 dB). Wheel-contact events carry a tyre tag through the
physics queue into the synthesizer, so this reduction leaves continuous rolling
texture and body-collision sound levels unchanged. The audio check compares
equal seeded impacts and verifies over 22 dB of tyre-impact attenuation; the
real guardrail test verifies that wheel strikes retain the tyre tag.

The car now has a contact-driven sound layer alongside its existing combustion
engine, weather and radio. All new audio is original procedural synthesis; there
are no sample downloads, new dependencies or third-party recording licences.

## Research and design

- [Empa's traffic auralization work](https://www.empa.ch/web/s509/taura) separates
  tyre/road sound from propulsion, using spectral synthesis for traffic noise.
- [A framework for the acoustic simulation of passing vehicles](https://pmc.ncbi.nlm.nih.gov/articles/PMC11446978/)
  describes rolling and propulsion as separate contributions. Our implementation
  uses that separation, not the paper's full traffic/pass-by model.
- [Agarwal and McDermott's rolling/scraping research](https://mcdermottlab.mit.edu/bib2php/pubs/makeAbs.php?loc=agarwal21)
  motivates contact excitation rather than simply looping and pitching a clip.
- [Jolt wheel telemetry](https://github.com/jrouwe/JoltPhysics/blob/master/Jolt/Physics/Vehicle/WheeledVehicleController.h)
  supplies longitudinal slip ratio and lateral slip angle. The latter is radians
  in `WheelWV`, even though its friction-curve settings use degrees.
- [Jolt contact callbacks](https://jrouwe.github.io/JoltPhysicsDocs/5.0.0/_contact_listener_8h_source.html)
  supply contact manifolds. We read velocities and materials there; callbacks do
  not modify physics or create audio nodes.

This is a lightweight perceptual model informed by these sources, not a measured
vehicle/acoustic simulation or a claim of indistinguishable recorded realism.

## Behaviour

`driving-surfaces.js` classifies the four actual wheel contact points using the
existing highway, flyover, neighbourhood, pavement, lot and authored-journey
bounds. An overhead road does not classify the surface beneath it as asphalt.
Rock colliders identify themselves. Steep exposed ground uses rock; shoulders
use gravel/dirt, and unpaved flat ground uses grass. Tiny shader-only dirt patches
do not have individual collision materials. Snow blends into the contact layer
with the existing weather transition, with less cover on cleared roads.

`physics.js` samples contacts at 20 Hz. Mixed road/verge contacts blend instead
of switching the whole car to one material. Total chassis speed includes lateral
slides; native wheel slip adds tyre scrub and wheelspin. Airborne tyres are silent.

`vehicle-jolt.js` tags the shared collision triangles: asphalt decks, concrete
pavements, metal guardrails and stone boundaries. Building solids are concrete
unless their descriptor supplies another material. Rocks carry rock metadata.
Normal approach velocity controls the impact strength; tangential contact
velocity controls scraping. Contact centroids pan impacts relative to the car.
Normal tyre suspension contacts do not create crash sounds. Per-material cooldowns
coalesce manifold/triangle contacts; queues hold at most six recent hits. Old
events are discarded. Teleport/recovery suppresses landing noise for 650 ms.
Low rails can intercept a tyre before a chassis manifold exists. These strikes
require both a real wheel contact and a sharp velocity change; the contact point
is matched against the resident rail cells to recover its material. Ordinary
asphalt traction and merely being near a rail do not trigger impacts.

`road-synthesis.js` combines tyre-body rumble, filtered road texture, irregular
distance-driven stone contacts, grass rustle, wet-road spray and slip-driven
scrub. Grain density follows travel speed. Rail impacts excite longer inharmonic
metal modes; stone and concrete produce shorter, heavier body thumps. Soft-ground
chassis contacts are quieter and more damped. Each hit varies its tuning and
excitation. Sustained rail/wall contact produces friction, not repeated crashes.

The cabin rolls off high frequencies and lowers the level. Parameters crossfade
over roughly 110 ms; scraping fades faster. Stationary tyres are silent while the
existing engine continues idling. The shared sound-volume slider, pause and tab
visibility lifecycle control this layer too.

## Performance and verification

One stereo AudioWorklet, two persistent texture states, six preallocated modal
impact voices; no per-sample buffers/nodes. Synthesis continues independently of
rendering. Control messages are capped at 30 Hz; a 600 ms stale-input watchdog
fades rolling/scraping sound if updates stop. No new render passes, geometry or
runtime network requests for recordings. Collision tags add four bytes per mesh
triangle and are recycled with their existing streamed bodies.

The 48 kHz offline check rendered two seconds in roughly 60–65 ms on this executor
(about 3% of one CPU core, not a desktop FPS benchmark). Surface RMS levels were
0.011–0.031 before the game's master gain; cabin levels were lower. Six maximum
strength overlapping impacts passed the headroom check. These measurements
establish signal behaviour; subjective realism still depends on listening.

- `node tests/driving-surfaces.mjs`: real bounds/height classification, mixed
  surfaces, weather, cooldown, stale events and reset suppression.
- `node tests/road-contact-physics.mjs`: native Jolt collisions against tagged
  mesh rails and solid walls, glancing scrapes, streamed barrier tags, reversing,
  mixed contacts, airborne tyres and absence of false impacts.
- `node tests/road-synthesis.mjs`: 24/48 kHz finite output, level/headroom/DC,
  cabin attenuation, stops, panning, voice limit and disposal. Writes stereo WAV
  auditions and metrics to ignored `artifacts/road-audio/`.
- `node tests/road-audio.cjs`: real Chromium worklet output driven by native wheel
  telemetry; full engine/weather/road bus unlock, pause/resume and disposal.
- The actual game was driven to 31 km/h with the new layer active; surface
  telemetry reported asphalt, Escape paused it, and no page errors occurred.
- The 1.2 km procedural driving regression and pavement/streaming tests pass.

Modern desktop browsers with AudioWorklet are the supported path. If its module
fails to load, this additional layer reports `unavailable`; existing engine and
weather audio retain their own fallbacks. We deliberately do not run continuous
DSP on the rendering thread as a fallback.
