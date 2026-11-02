# Dense forests and continuous mountain haze

Reference: `artifacts/dense-forest-reference.png`, generated before the atlas and
rendering changes. It guides overlapping crowns, varied ages, forested foothills
and continuous atmospheric depth. Gameplay review images use the `forest-`
prefix; they are separate from the concept image.

The previous tree placement stopped 172 m from the road, rejected ground more
than 95 m above the road, and suppressed mountain woodland. Placement now forms
denser stands across lower slopes, with varied native EZ Tree species, heights,
ages and seeds. Steep cliff faces, road clearances, water, development footprints
and intentional grassland remain excluded. Tree generation has a finite 2.2 km
lateral corridor; other detailed props retain their existing 640 m limit.

## Representation and budgets

- Full individual EZ Tree geometry nearby, including its original leaves,
  textures and wind. The [full-canopy revision](FULL-CANOPY.md) moves the native
  geometry transition from 70–100 m to 110–150 m and preserves crown coverage.
- Native geometry dissolves into four-view impostors at 170–210 m. The atlas is
  rendered from eight EZ Tree shapes, with four azimuths each. These are distant
  approximations of unique crowns, sharing each tree's exact root, height and
  species. Complementary dithering uses actual geometry readiness, preventing
  holes while worker results are pending.
- A second canopy layer extends over the foothills from about 600 to 1750 m.
  It fades before the nearby individually seeded reserve, with dark procedural
  canopy shading beyond it and an altitude treeline on the mountain terrain.
- One instanced forest draw per scene render, two preallocated staging buffers,
  65,536 instance capacity, bounded spatial window. Neither tree atlas creation
  nor whole forests of full 3D geometry run every time the camera turns.
- Buffer updates and placement are staged. Two existing workers build native
  geometry. Off-corridor travel creates no forest instances; revisits reproduce
  the same placement. Open pasture/wild-meadow regions remain open.

## Haze correction

The old shader combined squared short-distance extinction with a separate
height-threshold mountain curve. Low terrain became fully fog-colored while
summits remained darker, producing a pale band with a sharp boundary. All scene
materials now use one continuous height-integrated optical depth, a longer
distance falloff and a subdued haze color. Weather still controls density; the
mountain base no longer switches between two different fog models.

## Validation

`forest-reserve.mjs` checks instance bounds, buffer reuse, matching native-tree
roots/heights, readiness handoffs, deterministic revisits and no expansion beyond
the corridor. Botanical geometry tests cover all twelve tree presets and native
LOD reduction. Streaming, terrain seams, grounding and water recovery tests remain
in place. `forest-scenes.cjs` captures overcast mountains, a mountain roadside and
winter mist and rejects browser errors. SwiftShader captures verify rendering;
they do not establish hardware desktop frame rates.

Original dense-forest captures: 21,461 impostors at the opening mountain view and 21,169 at the
alpine roadside. Native geometry uses approximately 235 MB and 638 MB there,
respectively (reserved batch buffers, not total application memory). The initial
dense version used 706 MB and 2,355 MB; native branch LODs and shorter geometry
reserves reduced that cost before completion. All final browser captures reported
zero console or page errors. The distant canopy adds about 43,000 triangles.

Natural placement now uses complete seeded groves rather than independent points;
see [TREE-GROVES.md](TREE-GROVES.md) for the current layout and cache bounds.
