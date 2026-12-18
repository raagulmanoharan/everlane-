# Elsewhere · Rural roads

Drive the [three-way fork](https://everwild-exploration.vercel.app/?route=forest-fork&view=chase), [Blackwater track](https://everwild-exploration.vercel.app/?route=blackwater&view=chase), [deep forest](https://everwild-exploration.vercel.app/?route=forest-circuit&view=chase), [headland junction](https://everwild-exploration.vercel.app/?route=headland-fork&view=chase) or [Northshore bridge](https://everwild-exploration.vercel.app/?route=northshore-bridge&view=chase).

The [road audit](../../../performance/RURAL-ROADS.md) covers geography, driving checks and how to reproduce the results.

## Live build

![The public game at Forest Circuit](live.webp)

This frame comes from the normal [Forest Circuit start](https://everwild-exploration.vercel.app/?route=forest-fork&view=chase), before the junction. The test read the presented texture directly at the first frame with the game's standard chase camera and no QA mode. This is the 1088 × 612 WebGPU canvas from [the deployed game](https://github.com/raagulmanoharan/everlane-/commit/30443d2f2de0aa7e3a0e6c33d25e2b863282e6d7). The browser's control overlay is separate from the canvas.

## The fork in Forest Circuit

![The left branch bends around a stand of trees. Both outer rails continue through the turn.](approach.webp)

![The same junction seen above the canopy](circuit.webp)

## Blackwater Forest Track

The route narrows visually as the trees close in. The timber railing gives way at real access roads. The first view below starts on the old centreline. The second starts eight metres earlier, in the driving lane.

| Previously | With timber rails, clay and forest cover |
| --- | --- |
| ![Original exposed dirt stretch](old-mud.webp) | ![Blackwater under the canopy](blackwater.webp) |

## The paved forest road

| Previously | Forest Circuit |
| --- | --- |
| ![Open skyline above the original road](old-trees.webp) | ![Overhead branches and varying verge depth](trees.webp) |

## Headland Approach

The through lanes keep their original paths. Separate turning arcs now wrap around planted islands. Both aerial captures use the same camera.

| Previously | With individual turning lanes |
| --- | --- |
| ![A single large paved apron](old-fork.webp) | ![Four islands and curved turning lanes](fork.webp) |

## Northshore bridge

| Previously | With metal rails above the parapets and new joints |
| --- | --- |
| ![Plain parapet](old-deck.webp) | ![Upper metal rail on the deck](deck.webp) |

## The upland crossing

| Previously | With both roads at one elevation |
| --- | --- |
| ![Ground and walls obstruct the road](old-jump.webp) | ![Both alignments meet on a shared level surface](jump.webp) |

## Returning across the county

The camera returned to the same headland junction after visiting Blackwater, Forest Circuit, the bridge and the upland crossing.

| First arrival | After the return trip |
| --- | --- |
| ![First headland view](split.webp) | ![Headland after long relocations](return.webp) |

All the images above are WebGPU gameplay frames. The earlier captures used the [previous public build](https://github.com/raagulmanoharan/everlane-/commit/fd8036522c8b325e3f2d1d2db69f743fe6e9cbc7). The remaining updated captures used local release builds, with fixed QA positions and camera overrides for inspection. The inspection frames are lossless copies of 1088 × 612 browser captures. The [ImageGen study](direction.png) is a design reference, separate from the game frames.
