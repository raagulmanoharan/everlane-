# Recorded driving audio and slip assists — 12 November 2026

The subsequent [engine continuity correction](../audio/ENGINE-CONTINUITY.md) supersedes the eight-loop playback architecture below. This report retains the original integration measurements.

The Jolt car now reduces excessive driven-wheel spin and releases locked wheels
during service braking. Recorded engine, tyre and gear layers add mechanical
texture while preserving the quiet contact, weather and radio mix. Handbrake
slides, suspension, reverse and jumps remain native physics behaviours.

## Baseline and scope

- Started from `159d6b651025ca3db768856ee13cf41761169575`, with a clean checkout.
  Fetched `origin/main` at `713739f`; the starting branch was three commits ahead
  and zero behind. Earlier streaming, fog and wet-road changes are preserved.
- Work branch: `feature/recorded-car-audio-assists-2026-11-12`.
- Inspected [Patch Realistic Car](https://patch.gg/patch/car), its source, licence,
  car controller, audio mixer and recording credits at upstream commit
  `96d732c21f3c084b806d93334b5d872a8986d9dc`.
- Kept Jolt, existing tyre curves, spring/anti-roll settings, engine/transmission,
  contact materials and cylinder wheel casts. No Rapier, new visual assets,
  renderer, second physics loop, camera controller or recovery system imported.
- No world/address/save-schema changes. No merge or production deployment.

## Implementation

1. `vehicle-assists.js` estimates slip from each wheel's rotational speed and
   chassis velocity along that wheel's contact direction. The latter includes
   chassis angular velocity at the contact point. Four reused wheel records
   feed progressive rear-drive traction control and independent wheel ABS.
2. Traction control cuts at most 35% of requested throttle, releasing smoothly.
   ABS modulates native wheel brake torque; it does not change body position,
   velocity, tyre friction or suspension. Both bypass intentional handbrake
   slides. Airborne wheels release brake modulation; reset restores all values.
   `drivingAssists:false` is available for paired diagnostic tests.
3. `recorded-car-audio.js` loads eleven local Ogg files after the existing driving
   gesture: five RPM layers, road/gravel/skid loops and three gear clicks.
   Adjacent engine layers use equal-power crossfades. Jolt RPM, load and shift
   events control the sound; actual wheel contacts control surface contributions.
   Cabin filtering, snow attenuation and airborne silence apply to tyre loops.
4. Existing grass, wet-contact, scrape and impact synthesis remains. Tyre impact
   attenuation remains 6% of its earlier amplitude. No backfire or louder crash
   layer was added. Recorded loops supplement the contact DSP rather than
   replacing its per-wheel physical cues.
5. Synthesis plays immediately while recordings load. Failed/missing engine
   recordings retain the existing AudioWorklet fallback. Successful loading
   fades and retires that worklet. Pause, resume and disposal share the existing
   bus lifecycle; disposal during loading aborts downloads and cannot revive it.

The source engine recordings are a flat-four, adapted to this sedan's mix. They
are not a recording of the specific car, a fully simulated exhaust or a claim of
indistinguishable real-vehicle sound. The preview is for listening and tuning.

## Asset provenance and cost

The selected recordings total **280,516 bytes**, approximately 281 KB. They are
mono, under seven seconds each, with hashes, authors and original Freesound
links in `public/assets/car-audio/manifest.json`. All six original source pages
were checked for CC0 links on 12 November. Patch/controller adaptation notices
are in `public/licenses/Patch-Car-NOTICES.txt`; the game's credits link both.

The game-asset packaging CLI was unavailable. Admission therefore used an
isolated pinned checkout, a staged closed file roster, manual source-licence
checks, ffprobe inspection and SHA-256 verification. This is **not** a canonical
`game-dev` package receipt. No upstream application code was executed.

Two fetch/decode workers limit concurrent loading, with an eight-second fetch
timeout. Eight buffer loops and at most three transient gear voices are shared
by the car. Only two engine loops contribute at any RPM. Parameter updates run
at 30 Hz, with ramps between updates. Measured decoded memory was **5,110,288
bytes** at Chromium's 44.1 kHz rate; the manifest estimates 5.56 MB at 48 kHz.
There is no new rendering pass, geometry or streaming worker.

## Validation and measured changes

Paired native Jolt diagnostic courses use ordinary analogue inputs. These are
repeatable fixtures, not rendered gameplay journeys or calibrated vehicle data.

| Check | Assists off | Assists on |
| --- | ---: | ---: |
| Excess driven-wheel travel during wet-mud launch | 253.56 | 191.77 (24.4% lower) |
| Final launch speed | 21.81 m/s | 22.52 m/s |
| Low-grip braking entry speed | 20.011 m/s | 20.030 m/s |
| Low-grip stopping distance | 54.68 m | 47.63 m |
| Locked-wheel time, summed across wheels | 15.017 s | 0.083 s |

The handling regression passes acceleration, coasting, surface differentiation,
left/right turns, handbrake recovery, suspension and ramp flight/landing. With
assists on, 0–50 km/h changes from 5.63 s to 5.82 s; the slide peaks near 25° and
recovers. Native tyre-curve checks explicitly disable assists to isolate grip.
Turn symmetry now measures lateral travel relative to the heading when steering
starts, avoiding initial yaw bias; the existing 0.3 m tolerance is unchanged.

Released-county collision journeys pass in both directions:

- Keeper Pier: receiving road → entrance → campus → exit → receiving road,
  approximately 1.80 km per direction; maximum tracking error below 0.58 m.
- North Observatory: equivalent complete route including its hall, approximately
  2.62 km per direction; maximum tracking error below 0.53 m.

These are continuous physics drives on streamed collision geometry. Initial
placement is a fixture setup; subsequent travel uses vehicle inputs, not
teleports or recovery. They do not substitute for full rendered visual journeys.
Their existing collision construction occasionally exceeds a frame budget
(observed moving slices up to about 41 ms); this change does not solve that
separate streaming cost.

Real Chromium audio checks pass locked/no-download startup, the eleven-file
roster, audible restrained output, headroom, surface/airborne transitions,
pause/resume, disposal, loading cancellation and unavailable-recording fallback.
Procedural-engine tests explicitly select `recordings:false`; the new recorded
suite covers the production default. Existing live Jolt-contact/audio bus tests
also pass. Test HTTP 503s are injected fixtures, not external service incidents.

The native cockpit WebGPU smoke check passes with no recorded runtime or asset
errors and stable source hashes. The actual 320×240 screenshot was inspected:
the cockpit and existing gloomy Mere City render remain intact. It covers only
three keyboard-driven frames/about 5 cm, and the initial audio snapshot is still
loading. Browser audio tests separately cover completed loading and playback.
This software-adapter check is **not** a performance comparison or a full visual
journey. No MacBook/Chrome hardware FPS parity has been established.
The capture predates the final disposed-state guard in audio startup; the final
browser lifecycle test validates that guard. Scene and physics source did not
change after capture.

The production build passes with built-in props (`VITE_MEGASCANS_ASSET_BASE=`).
Existing large-bundle and Jolt externalization warnings remain.

## Evidence and reproduction

- [Compact measurements and source hashes](patch-car-evidence/validation.json)
- [Audio preview](patch-car-evidence/driving-audio-preview.mp3): 16-second offline
  render of the production recorded mixer driven by a saved actual Jolt
  acceleration trace. It is **not** a live-game recording, and excludes weather,
  radio and procedural contact layers. No loudness normalization was applied.
- [Actual native cockpit smoke capture](patch-car-evidence/native-cockpit.png)

Physics/assets: `node tests/vehicle-assists.mjs`, `node tests/vehicle-handling.mjs`,
`node tests/recorded-car-assets.mjs`, `node tests/vehicle-controls.mjs`,
`node tests/combustion-drivetrain.mjs`, `node tests/road-contact-physics.mjs`,
`node tests/driving-surfaces.mjs`, `node tests/road-synthesis.mjs`.

With Vite on port 5402: `node tests/recorded-car-audio.cjs`; set `GAME_URL` for
`tests/road-audio.cjs`, `tests/engine-worklet.cjs`, `tests/engine-audio.cjs` and
`tests/neon-audio.cjs` as needed. The browser scripts currently use this
environment's Chromium/Playwright paths, like existing repository checks.

County drives: run `tests/connected-campus-driving.mjs` with
`COUNTY_ATLAS_ROOT=public/world/releases/8bf9e74d29bad807c0532bbf1bba763945e6dc354958e453c47e85f8470423d2`
and `DESTINATION_SITE=keeper_pier` or `north_observatory`.

Rollback: revert this feature commit. It changes neither persisted data nor
destination identities; the prior synthesized engine and native unassisted
Jolt handling remain in the parent commit.
