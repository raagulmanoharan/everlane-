# Cabin precision, cloud crossfades and visible road bends

16 November 2026. Started from clean main `31658f66732f241dbf789cfdbbdf138c761d0d37`
on `fix/cabin-sky-and-route-readability`. The user reports jittering interiors,
flashing/flickering sky and roads that still look straight. The earlier stable
streaming recovery must remain in place.

## Confirmed causes and corrections

**Cabin:** at county coordinates tens of kilometres from the origin, default
GPU float32 view × world multiplication loses small dashboard/hand movements.
Only the owned car materials now use Three's CPU-composed high-precision model
view and normal matrices. The driver uploads a cabin-local bone palette and a
matching mesh-local bind inverse; imported/seated transforms are preserved.
CPU skin queries use the same basis. No floating origin, global high-precision
mode, physics changes, world-instance rewrites or scene-wide extra traversal.

The native diagnostic compares the same rigid cockpit pose at the origin and
12 nearby positions roughly 55 km away. It uses the real geometry and cameras
with diagnostic normal materials, hidden glazing and no mirror passes. Its
maximum mean pixel discrepancy falls from 7.78/255 to 0.025/255. This isolates
projection stability; it does not establish rendered driving performance.
The real GLB skin test independently checks 5,424 vertices/poses against Three's
original pose at the origin, including translated, rotated and scaled ancestors.
It catches accidental double application of the imported model transform.

**Sky:** the two panorama inputs initially share a texture. Three r187 merges
their bindings and deduplicates their render updates by that texture object.
Later cache swaps therefore defeat the intended crossfade. Dynamic samples now
have independent uniform slots **and** update identities. Eight native GPU
readbacks cover equal inputs, fractional blends, swaps and reused textures;
the final output matches all expected RGB values exactly. A first attempt that
only separated uniforms failed, and was corrected before release.

The eight-row cloud-cache refresh, frozen strip inputs, render targets and
publication schedule are unchanged. This fixes binding correctness without
increasing cloud raymarch work. Shared live samples also cover glass and water.
[Diagnostic evidence](cabin-sky-roads/render-diagnostics.json) is explicitly
separate from actual gameplay captures.

## Roads that read as curves from the car

The previous map-scale curvature metric was insufficient: a broad arc can look
straight inside the mist. The offline alignment now measures lateral departure
within a 160 m view (6 m threshold), uses shorter unequal C2 bend sequences,
and retains earlier curves whenever the replacement would make a road less
visibly curved. It follows the existing road-engineering references; no new
visual assets or procedural material families are introduced.

The main valley's visibly curved share increases from **42.29% to 60.63%**.
Its longest uninterrupted straight-looking stretch falls from 5.40 to 3.49 km.
Protected bridge, junction and destination approaches still need straights.
The new offline bake covers 316.34 km across 157 sections and 244 intervals,
including retained earlier alignments; these are not all newly changed metres
relative to the immediately previous release. Minimum sampled valley radius is
429 m and maximum grade 4.54%. No additional road samples are added.

All 954,925 samples, graph identities, frozen destination plans, parcels,
clues, bridges/flyovers, roadworks and measured River of Hills data survive.
Rendering, terrain support and collision consume the same baked alignment.
[Geometry checks](cabin-sky-roads/geometry.json) include 4,057 changed-road
support checks, maximum discrepancy 0.202 m, and existing-curve preservation.
[Regional drives](cabin-sky-roads/regional-drives.json) use continuous Jolt
controls in both directions: six journeys totalling 14.63 km, with no recovery.
[Opening drives](cabin-sky-roads/start-drives.json) add eight journeys totalling
2.60 km, also without recovery. They are physics journeys, not long rendered drives.

## Starting areas and resource screening

Four random starting areas and either direction remain, with recent-history
avoidance and explicit QA/shared-address overrides. Starts now have a visible
bend within 160 m in **both** directions. A proposed West Reach move to index
360 exceeded the 3 million foliage-triangle screening budget and was rejected.
The nearby original index 340 still exposes the revised bend and fits the cap.

| Area | Initial botanical geometry | Foliage triangles |
| --- | ---: | ---: |
| Northshore | 108.7 MiB | 875,198 |
| West Reach, index 340 | 269.5 MiB | 2,519,586 |
| Mere Downs | 103.4 MiB | 333,926 |
| Pine Highway | 105.2 MiB | 553,798 |

[Census receipts](cabin-sky-roads/start-census.json) record source and candidate
atlas hashes, including the rejected West Reach address. These are initial
scene allocations, not total GPU memory or frame rates. The test-only candidate
atlas plugin lets the actual World/assets/workers inspect an unselected atlas
without modifying production's release pointer. The census's undrained 100 m
sweep is not used to claim journey coverage or smooth performance.

The cooperative streaming budget, two-frame GPU queue, 220 m startup preload,
foliage detail policy, steady tile window and fog settings remain unchanged.
No new dependencies or runtime road generation are introduced.
The selected atlas grows by 59,729 bytes (0.106%); clients still request one
release, not the rollback copies kept on disk.

## Validation and limits

Current receipts are kept in this directory; full local traces are under
`artifacts/stability/`. Native captures use the full game with ordinary keyboard
input after one initial QA placement. Software WebGPU cannot qualify MacBook
Pro FPS. Short rendered probes are distinct from the long physics journeys.
The full historical test suite is not claimed as run.

- Real driver pose/cache, local skin palette, live texture bindings, driving
  cameras, photography, cloud cache, startup reserve, cooperative work budget,
  GPU queue, scenery streaming and radio tests pass. The scenery fixture retains
  its existing bounded resident window; no streaming policies were relaxed.
- [Native gameplay checks](cabin-sky-roads/native-checks.json) exercise cockpit
  and chase switching, trackpad look, photo mode, gallery, pause, notebook, map
  and resume. A real Polaroid is saved and read back through a newly opened photo
  library. The test caps its sensor at 768 px; full 11 MP hardware capture is not
  claimed. External radio services are deliberately excluded from this smoke.
- Actual game captures: [cockpit](cabin-sky-roads/pine-cockpit.png),
  [chase](cabin-sky-roads/pine-chase.png), and the
  [saved photograph](cabin-sky-roads/saved-photo.jpg). These are small software
  WebGPU checks. The first full-game readback exceeded 60 seconds; later captures
  and the photo succeeded, with no recorded shader/device error. The timeout is
  retained in the receipt rather than counted as a passing capture.
- A second full-game check at the final, heavier West Reach address passes four
  native driving frames and both GPU-fenced captures, with no runtime/device
  error. [West Reach cockpit](cabin-sky-roads/west-reach-cockpit.png). Both probes
  run alongside validation, so their timings are not performance comparisons.
- The first atlas validation ran while the final West Reach catalog correction
  was made. Its source guard correctly rejected publication. The final seal is
  rerun against frozen source; stale receipts are not reused.
- The [final seal](cabin-sky-roads/release-validation.json) passes all four gates:
  county atlas, districts, road engineering and engineering drives. It selects
  immutable release `269e4d3dd6e0f087daaca5751985195c6e099e3d076385f783816d3592b26800`.
  The built-in-props production build passes. Publication verifies the served
  HTML/game code, workers/WASM, exact atlas manifest and all 22 immutable files.

The candidate is isolated under `/tmp/driver-sightline-candidate`, preserving
the selected `054354…deec` release for rollback. Selection requires the complete
source/file-hashed atlas, district, engineering and engineering-drive gate.
The earlier raw `8bf9e7…23d2` release is used for fitting so bends are not stacked
on top of bends; the immediate prior release supplies retained safe curves.

Production rollback for this fix is `dpl_5FrvsXXmn2qX9oDnamzsfxyaH5fw`
(`31658f6`). The earlier stable `7234144` remains an additional fallback.
