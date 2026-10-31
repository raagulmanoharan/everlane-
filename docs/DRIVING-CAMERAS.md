# Cockpit and third-person driving

The camera button and keyboard C toggle two views without a menu or restart. The default is the cockpit. Double-clicking the scene centres the view; dragging looks around inside and orbits the car outside. Mobile portrait screens continue to use the landscape game surface with transformed pointer input.

`src/cameras.js` keeps the cockpit at the model-defined eye. Third-person uses a 58-degree field of view, a 7.2 m following distance and a damped position. It tracks heading without inheriting chassis roll. Terrain samples and nearby building collider boxes shorten or lift the chase camera to avoid passing through scenery. A subtle terrain-conforming contact shadow supports the mobile rendering path.

`createPhysics` accepts the model's wheel positions, radii, chassis dimensions and suspension rest length. Persistent wheel telemetry includes actual Rapier steering, axle rotation, suspension length and ground contact. The vehicle renderer consumes these values, so animation responds to braking, turns and uneven ground. The interior steering wheel also follows actual steering rather than a separate button-only animation.

QA hooks (`?qa=1`) include `__everwild.view('cockpit')`, `view('third-person')`, and snapshot camera/wheel state. `tests/driving-cameras.mjs` checks switching, follow damping, terrain clearance and building occlusion avoidance; the focused browser suite verifies the uploaded model, physical wheel transforms and real controls.
