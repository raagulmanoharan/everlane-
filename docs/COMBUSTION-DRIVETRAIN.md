# Combustion drivetrain — 30 October 2026

The vintage sedan now uses a five-speed automatically shifted combustion powertrain feeding the existing Rapier raycast vehicle. The player keeps the existing Drive, Brake, Reverse and Handbrake controls. This is a lightweight driving model, not a calibrated simulation of a particular production car.

## Behavior
- Engine starts at 850 RPM, with throttle response, a broad petrol-engine torque curve, five forward ratios, a reverse ratio and final drive.
- Forward shifts take 0.38 seconds: clutch opens, drive torque interrupts, the ratio changes, then clutch engagement restores torque. Hysteresis and a cooldown prevent gear hunting.
- RPM follows wheel speed and the engaged ratio, with launch slip and engine response. Engine torque tapers near the rev limit and the existing scenic-driving speed limit is approached smoothly.
- Lifting off adds ratio-dependent engine braking, rolling resistance and aerodynamic drag. Service brakes and the rear handbrake take precedence over axle forces, avoiding a Rapier braking/engine-force conflict.
- An opposite-direction request brakes first. Near rest, a 0.55-second disengaged transition precedes reverse or forward engagement; the service brake holds the car during this interval, including on grades. Brake alone never selects reverse. Reverse retains its own ratio and lower speed limit.
- Parking lock reaches approximately 39° on the inner front wheel and 29° outside. Rear steering remains zero. Steering progressively decreases with speed to limit lateral acceleration; the chassis turns through tyre forces, not an artificial yaw rotation.

## Model and feedback
The uploaded car's original four wheels retain separate steering and spin pivots. Its original gear-lever component was separated in Blender and exported as `Authored_Selector`; original textures and all 16,708 source triangles are preserved. The compressed GLB grows by approximately 1.4 KB. No duplicate generic lever remains.

The selector moves between D, N and R, with a small movement during automatic ratio changes. The odometer display includes the selected gear. The tachometer uses actual drivetrain RPM. Reverse lamps illuminate only after reverse engagement; direction-change braking illuminates brake lamps.

The existing MIT-licensed HexGL audio bus remains in use. A synthesized four-cylinder firing waveform, intake noise, gear engagement sound and reverse whine use drivetrain RPM/load/gear, not road speed as a proxy for RPM. Sources remain bounded and audio starts only after a user gesture. These are synthesized sounds, not recordings of a particular vehicle.

## Validation
- `tests/combustion-drivetrain.mjs`: idle, multiple upshifts with RPM drops and torque interruption, cruise governor, engine braking, service braking, reverse interlock/neutral interval, brake hold on a 6% grade, and independent Ackermann steering.
- Recorded upshifts: 4,123 → 2,658 RPM at 41.8 km/h; 4,211 → 2,875 RPM at 66.7 km/h.
- Flat-road cruise: 84.5 km/h; two seconds of closed-throttle coasting reduces speed to 73.7 km/h. Service braking stops from that speed within four seconds.
- `tests/vehicle-controls.mjs` and `tests/physics-regression.mjs`: braking, handbrake, suspension, spin, direction symmetry, stable 1.2 km route drive and collision streaming.
- `tests/drive-structures.mjs`: six flyovers, a tunnel and an overpass remain driveable.
- `tests/combustion-browser.cjs`: actual uploaded wheel meshes articulate while the parked body stays still; audio and tachometer agree with physics RPM; D/N/R, reverse lamps and the original selector are validated. Mobile-renderer landscape screenshots are saved.
- `tests/engine-audio.cjs`: offline Web Audio renders the actual engine sound against the recorded physics trace; output is non-silent and unclipped, with pitch falling across upshifts. The 13-second WAV in the review page is synthesized from this trace.

Software WebGL captures verify rendering and logic; they do not establish real-device FPS or subjective audio fidelity. Rendering changes add a separate authored selector draw and two small reverse lenses, without new textures or shadow maps.
