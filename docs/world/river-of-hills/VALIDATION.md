# River of Hills — final review

7 November 2026. Selected local immutable release:
`63bc37b932ad1624abb430546993cb4457db8c8feba5b764c7f0f8712dae89d2`.
No merge or deployment.

## Gates completed

- **Geometry/source conformance:** four measured summits in the 2 km core,
  2 m pavement/collision stations, exact original endpoint samples, unchanged
  road connections and all other road records. Source elevations match the
  documented filter/datum transform within Float32 precision. This numerical
  check does not establish survey accuracy. [Geometry receipt](evidence/geometry.json).
- **Save/address preservation:** all twelve complete site records, graph nodes,
  parcels, clues, access records, lakes and rivers remain unchanged. The original
  point buffers are byte-identical; the refinement is appended.
- **Candidate release:** county-atlas, county-districts, road-engineering and
  road-engineering-driving passed against the frozen final candidate. The
  driving suite includes twelve existing flyover/forest/gravel entrance and
  exit drives, about 3.93 km, with no recoveries. [Sealed receipt](evidence/bake-validation.json).
- **Vehicle and controls:** controls, handling, tyre/suspension response,
  separate diagnostic-ramp takeoff/landing, collision staging, combustion
  drivetrain, native camera rigs, photography and phone-controller tests passed.
  [Regression outputs](evidence/regressions.json).
- **Production game build:** passed after selecting the final release. Existing
  bundle-size and Jolt `node:module` externalization warnings remain.
  [Build output](evidence/build.txt).

## Complete physical journeys

Each route includes the receiving road, the complete hills road and the onward
connection: **2.784 km**, started from rest and driven continuously using ordinary
analogue pedal/steering controls. Initial placement is setup only; no subsequent
pose/velocity edit, recovery, jump force or teleport occurs.

| Tune / direction | Peak speed | Maximum centre-path error | Recovery / emergency builds | Airborne |
| --- | ---: | ---: | ---: | ---: |
| Standard, cruise outbound | 57.1 km/h | 0.13 m | 0 / 0 | 0 s |
| Standard, cruise return | 54.0 km/h | 2.40 m | 0 / 0 | 0 s |
| Standard, full throttle outbound | 124.4 km/h | 0.16 m | 0 / 0 | 0 s |
| Standard, full throttle return | 123.7 km/h | 2.06 m | 0 / 0 | 0 s |
| Optional test tune, outbound | 224.5 km/h | 0.98 m | 0 / 0 | 0 s |
| Optional test tune, return | 218.9 km/h | 3.02 m | 0 / 0 | 0 s |

All six finished with four wheel contacts and an upright car. The reverse
high-speed run approaches the carriageway edge, so it is a stress test, not a
recommended cornering speed. [Complete traces](evidence/driving.json).

**This road did not launch the car at the tested speeds.** It is useful for
blind-crest handling and suspension loading. The separate existing ramp-jump
regression passes; that is different evidence. No artificial ramps were added
to the measured hills, and no airborne screenshot is claimed.

These are actual production Jolt and collision-streaming runs, **not continuous
rendered journeys**. A full rendered high-speed drive on a hardware GPU remains
unverified.

## Actual gameplay review

The following are native **WebGPU** captures at **960×540**, with ordinary
cockpit/chase camera rigs. QA placement establishes each inspection position;
it does not count as driving the journey. Weather is fixed to nonwinter gloomy
overcast for comparison. Software rendering uses Chromium/SwiftShader.

![Native chase view](evidence/river-hills-chase-canvas.png)

![Native cockpit view](evidence/river-hills-cockpit-canvas.png)

![Native return view](evidence/river-hills-return-canvas.png)

The first review exposed incorrect white dashed centre paint and generic
repeated barrier ends. The final inspected road uses worn double yellow, open
gravel verges and sparse delineators, consistent with the photographs. Pavement
and its shoulders follow the shared physical profile. Both camera rigs remain
usable and local assets/shaders reported no errors.

The native wide-angle views reveal fewer crests at once than the long-lens
production photos. Fog also limits the far view. Existing county shrubs, rock
meshes and distant mountains remain visibly stylized; this is not a claim that
the full scene matches the photographs or the generated concept. Further art
work could replace those background assets without changing the measured road.

[Capture provenance and resource observations](evidence/gameplay-captures.json).
Captures use candidate v4; the selected release has **identical road buffers,
road records and terrain profile**, with only aggregate grade/earthwork
statistics corrected afterward. The source and capture tooling were unchanged
during the final visual run. Earlier superseded captures are not final evidence.

![Physical profile comparison](evidence/profile.svg)

## Native entry and input check

The actual game was opened using
`?qa=1&route=river-of-hills&tune=crest-test`. Before any QA inspection placement,
the native entry resolved to approximately **(18502.74, −55771.74)** on the correct
road, with no pending recovery. The ordinary desktop link omits `qa=1`.

At **480×270**, the native RAF loop completed W, Space, S and Space phases
(8/10/12/10 frames), plus a real C camera change. No simulation tick shortcut,
pose edit or recovery was used inside those input sequences. Backend WebGPU,
zero renderer/local-asset errors. This is a short input smoke, not a full journey
or a visual-quality comparison at 960×540.

[Entry receipt](evidence/native-entry.json) · [Native controls trace](evidence/native-motion.json).

## Performance, services and remaining limits

- Refined point data adds 37,728 uncompressed bytes (about 23 KB compressed),
  plus a bounded bank-profile table in the manifest. Terrain sampling is scoped
  to this corridor, with no new per-frame scenery generation, texture dependency
  or light pool. Refinement increases nearby road triangles; it is not free.
- All final drives used staged collision updates with **zero emergency builds**.
  Recorded largest build slices ranged roughly **24–57 ms** while browser and
  validation jobs shared this container. These spikes remain a performance
  concern; no hardware FPS parity or hitch-free driving claim is made.
- No external elevation/map service is contacted at runtime. Captures intentionally
  disabled external network audio. Live radio station availability was not
  evaluated and is not reported as an application defect.
- Photo storage and camera code are unchanged; photography regression passes and
  all photo-location identities are preserved. Reloading a historical gallery
  was not repeated in this road-specific review.
- The entire California route, Texas Dip, a surveyed horizontal alignment and
  a photogrammetric landscape are outside this two-kilometre adaptation.

Rollback pointer and previous release: [rollback.json](evidence/rollback.json).
