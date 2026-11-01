# Uploaded weathered sedan

The game now uses the user's `dirty-car.zip` asset as a complete vehicle, including its original textured interior. No brand or manufacturing year is inferred. It is a right-hand-drive sedan with a restrained worn dashboard, analog instruments, seats, enclosed windows, mirror housings and two authored wipers.

## Runtime contract

`createCockpit` loads `/assets/uploaded-car.glb` and `/assets/uploaded-car-surfaces.json`. It retains the prior `driverEye`, `rideHeight`, `wheel`, `state`, `radioPower`, `click`, `targets` and `update` interfaces, adds `vehicleConfig` for physics, and accepts `setViewMode('cockpit' | 'third-person')`.

The vehicle remains visible in both views. Third-person mode disables interior fill and mirror render-target updates, uses environment-lit mirror surfaces and enables body shadow casting/receiving. Returning to the cockpit restores its live mirrors. Camera movement and control bindings belong to `main.js` and `cameras.js`.

`update(speed, dt, car, position, weather, vehicleState)` consumes four wheel states in front-left, front-right, rear-left, rear-right order. Each wheel has independent steer-Y and spin-X pivots. Rotation is applied directly about +X, matching negative physics rotation during forward travel along −Z. The visible wheel centre follows `connection.y - suspensionLength - bodyToModelY`. The body-to-model offset rotates in the chassis frame before translation, so the rendered wheels stay aligned with physical contacts as the chassis compresses, pitches and rolls. Applying that offset in world Y displaced the tires on slopes.

`cockpit.state.wheels` exposes the actual mesh pivot angles, local/world centres, radius, suspension length and contact flags. The separately exposed Jolt telemetry can therefore be compared against the render geometry.

## Dimensions and ground alignment

The 0.82 source scale gives about 4.93 m length, 2.15 m mirror width and 1.46 m height. Tire radius is 0.33153 m. Front wheel centres are x≈±0.815m,z≈−1.536m; rear centres use z≈1.376m. The imported ground datum is zero. `rideHeight=−0.33152965` gives `bodyToModelY=−1.03152965`, consistent with physics connectionY −0.2 and suspension rest 0.5. Actual wheel heights then use measured suspension rather than a constant visual guess.

The driver eye is `[0.40,1.24,0.03]` in model coordinates. It sits within the uploaded cabin. The complete source body and wheels are retained; no separate fake exterior shell or ground-shadow plane is included.

## Materials and instruments

The supplied grime and wear textures remain on the car. Legacy normal/gloss/specular inputs are interpreted as OpenGL normals, roughness and restrained metalness. Body color stays 2048 px; normal maps and secondary maps are reduced to 1024 / 512 px for browser delivery. The resulting GLB is 3,661,992 bytes with 16,708 triangles, nine mesh groups, three materials and seven embedded textures. Meshopt is used without mesh simplification.

Gauge surfaces are fitted from original UV coordinates. The source dial artwork is copied into dynamic circular textures, with only the original baked red needle pixels replaced by neighboring dial pixels; physical needles provide the moving readings. The odometer and small FM strip are fitted to the dashboard without replacing the overall panel. Existing source steering and wiper geometry is animated rather than regenerated.

The original window dirt texture feeds the weathered-glass shader. Its opacity contribution is limited so fog, rain and dirt do not obscure the road markings. Source mirror housings remain, with fitted reflected views in cockpit mode.

## Provenance and reproduction

The supplied archive has no license/creator document. The project records it as a user-provided asset and does not label it CC0, MIT or otherwise freely licensed. `public/assets/uploaded-car-PROVENANCE.txt` records the original archive/FBX hashes, each source file, the transformations, and derived GLB/metadata hashes. `artifacts/uploaded-car-package.json` records the validated package contents and evidence boundary.

The conversion recipe is preserved in `tools/uploaded-car/`. It expects the safely extracted source at `/tmp/user-dirty-car` and the project at `/workspace/infinite-world`:

1. Extract the supplied ZIP only after rejecting absolute paths, `..`, backslashes and symbolic links, and checking total expanded size ≤150 MB. The original archive remains unchanged.
2. Run `blender --background --factory-startup --threads 1 --python tools/uploaded-car/inspect.py`, then `components.py`, to inspect and split connected material parts. Use `--threads 1` as two arguments when invoking Blender.
3. Run `python3 tools/uploaded-car/textures.py`; Pillow and NumPy are required. Then run Blender with `export.py` and `surface-data.py` using the same background command.
4. Copy `surface-picks.json` to `/tmp/user-dirty-car/picks.json` and run `python3 tools/uploaded-car/metadata.py`. NumPy fits the original steering/window planes and maps original gauge UVs to their authored 3D surfaces.
5. Install exact optimizer dependencies in `/tmp/vintage-optimizer`: `@gltf-transform/core@4.5.1`, `@gltf-transform/extensions@4.5.1`, `@gltf-transform/functions@4.5.1`, `meshoptimizer@1.3.0`. Copy `optimize.mjs` there and run it. The sequence is `dedup(), prune(), weld(), meshopt({level:'high'})`; all original triangles remain.
6. Reinspect bounds/materials and both camera views before replacing a production artifact. Changed tools/settings require refreshed hashes and visual evidence.

The optional Draco exporter was unavailable in Blender; this conversion uses Meshopt and does not depend on Draco. The unused source internal-ground AO image was not turned into a duplicate world shadow plane.

## Verification

First game import and cockpit/third-person/orbit captures completed with zero JavaScript, shader or asset errors. All four wheels reported contacts and their computed world centres matched the source-scaled radius. Root's actual-vehicle physics regression covers 1.2 km with maximum lane error 0.33 m and no flips or grounding problems. Independent browser QA covers steering, braking, wheel spin, camera transitions, radio and wipers before deployment. Software-rendered checks do not establish physical-phone frame rates.
