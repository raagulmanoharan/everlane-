# Lantern Coast: the first 90 seconds

The county already has authored discoveries, renderer quality tiers and repeatable QA cameras. The opening problem isn't a missing renderer feature: random road and heading selection can show a long stretch with little reason to continue. This pass borrows an existing destination rather than adding a new biome or effect.

- The first ordinary start goes along West Coast Road towards Lantern Wharf. A clue arrives before a turn; the turn is optional; the detour winds to a quay and has an exit. Repeat sessions still rotate the existing starts. Use `?drive=lantern-coast` to replay. Existing destination, route and mood links keep precedence.
- Terrain chunks, full authored sites, distant terrain swaps and scanned prop groups share one publication slot per ordinary world update. A completed chunk or distant mesh keeps its result until the next slot, rather than rebuilding. The old distant mesh and its mask stay live until the replacement is admitted. Startup preload still drains the queues. This caps one source of upload bursts, not all GPU uploads or the cost of any single asset.
- This pass does not rebake county files, change physics or lower scenery density. A road shader experiment is not part of the release candidate: its visible gain was small and the software snow timing was inconclusive.

## What to borrow from other games

- [Velocity Loop](https://developers.openai.com/showcase/velocity-loop) starts with on-track concept frames, then iterates on handling and camera and reuses surface materials. Review a continuous sequence, not separate postcard screenshots: approach, decision, reveal, arrival.
- [Paris Atlas](https://developers.openai.com/showcase/paris-atlas) streams the city in tiles but spends handcrafted detail on recognizable landmarks. Elsewhere has landmarks; the remaining design work is to make them legible and timed from the driver's eye. Do not add equal detail to every tile.
- [Slow Roads](https://web.dev/case-studies/slow-roads) concentrates terrain detail near the road and precomputes ahead of the car. Elsewhere already prioritizes approaching branches. Keep that, then use the new publication telemetry to look for frame spikes when assets first become visible.

## Release gate

Inspect the coastal approach, clue and turn separately under the same camera, weather and quality. On a hardware browser, repeat the route with comparable cold/warm caches. Compare p95/p99 frame intervals around scenery arrivals, first visible buffer/texture uploads, and any delay showing scenery or road. A simulator or software WebGPU run proves neither a hardware frame rate nor a latency improvement. If single admissions still cause hitches, break down the expensive asset with a trace rather than reducing the scenery budget everywhere.
