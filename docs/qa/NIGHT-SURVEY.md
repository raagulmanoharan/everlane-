# Night Survey implementation and checks

Ten finite authored scenes follow the generated visual reference and planner inventory in [AUTHORED-DISCOVERIES.md](../art-direction/AUTHORED-DISCOVERIES.md). The architecture, silhouettes and advertising are fixed. A world seed chooses a stable terrain-aware address for each; all addresses are independent of discovery order. No scene repeats in the infinite procedural road modules.

The route windows span roughly 0.7–21.8 km from the starting marker, with at least 420 m between entrances. The planner avoids bridge landings and existing lakes, reserves branch-road space, rejects footprints crossing the main road and scores earthwork/context. Developed ground shares its height with terrain, vegetation and Rapier. Shore scenes get a real basin; the wharf has collision-bearing decking over it. Open-field sites reserve a grassy clearing, and the cliff terrace has a graded drop behind a barrier. Flared asphalt access ribbons extend through the gate into each court, with paired amber marker caps on the approach. Terrain/grass queries reuse a bounded cache of 256 spatial windows.

The ten scenes share two canvas print textures: a 1024² billboard atlas and 512² county schematic. Each advertisement has a different authored motif. A seeded subset of existing public noticeboards also carries the schematic. Blue signed approaches identify route marker, site code and access distance. Actual paper-story details should not be inferred from the plan: cups/dates/inspection numbers listed there are broader proposals; rendered callbacks are the county maps, survey codes, advertising motifs, paired lights, RETURN signs and existing cafe/overlook objects.

Night Survey appears in the Escape pause screen. Finds persist in localStorage (at most eight worlds). Copy directions preserves seed and destination in an explicit link. Opening the link starts on the main road 65 m before that entrance, so players still drive the approach. Normal unseeded launches retain random worlds.

Headlights retain two unshadowed spotlights, with distance 155 m (previously 88), cone .43 radians and peak intensity 1750 (previously 900). A soft combined beam is sampled four times against the existing depth buffer inside the existing focus pass. No new render targets, shadow maps or CPU ray casts. The night sky now stays in the fog palette so fog-bright mountains do not produce the inverted dark-ceiling illusion.

Validation:
- `authored-sites.mjs`: 30 addresses / three seeds, deterministic in reverse discovery order, no bridge/flyover conflict, all approaches below 4.8% grade, preserved highway shelf, real shore water, correctly encoded share links.
- `authored-discovery-renderer.mjs`: finite geometry, <25 batches and <45k triangles per site, consistent preflight/render collision shapes, open gates, underpass clearance and driveable wharf step.
- `discovery-driving.mjs`: Rapier drives the observatory approach, crosses the wharf and drives through the toll canopy without recovery or obstruction.
- `discovery-journal.cjs`: all ten recorded, survive reload, clipboard directions carry the same world and destination.
- `road-safety.mjs`, `lake-bridge-driving.mjs`: asphalt remains supported, rail transitions and bridge normals remain valid; existing recovery/anti-roll and bridge crossing pass.
- `scenery-streaming.mjs`: 12.98 km trace, at most 97 resident chunks (121 cap), initial tree creation outside 251 m, stable identity checks across revisits.
- `cinematic-clock.mjs`, `postprocessing.mjs`, `night-scene.mjs`, `cinematic-shaders.cjs`: accelerated gradual sunset, bounded film settings and live WebGL2 compilation without GL errors.
- Gameplay captures in `/review/night-survey.html`, plus `/review/cinematic-drive.html`.

Hardware limit: software WebGL2 capture validates integration, not desktop GPU frame rate. Scene geometry is deliberately bounded and reuses resources; the game already contains much larger botanical and terrain workloads. Radio tab-survival was checked using a local audio fixture and visibility events, not a claim about every third-party broadcaster’s availability.
