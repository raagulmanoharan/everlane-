# Elsewhere road audit

[Gameplay comparisons and direct drives](../art-direction/navigation/roadwork/README.md)

## Where each road belongs

| Setting | Treatment | Driving constraint |
| --- | --- | --- |
| Forest Circuit | Canopy closes in across bends, with short breaks in the near rows. | The centreline, lane width and turns match the navigation graph. |
| Blackwater Forest Track and existing dirt back roads | Broken wet tyre paths through clay, stony edges, timber posts and beams. | Keep gravel distinct. Leave the mouths of joining tracks and the Hollow Grove entrance open. |
| Rural forks | Follow the turn's surveyed width. Cut the turning ribbon against the through lane, leave the intervening ground exposed and plant back from each nose. | Preserve the wheel paths both ways. Clip paint at overlaps and leave gaps in the rail only where a vehicle can turn. |
| Northshore Road and other bridges | Concrete parapets carry a metal upper rail. Transverse joints follow the road crown. | Leave the space beneath the deck clear. Preserve existing grades and underpasses. |
| Open moors, settlements and the coast | Keep long views. Preserve urban corners, developed streets, signed mixed-surface approaches and grade-separated interchanges. | Do not put a wall or a new forest across a sightline or destination entrance. |

The road-only network keeps its existing routes. No destination moved. Existing surface tags identify the 40.28 km of dirt and 15.22 km of gravel. A missing piece of asphalt on a paved alignment counts as a defect.

## Results

The [sample counts and individual vehicle runs](rural-roads.json) include paths in both directions, tracking errors, recoveries and final wheel contacts.

The survey reads the selected atlas with the game's own geometry and terrain queries. The county road buffers contain 25,772 roads in 933,605 segments, covering 3,803.04 km. The separately generated main highway adds 71.52 km. There are 2,899 registered junctions and 170 contiguous runs of bridge deck in the road buffers.

| Check | Finding |
| --- | --- |
| Every road segment | All station intervals are positive. All centres are in bounds. All grades meet the existing pass-specific limits. No ground above the sampled driving centre. |
| 266 rebuilt junctions | 281,115 samples at three stations and three lateral offsets along the selected turns and their arms. Every sample lands on an emitted face or the joining highway. |
| Distant mesh | 29,968 of 229,925 rural ground-road centre samples sat below the coarse mesh on the old build, with up to 4.21 m of interference. Zero on the new build using the same sample positions and diagonal. |
| Remote track edges | 11,921 protected panels and 20 openings for actual site access. No unaccounted openings on the checked edges. |
| Forest coverage | 94.76 km of eligible ground alignment on Forest Circuit and Blackwater Forest Track. Forested dirt counts in both figures. |
| Vehicle checks | 32 automated drives, 18.88 km, zero recoveries. The greatest lateral error from the guided centreline was 0.26 m. The road engineering suite separately drove 12 flyover and mixed-surface approaches in 3.93 km. |
| Repeated relocation | A WebGPU game session visited the headland fork, Blackwater, Forest Circuit, Northshore, a repaired crossing and the original fork again. Both fork captures had 81 resident chunks, 1,846 resident trees and a completed distant reserve. |

The coarse test evaluates each segment midpoint on the actual pair of triangles in a 16 m terrain grid. It excludes bridges, junctions and urban roads. It measures possible intersections with that mesh, not the number of visible incidents. The full road scan checks centres, with denser width checks at the changed forks. Browser captures are selected views on software WebGPU. These are not GPU frame-rate measurements or an uninterrupted human drive of every road.

## How the repairs work

Three pairs of intersecting roads had inconsistent heights. The crossing bake joins the two approaches at the same level and uses Hermite interpolation over the run-ins to preserve the arrival grade. The secondary road yields the shared surface to the primary. No coordinates or discovery addresses change. The six approach intervals live in the release manifest under `levelCrossings`.

The coarse terrain mesh can cover the road even when every fine-grid terrain vertex is correct. Its height ceiling follows the nearby road bed, with a second check for parallel roads and a feathered cutoff. A large relocation discards obsolete pending terrain work. The last complete distant geometry stays visible until a replacement is ready.

Trees are indexed once by road tile. Only the two rows nearest the road request detailed models. The other three rows use the existing multi-view forest renderer. Placement is deterministic in world coordinates and checks the road envelope, buildings, signs, slope and water. The additions do not enlarge the stream radius.

## Reproduce

From the repository root with dependencies installed, run `npm run audit:road-continuity`. It writes the scan and vehicle results to `artifacts/regression/road-continuity.json` and `artifacts/regression/road-continuity-drives.json`. Run `node tests/road-engineering.mjs` for the separate city, bridge and mixed-surface checks.

To recreate the crossing data in a fresh workspace without changing the selected release, run these commands.

```sh
node tools/world/candidate-atlas.mjs init --workspace artifacts/crossings --from af9d8fed8f894e1d8b406c3ef78db237bb2b446fda58b9546c5379fd0859dc59
node tools/world/bake-level-crossings.mjs --workspace artifacts/crossings
node tools/world/candidate-atlas.mjs validate --workspace artifacts/crossings
COUNTY_ATLAS_ROOT=artifacts/crossings/atlas npm run audit:road-continuity
```

The bake checks the original road hash. Validation checks the edited buffers, destination registry, district lots, road geometry and driving. Selection is a separate step so old clients can retain their immutable release.
