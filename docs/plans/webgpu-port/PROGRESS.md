# Planning checkpoint — 6 November 2026

## Completed in this change

- Read `AGENTS.md`, reference-first instructions, fixed-world architecture/bake documentation, existing WebGPU study results, relevant rendering/streaming/photography/vegetation code and performance evidence.
- Fetched origin and verified main at `9c3e639d6a157f8b3a5051f06b19e5a581987283`; feature baseline `75c9e704699eb09df1521a049850396ad37bf71b` contains main plus 27 existing commits. Existing work preserved.
- Verified npm's latest Three release as 0.187.0 and the official r187 meshlet release/source. Read actual material/object eligibility and deformation/LOD/preparation implementation. Recorded limitations affecting this game's leaves, grass, tree pages and depth policy.
- Created 35 implementation tasks with dependencies, source references, deliverables, acceptance and validation. All implementation tasks remain **planned**.
- Assigned all 276 tracked source files to accountable workstreams; hashed them and 153 asset/world files, 545 tooling/test/experiment files and 7 root entry/build files.
- Defined complete city/coastal pilots, county expansion, resource/hardware measurements, native camera/ordinary-control journeys, storage preservation and proof-based cleanup.

## Checks

- `node docs/plans/webgpu-port/audit.mjs --write` — passed: snapshot generated, no unassigned source files, all task dependencies valid and acyclic, reference files exist.
- `node docs/plans/webgpu-port/audit.mjs` — passed: generated inventory matches current sources.
- Relative Markdown links — checked for local file existence.
- `git diff --check` — passed.
- Application source/assets/dependencies — unchanged by this documentation-only checkpoint.

No gameplay screenshots, new visual assets, runtime build or application test suite were produced/run for this planning change. Existing experiment captures remain historical evidence with their recorded software adapter and scope. No hardware performance result is inferred from them.

## Prerequisites and open decisions for implementation

1. WG01–02: recoverable build/save baseline, runtime material coverage and fresh real-hardware measurements.
2. WG06/WG14: establish a meshlet-compatible precision/depth policy and measure eligible foliage/opaque representations; leaf wind/cutout/silhouette preservation is unresolved.
3. WG15: prove bounded meshlet preparation/streaming. A worker/offline cache adapter is proposed, not an upstream guaranteed capability.
4. WG28: pass integrated native-camera city and coastal journeys before county expansion. The old studies do not pass these gates.
5. WG31: real desktop GPU/browser qualification is necessary for performance claims. Unavailable hardware blocks that claim, not independent implementation work.

No user decision blocks starting the baseline/foundation tasks. This turn stops at the comprehensive plan requested. Commit/push preserves the feature branch; no merge, deployment or production renderer switch.
