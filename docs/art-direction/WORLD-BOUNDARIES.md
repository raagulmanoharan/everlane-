# Procedural mountain and water boundaries

The user’s alpine valley image and `artifacts/world-boundary-reference.png`
(generated before implementation) guide the composition: lower foothills,
middle ridges, distant massifs and large, quiet water bodies. The reference is
concept art; the review page contains actual browser captures.

## Geography and exploration

`world-boundary.js` owns deterministic world-space geography. The original four
Gaussian ridge bands are superseded by the connected ridge and drainage field
in [PROCEDURAL-MOUNTAINS.md](PROCEDURAL-MOUNTAINS.md). Altitude snow and an outer
escarpment build depth beyond the existing near-road terrain. Seeded regional basins replace sections of the
ranges with broad water; both banks and water elevation use the same field.
The same height function feeds visible terrain and vehicle collision.

The lateral safety boundary varies smoothly between 20 and 28 km from the road.
Steep terrain or water normally limits exploration earlier. Road travel can
continue longitudinally. Detailed vegetation and props are restricted to the
640 m road corridor; travelling laterally cannot create additional forests.
The existing near-road botanical density remains unchanged.

## Bounded rendering

Three terrain LOD meshes add 111,747 visible vertices, with six preallocated
geometry buffers in total (visible plus staging). The grids cover 8, 24 and
65 km; stitched edges join adjacent resolutions. Camera and mirror far planes reach 48 km. Geometry
is world anchored and only replaced after a complete staged update. Ordinary
updates use a nominal 0.8 ms CPU work budget, with yielding inside sampling and
normal construction. Startup and recovery preload synchronously. No additional
shadow maps or individual distant trees are added.

The basin plan cache is capped at 32 entries. Resident water meshes follow a
bounded window. Existing near chunks retain their 121 maximum and vegetation
records retire with those chunks. Far terrain uses warped stone samples,
slope-sensitive snow and the same height-aware haze as nearby terrain. Haze
integrates the mist between the camera and the summit to avoid detached peaks.

## Recovery and checks

Water immersion returns the vehicle to its last safe main-road checkpoint,
clears linear/angular velocity, resets the drivetrain and snaps interpolation
and the follow camera. A height check permits bridge and flyover decks above
water. Crossing the final lateral boundary also recovers to the road.

Validation found an existing bridge landing where high lake-bank terrain
penetrated the deck. The bank is now cut below the deck. The real Rapier driving
test crosses the 192 m bridge without leaving its lane.

Tests cover seeded continuity, changed seeds, bounded lake caching, no lateral
tree records, water and outer-boundary recovery, pose interpolation, persistent
tree identities, terrain seams, route planning and actual browser captures.
The lateral streaming sweep retains 81 chunks and zero trees beyond the detail
corridor. Browser captures use Chromium/SwiftShader; they verify rendering and
behaviour, not desktop GPU frame rate.
