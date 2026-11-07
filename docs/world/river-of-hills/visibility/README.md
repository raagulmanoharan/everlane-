# Seeing the rises and dips while driving

7 November 2026. Feature branch `feature/river-of-hills`; recoverable baseline
`a2de70e35246d9638693000efe08ca601fc7752b`. Main was checked again at
`9c3e639d6a157f8b3a5051f06b19e5a581987283`. No merge or deployment.

## Diagnosis and changes

The existing route already contains four measured summits. Its USGS elevations,
county connection correction and collision surfaces have **not** been changed
in this follow-up. The [research and geographic limitations](../README.md) still
apply. Long-lens location photographs compress the hills much more than a normal
driving camera; these changes do not claim to reproduce that lens from the seat.

The detailed world normally covers about 288 m around the car. Some successive
summits lie farther apart. The old distant scenery reserve retained bridges and
buildings, but omitted this ground road. It now includes River of Hills pavement,
gravel edges and filtered double-yellow/white markings, using the **same** crown
and heights as the detailed road. Existing tile ownership masks switch between
the two without overlapping road surfaces. The existing 1,180–1,500 m fade and
weather remain in effect. This is one explicitly named road, not a request to
build every distant city street or expand the detailed world.

A second demonstrated problem was the 16 m terrain backdrop bridging over the
narrower road. Its intersected triangle vertices are now constrained below the
measured road and gravel edges. This affects **only the coarse visual LOD**, not
the measured height field, nearby terrain or collisions. In the two reviewed
windows, 289/155 of 16,641 vertices are lowered, by at most 1.49 m. Independent
ray/triangle checks find no remaining road occlusion at the sampled positions.

The cockpit's default downward look changes from −0.28 to −0.12 radians, keeping
the wheel in the lower frame and more of the windscreen in view. The chase mount
is 0.62 m lower at the default look angle. It now follows sustained chassis pitch,
damped at 2.5/s and limited to ±0.16 radians; rapid suspension chatter is filtered.
Zero-time readbacks retain that damping rather than snapping it to the chassis.
Mouse look, camera switching, FOV, driver's eye and photography framing are retained.
The camera improvement applies throughout the game, including ordinary hills and
bridges, without a special camera override when entering this route.

The existing [ImageGen reference](../concept.png) and real scouting photographs
were inspected again. That image is **concept art**. This repair reuses the existing
road assets; no new texture, prop, model, light, environment or synthetic ramp was added.

## Actual gameplay comparison

These are unedited native WebGPU captures, 960 × 540, identical nonwinter gloomy
weather and car addresses. The rig's old/new default framing is intentional;
there is no survey camera or telephoto zoom. Initial QA placement makes these
**visual observations, not evidence of a completed drive**.

| View | Before | After |
| --- | --- | --- |
| Third-person, forward crest | ![Before chase](before-chase.png) | ![After chase](after-chase.png) |
| Cockpit, looking back across the trough | ![Before cockpit](before-cockpit.png) | ![After cockpit](after-cockpit.png) |

From the trough, the next climb now remains part of the road view:

![Actual cockpit view toward the next summit](after-trough.png)

Inspection: the ascent and valley are readable, and distant paint stays continuous.
The distant-road-only comparison produces a small change in these specific frames;
the camera change is more evident. This is not a claim that every point on the road
shows four peaks at once. A crest can legitimately hide the next trough. The route
is still a wide-angle, wet county adaptation, not the compressed sunny film shot.

## Validation

Fresh checks passed:

- Measured road conformance: four summits, maximum grade 10.016%, and source error
  below 0.000004 m. Atlas points, connections and discovery addresses unchanged.
- Distant/detail pavement agreement at 3,520 sampled vertices: maximum difference
  0.0000195 m at clipped join triangulation. Physical paint widths and filtering
  attributes survive the distant batches.
- Distant reserve revisits, eviction, exact tile ownership, shared textures and
  preservation of paint depth-write settings.
- Coarse-backdrop road/shoulder clearance, including between profile stations;
  unaffected terrain vertices retain their original heights.
- Sustained uphill/downhill chase response, bounded high-frequency pitch response,
  terrain/building camera clearance, smooth switches, exact manual cockpit look,
  interpolated driving motion and photography framing/target reuse.
- Existing road paving, junction readability and marking tests; production build.

**Fresh complete physics journeys:** the standard car completed the connected
2.784 km receiving-road → hills → onward-road course in both directions. Peaks
were 124.36/123.71 km/h, with no recovery, no emergency collision rebuild and four
wheel contacts at the finish. These use ordinary analogue controls and production
Jolt collision streaming, without in-drive pose or velocity edits. They are
headless physics evidence, not continuously rendered footage.

**Continuous rendered verification remains incomplete.** A 370 m segment was
prepared containing a crest, descent, trough and start of the next climb, with
10.64 m of relief. The first attempt was invalidated during setup: unbraked settling
on the slope rolled behind the start of the narrow QA lane corridor. Holding the
ordinary handbrake during initial settling corrected that harness issue. Subsequent
native-loop attempts at 480 × 270 and 160 × 100 advanced only a few simulation
frames per wall minute on SwiftShader, and were stopped. Neither is counted as a
completed rendered drive, and the return rendered attempt was not started. Full
rendered crest/dip journeys in both cameras still need a hardware GPU review.

## Cost and limits

In a matched stationary view, the road reserve adds **4 draws and 28,320 triangles**
(1,331,910 → 1,360,230 triangles). It holds about 4.42 MB of geometry plus a bounded
tile cache. It adds no render pass, downloaded texture, physics body, vegetation or
resident terrain chunk. The existing 121-chunk cap and scenery cache limits remain.
Cooperative Node build observations are in `geometry.json`; they are not GPU frame
rates. Fresh captures use SwiftShader software WebGPU. **Hardware FPS parity has
not been measured.**

The earlier Jolt journeys remain historical evidence
([original validation](../VALIDATION.md)); the two new full-speed runs are recorded
separately here. Neither set becomes rendered evidence retroactively. The previously
documented road-contact fixture failure and stopped
QA photography readback issue were outside this repair and are not claimed fixed.
External radio/audio services were disabled by the capture harness, not tested as
application failures.

## Reproduce

```sh
node tests/river-road-visibility.mjs
node tests/river-road-backdrop.mjs
node tests/river-of-hills.mjs
node tests/county-silhouettes.mjs
node tests/driving-cameras.mjs
node tests/camera-transitions.mjs
node tests/render-motion.mjs
node tests/road-marking-geometry.mjs
node tests/road-paving.mjs
node tests/county-junction-readability.mjs
node tests/photography.mjs
npm run build
```

Capture inputs, before/after receipts, geometry/backdrop checks, fresh physics
receipts and incomplete native-run summaries accompany this report. To repeat
the native segment on an available hardware GPU, use the existing capture tool
with `CAPTURE_BACKEND=webgpu`, `CAPTURE_HARDWARE=1`,
`CAPTURE_RENDERED_JOURNEY=1`, and `CAPTURE_INPUTS` pointing to `drive-forward.json`
or `drive-return.json` in this directory. A completed course is still a bounded
370 m segment, not the full county route.

Open `/?route=river-of-hills`, or append `&direction=return`. C changes driving
camera; mouse look remains available. The route remains part of the ordinary
connected county. Reverting this follow-up restores the previous rendering and
camera framing without changing the selected atlas or migrating saved games/photos.
