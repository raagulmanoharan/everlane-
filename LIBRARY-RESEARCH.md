# Browser driving: library and asset research

Checked 28 October 2026. Candidates require compatibility, performance and license checks before integration.

- [Rapier vehicle controller](https://rapier.rs/docs/user_guides/javascript/vehicle_controller/): JavaScript/WASM raycast wheels and suspension, Apache 2.0. Replace the custom kinematic driving controller after validating terrain collider streaming and touch steering.
- [ProceduralTerrains](https://github.com/ZyFou/ProceduralTerrains): Three.js terrain runtime with infinite mode, material providers, water and worker support. Evaluate its package API, license for the precise runtime, road carving and mobile GPU performance. Avoid assuming the adjacent plugins' licenses cover all code or assets.
- [SeedThree](https://github.com/SkyeShark/SeedThree): procedural trees, grass, instancing and LOD for Three.js WebGPU. Evaluate actual license, renderer compatibility, fallback and mobile budgets before selecting; it is not necessarily compatible with the current WebGL renderer.
- [three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh): MIT spatial query acceleration for mesh raycasts, useful for terrain interactions, not a vehicle physics engine.
- [Poly Haven](https://polyhaven.com/license): CC0 photogrammetric PBR materials and models for road, terrain and vegetation. Select small textures and LOD-friendly assets, benchmark downloads and GPU memory.
- [Spectral GT RS](https://github.com/JaronKBragg7337/spectral-gt-rs): CC0 game-ready GLB and editable Blender scene. Test asset appearance and orientation; it is a stylized sports car and not necessarily the vehicle from the reference. Local test screenshot shows the detailed model is still facing the camera, so it is not production ready.
- [PGDrive](https://github.com/decisionforce/pgdrive): Python/Panda3D simulator, deprecated in favor of MetaDrive; useful for simulation research, not a drop-in Three.js browser library.

Integrate against one representative road scene before replacing the full streamer: asset load and failure handling, road/terrain collider agreement, vehicle steering and suspension, foliage LOD and GPU memory, then iOS Safari and Android Chrome testing. A realistic asset pipeline is required in addition to libraries.
