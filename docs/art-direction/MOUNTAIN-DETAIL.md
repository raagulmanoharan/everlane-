# Mountain crests, weathering and woodland

The preceding mountain pass left two visible problems: the near terrain still
used a smooth hill formula, and the distant forest layer put oversized trees
across almost every eligible slope. Steep faces rejected trees, leaving a
continuous crown on the skyline. Flat-looking rock shading made the exposed
surfaces resemble a single smooth mass.

The ImageGen board `artifacts/mountain-detail/reference.png` was generated and
inspected before implementation. It guides angular crests, fractured stone,
scree and scattered woodland in sheltered soil pockets. It is concept art,
not a gameplay capture or a runtime texture.

## Terrain and material

- The first two ridge octaves now have sharper crests; smaller octaves remain
  rounded enough to avoid a field of needle-like spikes. Slope-directed erosion
  has deeper channels.
- A shared seeded field adds broken buttresses and crags to the nearer hills,
  including rural uplands. It fades in beyond 80 m from the road and fades out
  in the far mountain range. The explicit open-field terrain remains smooth.
  The same resulting height feeds render geometry, placement and collision;
  building pads and approach roads retain their existing grading. Candidate
  landmark approaches now validate the grade of their final rounded geometry,
  rejecting any segment steeper than 8.4%, before accepting a location.
- One generated 256 x 256 RGBA texture packs normal XY, height and roughness.
  Warped cellular fractures, strata and grit produce correlated channels.
  Wrapped finite differences construct the normals; every channel uses linear
  data and mip filtering. This is a new actual material map, not just a change
  to diffuse colour or a stronger generic noise overlay.
- Near terrain, intermediate terrain and mountain backdrops share the map.
  Triplanar projections use small fractures for normals and larger faults for
  height-derived bump relief, colour variation and roughness. Existing rock
  albedo remains, with more exposed stone on upland slopes. Normal and height
  perturbations explicitly combine rather than one Three.js map overriding
  the other. The warped world coordinates break up repeated tile boundaries.
- The existing neutral moving mist, overcast cloud cache and dark upper-slope
  haze remain active. Surface detail is checked close up as well as through fog.

## Woodland placement

`mountain-ecology.js` supplies the same suitability function to native tree
placement and the far canopy reserve. It combines seeded groves, slope, local
convexity and height above the local road. Steep faces, exposed convex crests
and upper slopes become bare. Gentle hollows and soil shelves can retain groves.
This is an ecological approximation for the game, not a vegetation simulation.

The far cards are substantially smaller: the former 2.0–3.5 scale range becomes
0.8–1.7, with further stunting on exposed upper slopes. Ground canopy shading
also becomes patchy and avoids convex crests, so it does not paint an unbroken
forest underneath a sparse set of cards. Existing tree identities, near/far
handoffs, buffer limits and off-corridor vegetation bounds remain intact.

## Cost and checks

The existing three mountain meshes and six geometry buffers remain unchanged:
111,747 visible vertices, with no new geometry draw or shadow pass. The packed
map adds 262,144 base bytes, approximately 341 KiB including mip levels. It is
created once at startup, shared across ground materials and disposed with the
world. Sampling is bounded to two triplanar scales; there are no texture loads
or erosion simulations during chunk streaming. The map took about 31 ms to
generate once in the local Node check. Five warmed batches of 50,000 boundary
queries measured comparable medians (71.6 ms before, 71.1 ms after); these are
CPU sampling measurements, not whole-game performance.

At the fixed `evergreen` test location, the forest reserve falls from 21,617
instances in the preceding commit to 5,734 with the new terrain and placement.
This reduces distant foliage work; it is not a universal FPS claim. Native
tree identity and readiness transitions still pass their production-code test.

`tests/mountain-detail.mjs` checks seeded map variation, wrap seams, valid normal
data, real height variation, bare cliffs/crests, varied groves and the protected
road corridor. Existing mountain, pool, terrain, authored-approach and vehicle
tests cover the shared-height integration. `tests/mountains-render.cjs` checks
the actual WebGL shaders. `DETAIL=1 STAGE=final node tools/capture-mountains.cjs`
captures full-game west/east views and an elevated close inspection of a crag;
the close inspection uses a QA camera, not the normal driving camera.

Actual captures and console output are under `artifacts/mountain-detail/`.
The reference board is not used as a game background. Rendering checks use
SwiftShader and do not establish desktop GPU frame rate.
