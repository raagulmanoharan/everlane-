# Road character and continuous engine sound — 12 November 2026

Baseline: `29d7653713a53f3420f33ebbbe125b192b26ae7f`, clean and equal to freshly fetched main. Work is isolated on `feature/road-character-engine-2026-11-12`. Existing immutable county release: `8bf9e74d29bad807c0532bbf1bba763945e6dc354958e453c47e85f8470423d2`.

## Fresh diagnosis

The county already has a connected 3,834 km network, 25,767 road pieces, urban flyovers and engineered junctions. It does not need another disconnected network generator. Sampling the main valley highway at 16 m intervals finds 84.2% with radius above 6 km, including a 7.5 km near-straight. Regional near-straights reach 11.3 km. A road that curves on a county map can still appear straight through several minutes of driving and fog.

The engine plays five 2.3–2.9 second recordings on permanent BufferSource loops, crossfading two according to RPM. Steady RPM repeats the same complete recording. Pitch modulation or a random initial offset would not remove that repeated phrase.

## Research inspected this session

- [WSDOT geometric profiles, chapter 1220](https://wsdot.wa.gov/publications/manuals/fulltext/M22-01/1220.pdf), particularly 1220.03: coordinate horizontal and vertical alignment; avoid hidden sharp curves at crests/sags; preserve flatter alignment at junctions. Retrieved PDF, September 2024 edition.
- [ODOT highway design, part 600](https://www.oregon.gov/odot/Engineering/Documents_RoadwayEng/HDM-0600.pdf): exit and merge terminals use transitions and parallel approach lengths; rural turnoffs and motorway slips have different design requirements. Retrieved PDF.
- [FHWA complex interchanges](https://www.fhwa.dot.gov/publications/research/safety/17048/010.cfm): readable decisions, continuity and advance guidance. Retrieved page.
- Existing repository OpenDRIVE/scenariogeneration authoring, junction engineering, terrain grading, native Jolt driving fixtures and prior county audits. Historical captures are not fresh evidence.

This is a game adaptation, not a civil-engineering compliance claim. Retain the existing open-source offline OpenDRIVE workflow. Adding another runtime highway library would duplicate the graph and collision ownership.

## Execution and acceptance

1. **Recoverable baseline.** Create an isolated candidate from the current complete release. Record hashes and an alignment recipe. Do not rerun the old whole-county generator: that would discard subsequent discovery relocation, measured River of Hills terrain and pilot edits. Use the existing validated immutable-release selection/rollback mechanism.
2. **Driver-scale route hierarchy.** Re-engineer eligible long rural runs within existing corridors. The valley/highways use broad, gradual sweeps; coastal routes favour asymmetric headland curves; wooded county routes use shorter, lower-speed bends; open-country routes retain longer breathing spaces. Choose feasible deviations against actual terrain and constraints, not a repeated sinusoid or independent random ribbons. Keep route IDs and connectivity.
3. **Preserve difficult interfaces.** Freeze junction mouths, bridges, ramps, clipped pavement, city frontages, destination approaches, maps/clues and the measured River of Hills recreation. Protect adjoining roads from overlap. Keep endpoint position, grade and tangent. Existing functioning interchanges remain; no speculative rebuild of them.
4. **Shared geometry and safety.** Bake the new alignment into the same samples consumed by render, terrain grading and collision. Update distances and curve rails coherently. Add no runtime route solver, extra textures or whole-county resident geometry. Reject water crossings, unacceptable cuts/fills, tight curves and disconnected joins.
5. **Engine playback.** Retain the licensed local recordings and RPM/load response, but reconstruct a continuous texture on the audio thread from overlapping, phase-aligned excerpts with varying source positions. Bound voices/memory; avoid timer-scheduled grains on the rendering thread. Keep the existing continuous combustion synthesis when sample worklet setup fails. Leave quiet tyre impacts, radio and weather levels alone.
6. **Validation.** Compare before/after route curvature and county maps. Test protected assets/addresses and graph identity, geometry, clearance, candidate seal, builds and audio behavior. Drive representative changed curves in both directions using ordinary steering/throttle in Jolt; inspect actual native cockpit and third-person gameplay. Clearly distinguish physical-only fixtures, placed screenshots and continuously rendered journeys. Record failures and limits, not just passing counts.

## Visual direction

Reuse the existing road geometry/material families and the approved road-engineering/scenic-road ImageGen references in `docs/art-direction/references/`. This alignment correction creates no new prop or texture family. Keep wet dark asphalt, gloomy mist, natural terrain and abandoned-world vegetation. No extra clutter to disguise an unsafe road.

## Release gate

Select only a sealed, validated candidate after targeted inspection. Keep the former immutable release for rollback. Do not claim all 3,834 km were manually driven or hardware FPS parity. Deployment is separate from these implementation and review gates.
