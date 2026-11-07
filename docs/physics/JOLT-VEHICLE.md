# Jolt vehicle migration

The game now uses Jolt Physics 1.1.1 (MIT) for its chassis, streamed static collisions and complete wheeled-vehicle constraint. `src/vehicle-jolt.js` adapts the game’s pose and telemetry interfaces. `src/physics.js` retains terrain construction, streaming and recovery rules. The former custom drivetrain and Rapier dependency have been removed.

## Library comparison

- [Jolt Physics.js](https://github.com/jrouwe/JoltPhysics.js) exposes the engine, automatic transmission/clutch, differentials, brake torque, suspension springs and anti-roll bars in its [official wheeled vehicle example](https://github.com/jrouwe/JoltPhysics.js/blob/main/Examples/vehicle_wheeled.html). Selected because these systems run together in the native solver, including cylinder wheel casts.
- [Rapier](https://github.com/dimforge/rapier.js) was already providing the game's raycast suspension and tyre forces. Its vehicle controller accepts engine force and brake inputs; the old game supplied a custom engine/transmission and extra chassis stabilization.
- [cannon-es](https://github.com/pmndrs/cannon-es) provides RaycastVehicle and wheel forces, but would still need a separate engine/transmission implementation to satisfy this request.

The official Jolt example and published package bindings were inspected during integration. Package version is pinned in package.json and package-lock.json. The upstream license is retained under public/licenses.

## Behavior

The sedan uses its existing measured wheel positions, radius, mass and body hull. Jolt handles a rear limited-slip differential, five forward ratios, clutch disengagement, RPM-driven automatic shifts, per-wheel service and rear handbrake torque, differentiated front/rear suspension, cylinder contact tests and two physical anti-roll bars. The previous upright torque correction is removed. Terrain, bridge, curb, building and rock collisions share the same Jolt world.

Game controls smooth pedal/steering input, limit steering at speed, apply measured Ackermann geometry, interlock direction changes while moving, and taper pedal input near a 36 m/s governor (actual level-road cruise is lower). A bounded countersteer assist helps catch rear slip; holding the handbrake during a straight stop with no throttle progressively adds service braking. Tyre curves and wet/snowy contact materials now affect native grip. UI and audio read native RPM, gear and clutch state. No pose or velocity overrides are used for normal driving, drifting or jumping. See [the current handling pass](HANDLING-PASS.md) for tuning, measurements and limitations.

The single-thread WASM-compatible distribution works without cross-origin isolation headers. Static collision descriptors are JavaScript data until published to the solver. Temporary WASM objects and streamed bodies are explicitly released; the vehicle constraint retains a reference until its step listener is removed on disposal.

## Original migration validation (historical)

Existing physics-regression, pavement-physics and lake-bridge-driving tests pass. The combustion-drivetrain test now checks native gearbox/clutch behavior, coast-down, stopping, reverse interlock, wheel articulation, and suspension compression/rebound rather than the removed custom torque formula. The 1.2 km route stays within 0.37 m of its target lane in the tested seed. The production browser smoke test (`node tests/jolt-game-smoke.cjs`, after `npm run preview -- --port 5403`) initialized Jolt, accelerated to about 30 km/h in three simulated seconds, and rendered the fitted mirrors with no console or page errors. `artifacts/jolt-game.png` is actual gameplay. Software-browser captures validate rendering and integration, not hardware performance.
