# Elsewhere driving optimisation plan

Current baseline [f9e19440](https://github.com/raagulmanoharan/everlane-/commit/f9e19440122999539be79e31696e0e82349a3fb2) includes the 1978 film and the direct transition to the car. The [first optimisation pass](https://github.com/raagulmanoharan/everlane-/commit/02df6e1c3d61b9840c8932e2415b9dc7d544d833) was measured on the preceding Night Patrol release. The only overlapping source change was the game entry point. The new film, dialogue timing and handoff code follow the latest release.

## Stages and release checks

1. **Local map**. Index road bounds during loading. Compare ordered results with a full scan at starts, junctions and sample positions. Keep route and marker rendering intact.
2. **Scenery**. Follow road curvature and speed when choosing which outer tile to prepare next. Keep the same near safety priority, branching exits, resident area, collision data, and one-tile publication limit. Exercise reversals.
3. **Transport**. Emit unique, immutable, lossless road and terrain files at build time. Check all floats byte for byte and test an original-file fallback. Never overwrite a release.
4. **Buildings**. Keep footprints and terrain influence resident. Decode local detail in bounded regional pages and verify parcel order, identity and collider parity. Avoid a new network dependency at a road boundary.
5. **Texture delivery**. Select only catalogue entries with smaller transfers and smaller GPU footprints. Check hashes, sampler identity, decode errors and original-loader fallback. Keep visual A/B testing available.
6. **Ride**. Test vertical chatter, banked turns, transitions and intentional camera motion. Keep the current physical road and Jolt response. Limit filtering to proven camera artefacts.
7. **Rendering**. Reduce redundant secondary-view work under sustained pressure. Preserve normal-quality behaviour, photo output and first-frame readiness. Exercise recovery and quality hysteresis.

## Promotion

Use preview builds first. Compare a cold start and a warm visit, the film opening and skip, a city turn, a forest drive, a wet bend and a reset in both camera modes. Collect frame-interval tails, GPU skips, collision backlog, map refreshes, and time to first control on the same machine. Reject changes that cause missing ground, steering changes, new pops, incorrectly shaded textures or stale mirrors. CPU and asset checks alone cannot certify hardware smoothness.

## Implementation and evidence

The preview uses the current heading-up map. Road bounds are indexed before gameplay. The map queries a 340 m window and preserves the exact rendering order. Across 110 positions the ordered matches were identical. At the 11 starts, the median number of bounding boxes considered fell from 25,820 to 279. A separate software canvas comparison matched all 66 map frames byte for byte.

Outer scenery jobs now consider a point along the road, in the actual travel direction, 155–270 m ahead depending on speed. A valid navigation route can point beyond a turn. Junction candidates and the 192 m nearest-edge priority remain in place. The 81-tile target and 121-tile cap are unchanged.

The build creates a hashed, lossless derivative. Stored geography requested by the game dropped from 56,448,089 to 46,305,209 bytes. The manifest went from 10.22 MB to 5.98 MB. One additional 4.45 MB file carries the building pages alongside the road downloads. These are stored asset sizes, not measured browser transfer times. Both the original and compact files are deployed for fallback, so distribution storage grows.

Building pages are grouped by kilometre square and limited to 24 lots per page. The client downloads the packed pages up front, then decodes local detail on demand. This ensures that a fast turn or teleport cannot outrun its colliders. A single 220 m Crosstown query left 31,477 of 31,749 records without expanded detail. All lots matched the original values after expansion. This query is an isolated test, not a count for the entire first rendered frame.

Four smaller KTX2 derivatives are selected on supported devices. Their original files total 4.15 MB versus 1.74 MB for the derivatives, excluding the decoder. The checked-in catalogue and Basis binaries passed their integrity tests. A software WebGPU smoke test transcoded and uploaded all four without validation errors or fallbacks. Check foliage edges and wood colour on hardware.

The chase camera integrates short-frame pitch across adjacent samples. In the alternating-pitch exercise at 120 Hz, the vertical component range of the view direction fell from 0.0009684 to 0.0005813 while the sustained slope and manual framing assertions held. This is a synthetic input, not a measurement of general camera smoothness. Road height and vehicle dynamics are unchanged.

Three GPU queue-pressure signals with less than 400 ms of clean driving between them temporarily cap routine mirror updates at 20 Hz. Two seconds without pressure restore the normal quality-tier cadence. Fresh views still render immediately.

### Reproduce locally

Run the following from the repository root with the pinned dependencies installed.

```sh
npm run build
node tests/drive-pack.mjs
node tests/drive-optimisation.mjs
node tests/streaming-pool.mjs
node tests/county-streaming.mjs
node tests/drive-starts.mjs
node tests/driving-cameras.mjs
node tests/map-navigation.mjs
node tests/compressed-textures.mjs
node tests/mirror-clearing.mjs
node tests/patrol-opening.mjs
node tests/patrol-archive.mjs
node tests/patrol-audio.mjs
```

Use the production build for the compact county. The development server reads the ordinary atlas. For comparisons, set `?delivery=original` for the original geography or `?textures=original` for source textures. Compare against the base revision for the other changes. The grass reuse test now covers the existing 32-entry county pool and the 8-entry general pool, including disposal of five overflow buffers in each. The original test expected the general limit for both.


## Opening integration

The film contains 816 frames of 720p H.264 over 34 seconds. The handoff continues in the game camera for three more seconds. The local media decode completed without errors. State-machine checks cover all 888 cue positions, first play, bypass, tab visibility, stalls, skip and camera continuity. These checks exercise timing and state. A desktop GPU run is still needed to assess frame pacing at the cut.

For a matched route, use the same query on each deployment. Use `?route=meridian&view=chase` for the bend and `?route=crosstown&weather=rain&time=night` for wet streets. The bare URL runs the film.
