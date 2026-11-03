# Persistent wet weather and road finishes

The user confirmed that the entire world should stay wet between showers.
Weather fronts still vary continuously between mist, rainless overcast, rain and
snow. The normal simulation starts with wetness 0.86 and never drains below 0.78.
A seeded moisture channel provides regional variation above that floor. Explicit
QA overrides still permit dry comparison images; they are not gameplay settings.

Existing road, soil, pavement, building and vehicle materials receive the same
wetness state. Nearby leaves, shrubs, grass and distant tree stand-ins darken
consistently. Overcast sunlight is more restrained; night sky fill, local lights,
fog density, fog falloff and the bounded reflection pipeline retain their budgets.
Wet pre-rain gusts move low mist instead of lifting dry dust. Nothing adds a
particle field, texture, light or post-processing pass to the weather update.

## Roads

- Highway and rural access bends above 1/650 m curvature receive existing shared
  guardrail geometry. Access roads also retain protection on steep grades and
  bridges. Connecting streets, gates and campus junctions remain open.
- Main, campus and exit roads retain their connected route graph. Actual leaf
  nodes on optional photo spurs get a transition through worn asphalt into wet
  earth, with a ragged final fade into the ground. No road extends into water or
  gains an invisible physical step. Surface audio identifies the muddy end as dirt.
- Map pull-offs and photo-stop soil use irregular, ground-following mud patches with feathered edges
  and low vegetation admitted around their perimeter, replacing asphalt rectangles.
- Authored approaches now use the existing secondary-road shader. They previously
  used highway-edge calculations with world-space UVs, which could incorrectly
  replace large parts of an access road with shoulder texture.

The finish material reuses the existing asphalt and gravel scans, normals and
shared wetness uniforms. It adds one shared material and a small vertex attribute
only on terminal surfaces. Pull-offs use 168 triangles each. Geometry and textures
are created during bounded chunk construction, never rebuilt per frame. Rendering
and physics continue to share the same road cells and rails.

## Visual evidence

This refines existing surfaces using the user's wet-highway reference and the
existing [road-surface reference](../art-direction/references/road-surfaces-reference.png).
It does not introduce a new texture or prop asset. Actual game images are separate:
`tools/capture-wet-defaults.cjs` compares identical camera poses in overcast and
night conditions; `tools/capture-road-finishes.cjs` checks the harbour bend, its
optional spur and a map pull-off. Software WebGL validates execution and appearance,
not desktop GPU frame rates.

The matched weather views retain exactly the same draw calls and triangle counts.
The new saturated state makes puddle/reflection work remain active more often;
unchanged geometry counts do not prove identical GPU cost.

The first road-end capture was rejected because an older rectangular gravel
overlay remained at the photo stop, behind the new terminal blend. That overlay
now uses the same grounded, irregular mud geometry as map pull-offs. The final
review accepts the continuous bend rails, the worn spur end, and the irregular
map pull-off. All three captures report no page or shader errors. A renderer-level
test guards against the old rectangular overlay returning.

## Checks

- Three climate seeds sampled over 200 km and multiple time offsets stay wet.
- Three launch moods remain above the wetness floor through 30 rainless minutes
  each, including regional and seasonal travel. No added light or particle buffers.
- Smooth precipitation transitions, seeded climate, wet gusts and fog attenuation.
- All ten destination graphs over three seeds: 33 deliberate muddy endings;
  through roads remain connected, and tyre sounds follow the visible surface.
- 21,884 pavement cells audited; zero invalid remaining overlaps.
- 1,468 highway bend protection checks; legitimate access openings preserved.
- Assembled destinations checked for apron overlap, duplicate rails and gate access.
- Sixteen tight-bend drives at 9 m/s passed in both directions across two seeds.

Retained measurements: [WET-WEATHER-ROADS.json](WET-WEATHER-ROADS.json).
The test for gloomy weather now uses the current continuous extinction law,
replacing an obsolete assertion for the removed 90–210 m opaque fog wall.
The shrub atlas import also declares its JSON type so native Node tests can load
the same module that Vite already accepted.

The full release suite passes 61 checks. Complete production-car drives pass in
both directions through all ten destinations in seed 42: 20 drives totalling
42.54 km. The three-seed geometry audit and two-seed bend drives supplement
that finite sample; they do not prove every possible procedural seed.
