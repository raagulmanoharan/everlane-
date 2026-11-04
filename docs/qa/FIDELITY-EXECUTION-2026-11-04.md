# Fidelity implementation and independent review

Baseline: `9c3e639d6a157f8b3a5051f06b19e5a581987283`.
Requirements: `artifacts/reality-audit-2026-11-04/action-plan.json`, `final-review.json` and ten original PNGs.
Keep that baseline directory immutable. Candidate evidence goes in `artifacts/fidelity-execution-2026-11-04/`.

Ten implementation agents plus an independent reviewer are scheduled in two waves to respect the six-worker concurrency limit. Every implementer must write a completion note with changed files, actual checks, acceptance evidence, risks and remaining work. Do not label an unobserved visual criterion passed. No agent commits, deploys, edits another owner's files, or rebakes shared generated county files without coordinating with root. Root owns integration, final baking/build, capture harness and before/after report.

## Ownership

1. Visibility: atmosphere shader, new bounded county silhouettes/proxies. World integration requested from root.
2. County context/climate: new shared county surface/context query, environment/climate. Ground-exclusion and world hooks requested from root/terrain owner.
3. Terrain/road sections: county atlas, road profile, terrain config and offline atlas terrain baker. Own terrain parts of backdrop. No shared asset rebake until coordinated.
4. Junction readability: authored approach rendering/markings, county wayfinding and new junction furniture. Coordinate road-section API with agent 3.
5. Settlements: fog-town buildings, county streets, building kit, district lot baker. No generated manifest writes.
6. Ground vegetation: grass/undergrowth mesh forms, distribution and material integration; coordinate shared vegetation shader with agent 7.
7. Trees: vegetation, forest impostors, tree form/LOD/snow consistency. Do not edit grass/undergrowth owner's files.
8. Sky/water: cloud field/sky, water shader; coordinate backdrop integration after terrain work.
9. Materials/light: surface material shaders, wet reflections, headlights/night lighting, contact shadows and postprocessing calibration. Integrate county context from agent 2.
10. Landmarks: Keeper Pier and Sad Hill approach/site materials/geometry/ground integration; coordinate lighting with agent 9.

Root exclusively owns `src/main.js` and `src/world.js` integration. An owner can request additional files before editing. Prefer separate modules over concurrent edits. All owners read `AGENTS.md`; generated reference studies precede new visual asset production. Preserve deserted wet gloomy mood, no inhabitants/animals, deterministic bounded streaming, road connectivity and physics clearance.

## Gates

- All ten original camera poses are replayed at 1200×750 with documented state matching. Any intended climate difference is disclosed, not disguised as a matched-weather comparison.
- Inspect every actual candidate image against the corresponding baseline and acceptance text; reviewer can reject and require iteration.
- Re-run relevant geometry/collision tests and the ten connected local driving routes after road/terrain changes.
- Test normal physics/render cadence for streaming; baseline shot 07 was an unsettled synthetic stress frame and cannot support normal-play performance claims.
- Validate build/shaders and report functional, visual and performance gates separately. SwiftShader cannot prove desktop GPU FPS or a 60 fps hardware target.
- Report uses real unretouched game captures, accessible before/after sliders, per-view findings, implementation details and explicit remaining gaps.
