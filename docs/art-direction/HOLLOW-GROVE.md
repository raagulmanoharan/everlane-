# The Hollow Grove — NS-11

A fixed eleventh discovery in the generated world. Eight colossal living trees
share a composition; the highest crown reaches roughly 109 metres. The normal
car, timber delineators and two small lamps supply scale. The central trunk
has a real open arch, 10.8 metres wide and 10.8 metres high at its crown, with
6.6 metres of straight-sided clearance before the arch begins.

The approach leaves the highway and bends through woodland. It passes between
giant buttressed trees before aligning with the hollow. Beyond the trunk is
a small photographic stopping spur with a weathered bench. The road loops
back through a separate highway junction, and works in either direction.
The site's position is stable for a given seed. Existing maps, journal and
shared destination links include it without moving the original ten discoveries.

A distant billboard reads **THERE IS STILL ROOM** / **THE ROAD WAS HERE FIRST**.
Growth rings around a narrow opening hint at the destination; the billboard
and county maps are remote clues. A small blue survey plate on the trunk
connects the discovery to those clues. There are no inhabitants or animals.

## Reference and actual rendering

[Generated concept](references/hollow-grove-concept.png) preceded implementation.
[Actual gameplay captures](../../public/review/hollow-grove.html) show the
procedural mesh and production materials. The concept's photographic foliage
is an art-direction target, not a claim about the game's output.

The first browser review found a slit between separately constructed upper
and lower trunk sections. The final hollow tree uses one continuous exterior
shell. Additional lower crown clusters enclose the road. Upper branches begin inside
the trunk and secondary forks join the actual parent curve; no detached
branch bases hang beneath the crowns. Ferns cluster among the buttresses. That review also
found the normal 150–260 metre scenery dissolve cutting away trees across
the same grove. Its two shared materials now fade by distance to the grove's
centre at 300–380 metres, matching its lightweight distant silhouette.

## Bounded cost

- 114,712 triangles, seven draw calls and ten collision boxes for the authored
  grove, including two lamps, reflectors, bench and survey plate.
- Shared EZ Tree bark color/normal/roughness and oak foliage textures; no new
  texture downloads for the grove. Leaves are alpha tested with shader wind.
- Geometry is prepared once after existing textures load. Revisit clones share
  buffers; the extra construction is kept out of driving.
- The complete eleven-destination renderer remains below its existing 32 MiB
  geometry budget. Distant silhouettes for all eleven sites remain below
  10,000 triangles total. Lamps use the existing fixed pool.
- Software WebGL captures verify appearance and shader compilation, not desktop
  GPU frame rates. Full hardware performance has not been measured.

See [verification](../qa/HOLLOW-GROVE.md) for driving and rendering checks.
