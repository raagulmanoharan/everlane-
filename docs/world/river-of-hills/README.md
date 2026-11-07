# River of Hills — measured road adaptation

**Terrain follow-up:** [Mapped surroundings and validation](terrain/README.md)
adds USGS regional/local elevation grids. The text below records the original
road-only implementation and its historical limits.

**Driving visibility follow-up:** [Seeing the crests and dips](visibility/README.md)
records distant pavement continuity, slope-following cameras and fresh evidence.

Feature branch: `feature/river-of-hills`. Recoverable parent:
`bacef8bf452e40c28353111119cdaf8c1c9b5630`. Main was checked at
`9c3e639d6a157f8b3a5051f06b19e5a581987283`. No merge or deployment.

## Research and accuracy

“River of Hills” in *One Battle After Another* is principally CA 78 / Ben Hulse
Highway south of Palo Verde, Imperial County, California. The film also uses
the **separate Texas Dip** near Borrego Springs. Those are not one continuous
real-world road. This implementation recreates a **two-kilometre crop of the
large-hills stretch**, inside a connected 2.473 km county road.

Multiple actual photographs were downloaded and visually inspected before
authoring. They are references, not shipped game textures:

- [Michael Glaser's scouting photograph and interview, Wildsam](https://www.wildsam.com/stories/one-battle-after-another).
- [Production location maps and location photographs, Art Directors Guild,
  pp. 80–86](https://assets.adg.org/media/submissions/2025-12-08_11-47-24/OBAA_ADG_Complete.pdf#page=81).
  Page 81 names the big-hills section, camera position, fifth and seventh hills,
  and documents the distinct small-hills stretch.
- [Film still and cinematography discussion, Screen Daily](https://www.screendaily.com/features/paul-thomas-anderson-dop-michael-bauman-break-down-four-key-scenes-from-one-battle-after-another-i-knew-people-would-have-a-good-reaction/5213914.article).
- [AFP location visit and photograph](https://www.malaymail.com/news/showbiz/2026/03/09/how-a-desert-river-of-hills-helped-create-the-wild-car-chase-in-oscar-favourite-one-battle-after-another/211839).
- [Location Managers Guild's firsthand account](https://locationmanagers.org/one-battle-after-another/).

Observed: irregular rounded blind crests, hidden troughs, two lanes, double
yellow centre lines, white edges, very narrow gravel shoulders, exposed washes,
uneven desert scrub and rugged distant mountains. Long lenses compress distances;
the apparent slopes in those photographs are not measurements.

The baked heights use **USGS 3DEP** samples along **OpenStreetMap way 10354701**.
The elevation service reported one-metre raster resolution, raster 62487; its
point-query acquisition date at the documented camera position was 2023-03-06.
The retained source data is in [source-data.json](source-data.json). It includes
station, elevation, longitude, latitude and six offset bank samples. Raw service
responses and third-party photos were kept outside the repository.

This is **not a surveyed or photogrammetric replica**. The road centreline can
be offset within the DEM; pavement crossfall was not surveyed. Elevations are
resampled at 4 m and filtered with a 4 m Gaussian sigma, truncated to ±8 m, to
remove centreline/DEM noise. Hill height differences and spacing are retained
at 1:1 scale after an explicitly recorded linear datum correction of about
−0.85% to fit the county. The county's gentle horizontal alignment is retained.
Bank correspondence is approximate. The outer landscape, wet materials, fog,
weather and vegetation reuse the fictional Ash Basin rather than reproducing
California's sunny conditions or every individual bush.

The required [ImageGen concept](concept.png) was generated and inspected before
geometry authoring. **It is concept art, not a gameplay screenshot or elevation
source.** It communicates materials and weather; measured data controls hills.

## Implementation

- Existing road ID `regional-158/part-4-1`, connections, map topology and
  endpoints are preserved. All twelve destination IDs, poses, clues and parcel
  identities are unchanged. The road is now named **River of Hills**.
- The core contains four distinct measured summits. Two-metre stations feed
  the same crowned pavement used by rendering and Jolt collision. Endpoint
  sleeves keep the original connection samples and pavement ownership.
- Roadside terrain follows measured bank differences, blending into county
  terrain over a bounded 96 m corridor. It has no frame-loop work or unbounded
  cache. The original atlas point buffers remain byte-identical; an appended
  37,728-byte uncompressed point buffer supplies the refined road.
- Worn double-yellow paint, white edges, gravel shoulders, delineators and
  advance DIP signs reuse existing shared materials and batches. The historical
  core has open verges, as photographed; ordinary county protection remains at
  the joins. No extra lights, texture downloads or physics library were added.
- Normal car handling is preserved. An explicit `crest-test` tune supplies
  extra native engine torque, taller gearing and a 65 m/s governor. It is a
  diagnostic performance-car tune, **not a calibrated real sedan**. The same
  mass, gravity, springs, tyre curves and collision geometry are used. There is
  no jump trigger, launch impulse, velocity injection or forced airborne pose.
- At higher speeds, collision preparation leads the car's actual velocity by
  at most 0.24 s while retaining the existing 128 m collider patch and time
  budgets. A first stress run exposed an emergency rebuild; the lead addresses
  that demonstrated failure. This does not claim to eliminate every hitch.

## Open and drive

Run `npm run dev`, then open the desktop game with:

- `/?route=river-of-hills` — standard sedan, entering from the north.
- `/?route=river-of-hills&direction=return` — opposite entrance.
- `/?route=river-of-hills&tune=crest-test` — optional high-speed test tune.

Append `&direction=return` to the test-tune link to reverse the journey.
W/Up accelerates, S/Down reverses after stopping, Space is the handbrake.
The road remains reachable through the ordinary county network, with no dead end.

## Reproduce and roll back

Start from the parent release, not an already patched candidate:

```sh
node tools/world/candidate-atlas.mjs init --workspace /tmp/river-candidate
node tools/world/bake-river-of-hills.mjs --workspace /tmp/river-candidate
COUNTY_ATLAS_ROOT=/tmp/river-candidate/atlas node tests/river-of-hills.mjs
COUNTY_ATLAS_ROOT=/tmp/river-candidate/atlas node tests/river-of-hills-driving.mjs
node tools/world/candidate-atlas.mjs validate --workspace /tmp/river-candidate
node tools/world/candidate-atlas.mjs select --workspace /tmp/river-candidate
```

Selection is a local source pointer change, not a deployment. The candidate
workflow seals hashes and writes `selection-rollback.json`. Its `rollback`
command restores the original immutable release. The complete feature can also
be reverted as a commit. Existing saves/photos require no migration.

## Data attribution

Alignment/location data © OpenStreetMap contributors, available under the
[Open Database License 1.0](https://www.openstreetmap.org/copyright).
`source-data.json` retains the derived geographic samples and notices.
USGS 3DEP elevation data is a US government data source. The in-game credits
link to both providers and this derived-data record. Film/production photographs
are credited through source links and are not redistributed with the game.

## Validation and limitations

Final evidence and inspection results are recorded in [VALIDATION.md](VALIDATION.md).
Actual gameplay captures are labelled separately from the generated concept.
Long journeys use actual production physics and ordinary controls without
teleporting between segments. They are headless physics runs, not a claim of
continuous rendered driving on a hardware GPU.
