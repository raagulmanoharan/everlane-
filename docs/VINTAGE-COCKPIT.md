# A quieter enclosed cockpit

The default cabin is now an adapted **classic Land Rover Defender 110 by meeww**, distributed under CC BY 4.0 by the pinned carros catalog. It is a real modeled, enclosed, right-hand-drive vehicle. The earlier Jeep binary and integration backup remain available locally; the game no longer loads the Jeep.

The original asset contains the enclosed body, a flat dashboard, thin steering wheel, four round instrument bezels, a small radio, seats and three mirror housings. The restrained charcoal, grey-green and dull metal palette replaces the busy modern Jeep trim and display. The driver eye is `[0.56, 1.6856, 0]` in cabin coordinates, with the vehicle physics pose supplying its ground-relative offset. The main game's 70-degree camera remains unchanged.

The working speedometer, RPM gauge, odometer and FM tuner are generated surfaces fitted to the original modeled locations. Speed/RPM needles and the original steering geometry move in 3D. Three staggered render targets update the mirrors. Tinted weathered glass stays on the actual window geometry, and two application-modeled period-style wipers sweep through rain. The imported asset did not provide suitable wiper blades; this distinction is recorded in the license notes.

## Asset reduction

The source GLB is 8,081,216 bytes and roughly 475,311 triangles. The final cabin is **911,552 bytes**, **131,661 triangles** and **15 material batches** before instruments, glass effects and wipers. It is Meshopt compressed and uses KHR_mesh_quantization, both supported by the existing loader. Bounds after removing the separate covered-car display prop are approximately 2.612 × 1.716 × 4.849 metres (including mirror width). Source exterior wheels and undercarriage are omitted because the game is played inside the cabin and hides the cabin while rendering mirrors.

Exact author links, source commit, hashes and changes are in `public/assets/vintage-defender-LICENSE.txt`. The immutable source URL was checked for HTTP 200 and the expected 8,081,216-byte length. The catalog's recorded attribution and model-license audit are the redistribution evidence; the primary Sketchfab page could not be fetched directly by the research browser.

## Export recipe

The exploratory recipe is preserved under `tools/vintage-recipe/`; it uses the task's temporary inspection workspace, rather than pretending to be a one-command general asset importer. To reproduce in this workspace:

1. Fetch the exact immutable source URL in the license note into `/tmp/jeep-candidates/land-rover-defender-110.glb` and verify its SHA256 before processing.
2. Create `/tmp/vintage-candidates`, link `candidate.glb` to that source and `node_modules` to the project's `node_modules`, and copy `tools/vintage-recipe/preview.html` there. Serve that directory at `http://127.0.0.1:5184`.
3. Run `node tools/vintage-recipe/components.cjs` then `python3 tools/vintage-recipe/metadata.py`. These require Playwright/Chromium (paths are explicit in the script), NumPy and SciPy. The metadata fitter uses surface-plane SVD and convex hulls, and fits the authored steering rim for its pivot and axis.
4. Run `node tools/vintage-recipe/export.cjs`. It bakes a 0.14 scale, 180-degree Y rotation and translation `[0, 0.5656, -0.84]`, removes unneeded source parts (including `Object_669`, the separate covered vehicle), converts quantized attributes to float, applies the muted palette, and merges geometry by material. Copy the resulting `public/assets/vintage-defender.glb` to `/tmp/vintage-candidates/cabin-uncompressed.glb` before compression.
5. Install exact optimizer dependencies in `/tmp/vintage-optimizer`: `@gltf-transform/core@4.5.1`, `@gltf-transform/extensions@4.5.1`, `@gltf-transform/functions@4.5.1`, `meshoptimizer@1.3.0`. Copy `tools/vintage-recipe/optimize.mjs` there and run it. Its sequence is `dedup(), prune(), weld(), simplify({ratio:0.6, error:0.00035}), meshopt({level:"high"})` with MeshoptSimplifier and MeshoptEncoder. It also removes the covered-car material node as a second geometry-integrity check.
6. Inspect final bounds and rendered interior, and update hashes if the exporter or dependency versions change. Exporter: Three.js 0.180.0 from the project lockfile.

The recipe documents source admission and byte provenance; artistic approval comes from the game screenshots, not a successful export alone.

## Validation

A mobile 844 × 390 Chromium run verified authored steering rotation from real input (1.038 rad), acceleration to 36.76 km/h, increasing odometer, speedometer needle movement, radio toggle, three mirrors, and two rain wipers whose actual mesh rotations match −1.110 rad. No JavaScript, asset or shader errors were logged. Evidence is in `artifacts/vintage-cockpit-check.json`. Final atmosphere QA separately covers the production build and portrait-to-landscape input mapping. These software-browser checks do not establish real-phone frame rates.
