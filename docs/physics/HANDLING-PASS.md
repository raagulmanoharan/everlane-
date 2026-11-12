# Vehicle handling pass — 7 November 2026

Subsequent change: [12 November slip assists and recorded audio](PATCH-CAR-INTEGRATION.md).
The original handling pass below remains historical evidence.

Starting point: `d219db7`, isolated on `feature/vehicle-handling`. Remote main was
verified at `9c3e639`; preserve the existing WebGPU and separately licensed prop
work. No merge or deployment is part of this pass.

## Implementation sequence and acceptance

1. Record the existing Jolt car on repeatable acceleration, handbrake, cornering,
   suspension and ramp scenarios. Preserve that module for comparison.
2. Keep native engine/transmission, cylinder wheel casts and four suspension
   constraints. Author torque/tyre curves, differentiated axle suspension and
   anti-roll tuning. Preserve wheel positions and body geometry.
3. Resolve actual wheel-contact material with a bounded per-wheel cache; use wet
   asphalt, concrete, gravel, dirt, grass and rock traction/rolling resistance.
   Preserve quiet tyre impacts and the existing audio interfaces.
4. Add progressive steering and limited countersteer assistance, including
   correction authority during slides. Handbrake locks the rear wheels; holding
   it straight with throttle released also blends in service braking. No
   scripted sideways velocity, body rotation, auto-drift button or jump impulse.
5. Make rollover recovery distinguish airborne motion from grounded overturns.
   Keep water recovery, cinematic reset, reverse interlock and phone controls.
6. Validate acceleration/coasting/reverse, left/right symmetry, grip differences,
   drift initiation/recovery, suspension compression/rebound, continuous ramp
   flight/landing, and ordinary-input journeys on the frozen roads.
7. Inspect the actual native cockpit/chase integration and record runtime errors.
   Compare physics timings separately from rendering and collision streaming;
   software-container timings are not desktop GPU/FPS guarantees.

No new visual assets are planned. Existing car, wheels, materials, camera rigs
and world scenes remain the visual reference. Diagnostic collider primitives
are test fixtures, not new game art.

## Evidence

This is an assisted road-sedan tune, not a calibrated real vehicle or GTA's
proprietary handling model. Jolt already provides the necessary solver; no
additional physics dependency, renderer pass, model or texture was added.

### What changes while driving

- Pedal pressure ramps in; the native torque curve, clutch and five-speed gearbox
  determine acceleration. Coasting has explicit aerodynamic drag and rolling
  resistance. The forward governor is 36 m/s; reverse remains 7 m/s.
- Front/rear springs are 1.65/1.52 Hz with separate damping and anti-roll tuning.
  There is more usable compression and droop, and a less artificially low centre
  of mass. The imported car's 750 kg mass, wheelbase, hull and wheel locations
  remain unchanged.
- Longitudinal-slip and lateral-slip curves let tyres progressively lose and
  regain grip. Rear limited-slip differential and rear-only handbrake locking
  allow slides. During handbraking, rear lateral grip is additionally reduced;
  this and limited countersteering are deliberate game assists, not claims of
  a full tyre simulation.
- Wet asphalt, concrete, gravel, dirt, mud, grass, rock, wood, metal and snow have
  distinct grip/rolling resistance. Snow and wetness use the live world uniforms.
  Contact-triangle material tags take precedence; generic ground is classified
  at most every 50 ms per wheel, also shared with surface audio. Grip blends
  instead of stepping abruptly at a material boundary.
- W/Up accelerates; S/Down brakes opposing motion then reverses. Space locks the
  rear wheels for a slide. Release the accelerator and hold Space straight to
  stop: service braking progressively assists because the game has no separate
  player brake key. Phone analogue input and the existing quiet impact audio
  interface remain compatible.
- Ramps launch the body through suspension/contact forces and gravity. There is
  no jump impulse, velocity injection or scripted yaw. An inverted car must have
  ground contact for 1.2 seconds before recovery; airborne rotation does not
  interrupt a jump. Water/manual recovery and the existing fade remain intact.

### Measured handling comparison

`tools/handling-course.mjs` uses the actual Jolt WASM vehicle, the actual car
configuration and identical analogue input sequences on diagnostic colliders.
These are physical simulation results, **not rendered journeys or calibrated
real-world vehicle measurements**. Baseline code was preserved before editing.

| Repeatable scenario | Baseline | Candidate |
| --- | ---: | ---: |
| 0–50 km/h | 6.08 s | 5.63 s |
| Speed after 24 s full throttle | 82.3 km/h | 120.2 km/h |
| Peak left/right handbrake slide | 2.4° / 2.4° | 25.7° / 25.7° |
| Time sliding above 8°, at over 6 m/s | 0 s | 0.75 s each side |
| Slip after catching the slide and stopping | effectively zero | under 0.4° |
| Controlled ramp, continuous flight | 0.73 s | 0.82 s |
| Ground contacts after landing | 4 | 4 |

Before this pass, changing a test surface label from asphalt to gravel/grass/dirt
made no difference to the driven trajectory. The same candidate corner sequence
ends at 55.3 / 51.5 / 37.5 / 40.4 km/h respectively. These values compare that
specific pedal/steering sequence, not maximum possible speed on those surfaces.

Compact measurements: [before](handling-evidence/before.json),
[after](handling-evidence/after.json),
[handling and recovery assertions](handling-evidence/handling-regression.json).
Full 5 Hz trajectories regenerate under `artifacts/handling/`.

### Driving gates and changes to tests

- **1.2 km regression route:** uninterrupted keyboard-input simulation, maximum
  lane error 0.34 m in the final repeat (0.30 m in the earlier run), upright, no
  terrain fall-through; brakes and cross-tile reset pass. The separate 50-second
  full-throttle straight test checks the new 36 m/s governor, more than 1 km of
  collision streaming, zero recoveries and no emergency rebuilds after startup.
- **Lighthouse:** receiving road → entrance → main approach → campus → exit →
  receiving road, both directions, about 1.8 km each; maximum tracking errors
  0.56 / 0.57 m. [Report](handling-evidence/lighthouse.json).
- **Observatory:** the corresponding 2.62 km journeys pass both directions,
  including driving through the hall; maximum errors 0.51 / 0.52 m. A separate
  manual-recovery test restores an interior road pose.
  [Report](handling-evidence/observatory.json).
- These long journeys run the real production physics and collision streaming
  with ordinary pedal/steering inputs. Initial placement is setup only. No
  teleport, recovery or velocity edit occurs during either journey. They are
  headless physics evidence, **not fully rendered continuous journeys**.
- The first lighthouse run stalled at its exit. Its old test guide followed the
  shoulder beyond the junction opening into the resumed guardrail; wheel
  telemetry recorded concrete/metal contact and loss of support. The old car
  happened to get through. The test guide now joins the traffic lane earlier
  using a cubic offset, and its steering conversion matches the current speed
  limit. World geometry, collision and acceptance thresholds were not relaxed.
  Both directions were rerun from the receiving road after this correction.
- The old steering symmetry fixture placed its nominal road 10 km away; it was
  therefore testing wet grass after traction became surface-aware. It now
  supplies an actual wide asphalt road. Direction and symmetry assertions remain.
- The gearbox test permits five seconds for its full stop from the higher new
  approach speed, instead of four. Reverse interlock, gear/RPM, coast-down,
  articulation and suspension assertions remain in place.

`tests/vehicle-handling.mjs` adds trajectory-based gates for acceleration,
coast-down, grip differences, left/right slides and recovery, suspension travel,
natural takeoff/landing, changing live weather grip, bounded surface queries,
and airborne-versus-grounded rollover recovery. It is registered in the quick
check suite.

Existing vehicle controls, combustion drivetrain, road-contact physics, pavement
physics, collision staging, recovery transition/readiness, phone controller,
driving cameras, photography, driving surfaces and lake-bridge driving checks
pass. Production build passes with the existing large-chunk and Jolt
`node:module` externalization warnings. [Check output](handling-evidence/checks.json).

### Performance and remaining gates

The additional runtime state is bounded to four wheel caches and reusable force
data. No additional bodies, wheel-cast count, terrain rebuild policy, lights,
draw calls, textures or render passes are introduced. Contact classification is
shared with audio. Native Jolt still runs two collision substeps at 60 Hz.

Raw solver timings, streamed CPU observations and native browser inspection are
recorded separately below. These container results cannot establish desktop
hardware FPS parity or replace a player feel test on a real GPU. In particular,
the longer journeys still record occasional collision-build slices over a frame
budget; this handling pass does not claim to eliminate the world's streaming
hitches. It also does not claim photorealism from a physics change.

After closing the software browser, three sequential before/after solver trials
gave a median scenario p95 of **0.088 → 0.114 ms** for input plus the raw Jolt
step. Across trials/scenarios, p95 ranged 0.072–0.112 ms before and 0.082–0.144 ms
after. This is a small absolute cost, not zero cost.
[Trial data](handling-evidence/timings.json).

A separate 400 m lighthouse approach, including production collision streaming,
recorded step p95 **1.212 → 1.255 ms**, p99 **1.575 → 1.972 ms**, maximum
**8.16 → 10.65 ms**. Both performed 16 collision rebuilds, with only the initial
emergency build. The route uses the existing seeded-world profiling fixture,
not the frozen county used for the longer journey acceptance tests. These are
single shared-container runs, so maxima and small deltas are noisy; do not read
them as hardware parity or a universal hitch budget.
[Before](handling-evidence/streaming-before.json) ·
[After](handling-evidence/streaming-after.json).

### Actual game inspection

The native WebGPU production renderer was inspected at the lighthouse approach,
with the existing car and native chase/cockpit cameras. These are actual game
captures, not generated concepts or renders of the diagnostic physics course.
The chassis is supported by the road, and cockpit/steering-wheel/mirror rendering
remain intact. The world materials and scenery were not redesigned in this pass.

![Native chase view](handling-evidence/handling-lighthouse-approach-canvas.png)

![Native cockpit after actual C and S input](handling-evidence/native-motion-reverse.png)

At 960×540, the actual-keyboard smoke completed 8 forward and 10 handbrake frames,
then hit its wall-time limit after 10 of 12 requested reverse frames on SwiftShader.
It recorded no recovery or renderer error. This run is **incomplete**, retained
as such in [its evidence](handling-evidence/native-960-incomplete.json). Its
screenshots remain valid visual observations. The controls retry uses 480×270
with the same production rendering configuration and frame counts, and an
explicitly recorded 240-second per-phase software timeout. That retry is only
an integration gate; it cannot establish comparable visual quality or real-time
driving performance. Full hardware-rendered drift laps and subjective player
feel remain a review gate on a desktop GPU.

**Retry passed:** all 40 requested native RAF frames completed with actual
W → Space → C/S → Space input, no recovery and no WebGPU/page/console errors.
The forward input moved the car and C changed the native camera. Source and
capture-tool hashes were unchanged during the run. This was a short controls
smoke, not a complete rendered journey or a braking-distance benchmark.
[Native controls trace](handling-evidence/native-controls.json) ·
[Capture provenance](handling-evidence/native-capture.json).

### Repeating the checks

Run from the project root with installed dependencies:

```sh
node tests/vehicle-handling.mjs
node tests/vehicle-controls.mjs
node tests/combustion-drivetrain.mjs
node tests/physics-regression.mjs
COUNTY_ATLAS_ROOT=public/world/releases/cc617d3b4d4cc1f5a35dd7f8073fccdcf9fa3a930b821d865d85256e2dc6c912 DESTINATION_SITE=keeper_pier node tests/connected-campus-driving.mjs
COUNTY_ATLAS_ROOT=public/world/releases/cc617d3b4d4cc1f5a35dd7f8073fccdcf9fa3a930b821d865d85256e2dc6c912 DESTINATION_SITE=north_observatory node tests/connected-campus-driving.mjs
npm run build
```

The native screenshot tooling accepts `CAPTURE_BACKEND=webgpu`,
`CAPTURE_NATIVE_MOTION=1`, `CAPTURE_VIEWPORT=480x270`, and
`CAPTURE_NATIVE_WALL_MS=240000` for a bounded software-adapter controls review.
Do not compare reduced-resolution captures to the 960×540 shots as visual parity.
No merge or deployment was performed.

### Sources

- [Jolt Physics.js](https://github.com/jrouwe/JoltPhysics.js), pinned at 1.1.1.
- [Native wheeled-vehicle example](https://jrouwe.github.io/JoltPhysics.js/vehicle_wheeled.html).
- [WheelSettingsWV](https://jrouwe.github.io/JoltPhysics/class_wheel_settings_w_v.html):
  longitudinal slip, lateral slip-angle curves, suspension and brake parameters.
- [JavaScript callback bindings](https://github.com/jrouwe/JoltPhysics.js/blob/main/JoltJS.h):
  `VehicleConstraintCallbacksJS.GetCombinedFriction` preserves native tyre/load
  solving while applying the contacted surface's coefficient.
