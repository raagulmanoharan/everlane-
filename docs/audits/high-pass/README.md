# Everwild driving audit

[Game revision 14d2bfe](https://github.com/raagulmanoharan/everlane-/tree/14d2bfefc9b7868c2993e385082348564fb5d2a9) · [Measurements and test methods](evidence.md) · [County data](measurements.json) · [Frame and handling samples](samples.json)

**Start with a kilometre of Mere Crosstown Avenue.** The sky already gives the town a strong sense of time and weather. Below the skyline, successive blocks have almost the same ground elevation, turning geometry and frontage. A player needs to recognise a corner on approach, anticipate what is over the crest and find that same corner on the map.

![Mere Crosstown Avenue from the chase camera. The wide crossing ahead has few cues for where to turn.](crosstown.png)

*The ten images in this audit come from the game or its county map. The elevated image below uses a diagnostic camera. Select any image for the original PNG.*

## 1 · Rebuild the crossing first

![The same road seen from above. Four triangular wedges meet in the centre of the crossroads.](junction.png)

**What gives it away.** Follow the yellow line up from the car at the lower edge. The pavement changes into four pointed wedges, sidewalks lose their edges and the corner opens onto grass. From behind the car the crossing reads as an expanse of wet asphalt. There is no clear stop line or street name in this view.

At `mere-city:block:11:8`, all four road approaches end 45 m from the junction centre. The four turning paths are 67–74 m long. The 45 m measurement describes the setback to the start of each turn path. The [road generator](https://github.com/raagulmanoharan/everlane-/blob/14d2bfefc9b7868c2993e385082348564fb5d2a9/tools/world/refine-roads.mjs#L183-L218) requests it for urban arms. [Apron triangles](https://github.com/raagulmanoharan/everlane-/blob/14d2bfefc9b7868c2993e385082348564fb5d2a9/src/junction-apron.js#L1-L15) reach the centre, [sidewalk generation](https://github.com/raagulmanoharan/everlane-/blob/14d2bfefc9b7868c2993e385082348564fb5d2a9/src/county-street-plan.js#L87-L103) skips fork pieces and [lane paint](https://github.com/raagulmanoharan/everlane-/blob/14d2bfefc9b7868c2993e385082348564fb5d2a9/src/authored-approaches.js#L192-L215) has separate junction rules. The image shows a visible change in shading. A debug view of material coordinates, normals and wetness would isolate which part makes the wedges visible.

**First change.** Keep the navigation curves. Build one continuous asphalt patch with a perimeter kerb and continuous gutter. Use smaller returns on side streets and let the avenue keep a wider sweep. Carry the through lanes to a deliberate stopping point. Give the side street a weathered stop bar, a readable blade sign and a drain at its low corner. Bake this into the existing tile batches. Check the same crossing from all four arms in dry weather, rain and headlights, then drive every turn with the collision mesh enabled.

## 2 · Give the driver changes in elevation and pace

![The town road in evening light. A long continuous reflection points toward the vanishing point between repetitive facades.](town.png)

**All 424 Mere City core block junctions are at 35.72 m** to the nearest centimetre. In Dunwich, 259 of 262 share the same elevation. Across the county, **94.95%** of the 1,119 km of urban street and avenue centreline has less than 0.1% grade. Only **10.44%** of the sampled regional road distance is that flat. Mere City building lots already range from 9.2 to 58.5 m tall.

The [district bake](https://github.com/raagulmanoharan/everlane-/blob/14d2bfefc9b7868c2993e385082348564fb5d2a9/tools/world/bake-atlas.mjs#L78-L104) blends ground toward one height. The [street generator](https://github.com/raagulmanoharan/everlane-/blob/14d2bfefc9b7868c2993e385082348564fb5d2a9/tools/world/expand-county.mjs#L96-L159) repeats a grid, designating every fifth line an avenue. Across the urban sample, 99.12% of length uses just two widths, 7.2 and 10.2 m.

**First change.** Keep a flat commercial stretch, climb 8–12 m over the next few blocks, then bend downhill toward a recognisable landmark. Use a retaining wall and stepped thresholds to show the change from the car. Make one side street terminate in a service yard and offset the next junction. Solve the grades offline with level crossing areas, preserving flyover clearance, property access, drainage, tyre contact and route connectivity.

The town frame also shows how alike the dark window bays, entrances and ground floors look. Reuse the [existing building families](https://github.com/raagulmanoharan/everlane-/blob/14d2bfefc9b7868c2993e385082348564fb5d2a9/src/county-building-massing.js#L37-L74). Give the first three corners distinct uses with a shuttered shop, an old loading entrance and a fenced utility yard. Bake dirt under runoff, chipped kerbs at tyre paths and stains below sills. Keep the streets deserted.

## 3 · Make a route legible at driving speed

| Whole county | Mere City at maximum zoom |
| --- | --- |
| ![County with a large white grid in each city](county.png) | ![Mere City showing the same diamond-shaped turns on almost every block](city-map.png) |

**The map exposes the construction geometry.** Mere City has 11,270 road pieces, including 4,542 junction pieces. [The map](https://github.com/raagulmanoharan/everlane-/blob/14d2bfefc9b7868c2993e385082348564fb5d2a9/src/county-map.js#L135-L186) strokes the connectors along with the streets. At county scale the city becomes a mesh. At maximum zoom there are still no street names in this view. Even if names were turned on, 19 names in the core occur on both street axes.

| A planned drive in the pause menu | High Pass at maximum zoom |
| --- | --- |
| ![The map gives a distance of 67.9 km to Mere County Road](route.png) | ![High Pass appears as one thin road between blurred blocks of hillshade](pass-map.png) |

**The route works, but the destination can be wrong.** All 130 start-to-district searches found a path. Clicking the sea at canvas pixel (90, 500) [returned this route](offshore.png). The planner moved the destination **5.98 km** to a road and proposed a **57.3 km** drive. [Nearest-road selection](https://github.com/raagulmanoharan/everlane-/blob/14d2bfefc9b7868c2993e385082348564fb5d2a9/src/county-route-planner.js#L59-L81) has no distance limit. The route status can also end in “Mere County Road”, a name shared by 1,087 pieces. The [route stays inside the pause map](https://github.com/raagulmanoharan/everlane-/blob/14d2bfefc9b7868c2993e385082348564fb5d2a9/src/county-map.js#L23-L46). The [main game](https://github.com/raagulmanoharan/everlane-/blob/14d2bfefc9b7868c2993e385082348564fb5d2a9/src/main.js#L264) receives no next turn.

**First changes, in order**

1. Reject open-water clicks away from a bridge. Add a zoom-aware snap radius with a world-distance cap. Show the proposed road and offset before accepting an ambiguous pin. Keep the last valid route when a pin fails.
2. At county scale show settlement footprints and main corridors. At district scale show collectors, bridge crossings and named destinations. At street scale collapse the turn pieces into ordinary junctions, distinguish street names by axis, label the next two roads and show heading. Preserve the exact route geometry for navigation.
3. Give High Pass a label, contour lines and a summit or grade cue. The [384 × 400 hillshade](https://github.com/raagulmanoharan/everlane-/blob/14d2bfefc9b7868c2993e385082348564fb5d2a9/src/county-map-relief.js#L6-L23) covers 200 m per cell. At 24× one cell covers 53 canvas pixels. Bake finer tiles for high zoom.
4. Offer one quiet next-turn cue while driving. A driver should be able to follow three unfamiliar junctions without reopening the map. Keep the screen clear during free driving.

## 4 · Improve High Pass at three distances

![High Pass on the return drive under cloud. The near verge is dense, distant ridge outlines are angular and the opposite bank has isolated rows of trees.](return.png)

- **At the rail**, the verge is dense, yet the blades form a continuous dark strip. Break it with gravel, drainage cuts and fallen branches. The [steel rail](https://github.com/raagulmanoharan/everlane-/blob/14d2bfefc9b7868c2993e385082348564fb5d2a9/src/authored-approaches.js#L156-L189) already has a folded profile. Keep its safety envelope. Vary local oxidation at joints and plinths and give exposed ends convincing terminals.
- **Across the road**, the right-hand trunks form a conspicuous row. Use a shared slope, exposed-rock and soil-depth mask for trees, shrubs and distant forest cards. [Close pass trees get a root-normal check](https://github.com/raagulmanoharan/everlane-/blob/14d2bfefc9b7868c2993e385082348564fb5d2a9/src/tree-groves.js#L60-L91) that distant placements skip. Bake eligibility once per patch so swapping detail levels cannot put a tree back on a ledge. For the closest crowns, spend the current triangle budget on uneven branch sprays, open gaps and shaded leaf interiors. Check their silhouettes against the sky during a slow pan.
- **On the skyline**, the left ridge has angular peaks and a faint repeating pattern. [Ridge refinement](https://github.com/raagulmanoharan/everlane-/blob/14d2bfefc9b7868c2993e385082348564fb5d2a9/src/ridge-detail.js#L3-L21) only subdivides selected steep edges. [The backdrop](https://github.com/raagulmanoharan/everlane-/blob/14d2bfefc9b7868c2993e385082348564fb5d2a9/src/world-backdrop.js#L13-L24) uses 32, 128 and 256 m grids. Add silhouette detail at exposed saddles and selected cliff edges, leaving hidden slopes coarse. Compare fog on and off before attributing the pattern to the rock material. Test a narrow blend at the [rock projection axis change](https://github.com/raagulmanoharan/everlane-/blob/14d2bfefc9b7868c2993e385082348564fb5d2a9/src/render/ground-surface.js#L69-L86).

![Same return camera in forced heavy rain. Bright streaks, wet asphalt and the valley are visible.](rain.png)

**Rain and atmosphere.** The valley layers and sky are worth keeping. In this pair the clearest change is the bright foreground streaks. Both roads were already wet. The [puddle mask](https://github.com/raagulmanoharan/everlane-/blob/14d2bfefc9b7868c2993e385082348564fb5d2a9/src/render/surface-nodes.js#L173-L182) uses world-space noise. Feed it drainage from the [physical road crown](https://github.com/raagulmanoharan/everlane-/blob/14d2bfefc9b7868c2993e385082348564fb5d2a9/src/county-road-profile.js#L33-L45), grade and gutter depressions. Use the same low spots for ripples, tyre spray and water noise. Retain the [single instanced rain draw](https://github.com/raagulmanoharan/everlane-/blob/14d2bfefc9b7868c2993e385082348564fb5d2a9/src/rain-particles.js#L5-L24). Test the effect in motion at 60 km/h under a lamp, through a puddle and on a sheltered uphill section.

## 5 · Protect frame time and handling as detail increases

**Budget for the worst moments.** The town capture submitted 873 draws and 5.03 million triangles across passes. Existing 600 m tests recorded individual world updates of 107–157 ms in town. Count work by render pass, split the longest chunk and backdrop tasks, and cap uploads before increasing plant density. The county map also took 1.08 seconds for its first draw in an isolated browser test. Cache the county overview and repaint a separate route layer. [Timing, limitations and test cases](evidence.md)

**Keep the physics.** Native Jolt tests produced about 19° peak slip on handbrake turns and about 3.75° on ordinary turns, followed by successful recovery. For drift feel, the [camera](https://github.com/raagulmanoharan/everlane-/blob/14d2bfefc9b7868c2993e385082348564fb5d2a9/src/cameras.js#L53-L94) estimates lead from steering and speed. Blend toward the actual velocity vector during sustained slip so countersteering keeps the exit in view. Compare the same corner in cockpit and chase views. Check whether the existing [wheel-load audio](https://github.com/raagulmanoharan/everlane-/blob/14d2bfefc9b7868c2993e385082348564fb5d2a9/src/recorded-car-audio.js#L28-L55) and spray peak at the same contact. Inspect tyre grounding and rear-glass reflections on the sedan before spending more triangles on the body.

## Recommended order of work

| Priority | Deliverable | Acceptance check |
| --- | --- | --- |
| First | Crosstown junction, safer map pins and a hardware frame trace | Four readable approaches, continuous kerbs, no star pattern, no silent offshore snap. Establish a repeatable frame-time baseline. |
| Next | One kilometre with a crest, a staggered junction, distinct corners and usable guidance | Drive it both ways in rain and after dark. Follow three turns without pausing. Repeat all 130 routing checks and verify physical clearances. |
| Then | High Pass silhouettes, vegetation transitions, drainage and drift feedback | Revisit both directions at speed. No trees on bare ledges, no visible density jump, no new streaming backlog. |
| Expand | Apply the proven junction and terrain rules to other districts | Keep local character. Compare the same drives and camera angles before releasing each district. |

The project already uses Three.js WebGPU and Jolt. The strongest improvements here come from street design, shared terrain data and predictable streaming. Use the small corridor to prove those changes before rebaking the county.
