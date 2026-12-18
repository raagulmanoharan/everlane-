# 07 • Front passenger

The cabin and interaction owner handles the physical part of task 07 and shares it with all five riders for task 09. Dependencies are the director contract (03), the working window and surveyed bays (05), and the loaded character, props and rig (06). The implementation is integrated. Node checks use the actual model, animated contact points, driving eye, sedan, three mirror cameras and Greywater turnout. They do not render pixels. The lead's capture harness provides the separate visual check.

## Files and contract

- `src/narrative/passenger.js` is the adapter. `createPassenger(options)` returns `update(frame)`, `status`, `ready(offer)`, `interrupt()`, `reset()` and `dispose()`. Pending loads lose ownership on reset. A saved ride can prepare its occupied seat under the initial loading screen.
- `src/narrative/passenger-encounter.js` stages a single actor, foot contacts, performance, hinge, suspension load, gesture and safe exits. It uses the local actor and surveyed door path from `character.js` and `places.js`. These are owned by the model and environment teams.
- `src/narrative/passenger-cabin.js` fits a 44 mm lap and shoulder belt to the existing B-pillar and red receiver. It also owns the soft sole contacts, a small fading breath mark on the original four window facets, and the visibility timer.
- `src/passenger-performance.js` adds optional new poses and destination headings to the West Reach solver. `src/homecoming-door.js` permits additional shapes in the same visibility check. Existing West Reach call sites retain their original behaviour.
- `tests/narrative-passenger.mjs` is the offline rehearsal. It uses the installed Three loaders with image decoding stubbed. No new runtime or test dependencies.

The director supplies one `offer` with an identity and site. It supplies speech, smile, gaze and an `exit` signal after the last pause. The actor returns `loading → waiting → approach → asking → entry → riding`. The director starts the lift request at `asking` and the greeting after the belt. A missed opportunity returns `missed`. A successful departure returns `departed` with `exitStyle` of `unseen` or `walk`. In the latter case `exiting` covers the latch, reverse seat movement and the walk away. The director clears the offer, while any person still in view remains on the verge. Debug forcing can bypass the initial distance check or restore a seated ride.

## Decisions and checks

| Scene | Implemented behaviour | Verification |
|---|---|---|
| B01–B02 | Decline late downloads inside the larger of 118 m and a speed-dependent approach margin. Signal once. The nearest waiting point is outside the carriageway. | The survey fixture passed both a late load and a drive-by. At 1.65 s the raised hand is above 1.62 m with at least 24 cm of separation from the head. The person stays present after passing. |
| B03 | Allow two seconds below 3 km/h within 7.7 m on the correct side. Wait for less than 0.13 m/s, ground contact, released accelerator and reverse, and a clear path before walking. Recheck before entry. | A blocked path, sustained motion and a collision prevent entry. Two eye rays and the hair crown must meet the actual glass without crossing the roof rail. |
| B04 | The hinge uses the sedan's 1,183 body and four glazing triangles plus the real mirror. Before the pelvis reaches the cushion at 3.47 s the actor can release the car and walk back in world space. After that point the seated actor can finish closing and fastening while driving. The suspension receives the existing left-seat load, smoothly applied. | Drive-away tests interrupt the approach, question and two points in the opening door arc. Another test starts moving with the sitter already aboard. Index buffers and mirror parent are checked after latching and disposal. The photographer reaches 71 kg. |
| B05–B10 | The actor follows real steering and forward acceleration. Fingers and shoulders follow the props. Looking down shifts the thumb on the lever. The eye line, smile and speech follow the director. | All five bodies enter the car in the full test. Camera-independent roof measurements, the held belt tongue and its final contact with sedan faces 5394–5395 use the fitted meshes. The head turns within 9° of the actual driving eye 1.55 s into B10. |
| B11–B12 | Require 2.15 s continuously outside the driving frustum and all active mirror apertures after the director releases the conversation. Pause, hazard, view change or a visible volume resets the interval. Exterior and transitional views retain the occupant. The photographer alone gives one unseen shutter. The belt, props and actor leave together, the load eases off and condensation fades. | The test exercises direct, exterior, transitional, paused and reflected views. It includes a real stale mirror after turning back to the road. Every visible vertex of the settled character, props and belt must lie inside the checked volumes. |
| Watched fallback | After 45 s of quiet observation the passenger gestures once and waits for a clear, voluntary stop. The door path and ground are measured afresh. Pulling away while the passenger is still in the car brings them back into the seat. | Checked obstructed exit, voluntary stop, interruption during unbuckling and a full walk back to the shoulder. No shutter. A visible person stays on the verge until no longer observed. |

Reference boards 03–05 guided the original procedural webbing and contact effects. No concept art or external texture is embedded. The character source, licence and Blender contacts are documented by the character owner. Foley IDs are generated by the audio module. The actor never writes a camera, key, vehicle transform, steering or brake setting.

## Evidence and costs

Run from the game root with the installed dependencies and selected county.

```sh
node tests/narrative-passenger.mjs --all
node tests/homecoming-fit.mjs
node tests/homecoming.mjs
node tests/mirrors.mjs
```

All four passed. An offline Node 24.22.3 sample measured 1,800 updates per actor at a 1/60 s simulation step after seating and two seconds of settling. This is CPU work inside the actor update. It excludes model transfer and parsing, full scene traversal, rendering, audio synthesis, fixed-step physics, stream work and the director. An isolated interval and other runs under simultaneous software rendering can differ considerably. The numbers below are one complete run in milliseconds.

| Rider | Median | P95 | P99 | Maximum |
|---|---:|---:|---:|---:|
| Photographer | 0.100 | 0.200 | 0.282 | 1.484 |
| Fisherman | 0.015 | 0.029 | 0.051 | 1.393 |
| Teacher | 0.014 | 0.017 | 0.038 | 0.131 |
| Reluctant | 0.013 | 0.028 | 0.048 | 0.188 |
| Final hitchhiker | 0.024 | 0.033 | 0.051 | 1.495 |

Concurrent runs also showed outliers up to 29 ms in this fixture. The small initial adapter is about 2.4 KB of source, 963 bytes compressed with gzip before bundling. Encounter and cabin source are about 27 KB combined and loaded on demand. No GLB is required for an ordinary fresh start. Only the chosen actor loads, with one shared rig performance. The belt adds one 372-triangle draw per relevant camera, the nearby shoe contacts up to two plane draws, and the breath trace one four-triangle draw. The two generated 64 × 64 RGBA maps each use 16 KiB before driver overhead. Door opening partitions the original triangles for two extra draws. No permanent additional pass. See [performance evidence](performance.md) for build and browser measurements.

### Visual review and limits

The lead's first in-engine captures under `artifacts/narrative/take2/` showed the figure on the left at Greywater, a real open front door and the SLR remaining on the lap. They exposed two fit issues. The hair was cropped in `request.jpg` and the buckle ended above the red receiver in `slr.jpg`. The revised bend and receiver are covered by the geometric tests above. In that capture run `empty.jpg` still showed the passenger because the harness advanced the entire interval without refreshing the last mirror texture. The real-aperture test reproduced the hold, then confirmed departure after the next forward mirror update and a full unobserved interval.

The exit uses the existing entry motion in reverse through the door, then a forward walk. Very abrupt driving through the waiting point, extreme off-camber parking, clothing contact between sampled poses, hardware GPU frame times and touch/controller feel still need play review. The person is not a new vehicle collider. The normal-stop fallback deliberately retains a watched passenger for as long as necessary when the shoulder is blocked.
