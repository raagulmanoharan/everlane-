# Enclosed 4×4 cockpit research — 29 October 2026

The selected integration candidate is **Jeep Grand Cherokee Trackhawk by David_Holiday**, published under **CC BY 4.0** on [the original Sketchfab listing](https://sketchfab.com/3d-models/jeep-grand-cherokee-trackhawk-f8024595e11c48119877c9c7cc554abc). The [pedrosoandre/carros public catalog](https://github.com/pedrosoandre/carros) redistributes a 2.41 MB web-optimized GLB and records the author, original URL and license in cars.json. Its [model-license audit](https://github.com/pedrosoandre/carros/blob/main/LICENSE-3D-MODELS.md) explains its public Sketchfab download API acquisition and per-model CC BY attribution.

Actual downloaded mesh inspection and a browser interior render confirm an enclosed hard roof, dashboard and door trim, instrument cluster, center touchscreen, control surfaces, seats, steering wheel and three mirrors. This is usable cockpit geometry, not an exterior shell or a photograph. The surfaces are merged by material, so steering requires selecting the wheel geometry into a separate pivot; the gauges, GPS and mirrors have distinct materials. The GLB uses meshopt compression and KHR_mesh_quantization, supported by Three.js's bundled MeshoptDecoder.

Native bounds are approximately 6.669 × 5.548 × 15.089 units. Forward is +Z and the driver is on +X. A 0.32 scale and 180° Y rotation place the model at roughly 4.83 m long facing the game's −Z direction; shift the wheel ground to zero. Native preview eye [1.2, 1.75, −0.2] looks through the windshield. The scaled seat and eye should be validated against the actual road, rather than pretending a camera lift alone makes the old sports car an SUV.

The inspection screenshots are `/tmp/jeep-candidates/interior.png` and `/tmp/jeep-candidates/exterior.png`. These show asset structure only, without the game's sky environment map or unified material palette. They are not the final gameplay screenshots.

Other candidates were evaluated:

- [Land Rover Defender 110 by meeww](https://sketchfab.com/models/5773ec04488b46148816b5f7a9f3f44f/embed), also redistributed by the catalog under CC BY: downloaded 8.08 MB, many authored named parts and enclosed windows. It costs more than the Jeep and was not fully visually approved.
- [Jeep Wrangler 1997 Reworked by MojoLeeDa](https://sketchfab.com/3d-models/jeep-wrangler-1997-reworked-00e6dba30cdd47eeb37a5a0a4d79d084): original listing advertises CC BY, but 663k triangles and no anonymously accessible official download were verified. Not imported.
- [Jeep by Zsky on Poly Pizza](https://poly.pizza/m/AcSdGGrgYP): low-poly visual direction, insufficient cockpit fidelity for this request. Not imported.
- [Innerscene SUV](https://www.innerscene.com/tools/library/3d-parts/suv-dc972cab): CC0 but explicitly omits a detailed cabin. Not imported.
- [Grab3D 1990s SUV](https://grab3d.com/models/vehicles/1990s-suv/): CC0, but the catalog describes the asset as stylized, so it does not meet the existing interior fidelity.
- Ddiaz Design's 2007 Wrangler explicitly cites a Forza Motorsport 4 base and a noncommercial license. Rejected rather than confusing a listed free download with an original unrestricted game asset.

The locally stored candidate license manifest preserves the immutable catalog commit URL, original author/source/license, hashes and adaptation notes. No paid asset, login, viewer extraction or proprietary game asset was used.
