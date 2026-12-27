# Field drives

Open `/field-drives.html` on a preview to watch a recorded run through the current game world. The selector covers 19 locations. Choose **Approach** or **Parking** at a campus. The other choices play a scenic drive or a town street in one pass. The address bar follows each selection, so the link can open a particular recording directly.

- `/field-drives.html?site=last_mile_overlook&clip=parking` starts at the sanctuary court.
- `/field-drives.html?site=echo_underpass&clip=approach` shows the road into Return Crossing.
- `/field-drives.html?site=high-pass` follows the upper road.
- `/field-drives.html?site=dunwich` passes the market clock.

Press Space to pause or resume when the page has focus. Drag the timeline to inspect a turn. Playback pauses if the tab goes into the background. Reduced motion starts paused. **Watch footage** opens the exported video samples. For a lower graphics load, add `&graphics=safe` to one of the links above.

## What the replay shows

Each campus approach covers the first 30 seconds, including the turn from the receiving road. The [parking drives](../parking.md) begin on the local campus street and continue past the junction after reversing. Return Crossing uses seconds 94–181 from the continuous [through drive](../arrival-campus.md). The five scenic recordings include the stop in the court. The two town streets show drive-bys.

The gallery displays the recorded chassis through the game's chase camera, terrain, current buildings and vegetation. It uses fixed overcast conditions. The live drive remains paused, so the gallery has no navigation overlays or driving controls. It never begins a journey, updates a visit or opens a photo album. The recordings contain body motion. Wheel angles, tyre contacts for shadows and reverse lamps are inferred for playback. The physical checks run separately.

Quarter-rate sampling of 60 Hz Jolt gives 15 poses per second. Each JSON file holds consecutive groups of eight integers. The first is absolute and later groups are deltas from the previous quantised pose. They encode world X, Y and Z in millimetres, quaternion X, Y, Z and W in units of 0.00001, and signed speed in centimetres per second. Direction comes from measured travel along the chassis axis. The gallery fetches just the selected clip.

## Build and checks

Vercel preview builds and explicit `VITE_FIELD_REVIEW=1` builds include the page. Normal production builds omit its entry, player and data. For a local review run `VITE_FIELD_REVIEW=1 npm run dev` and open `/field-drives.html` on the printed server. The [in-memory test](../../../../tests/field-records.mjs) checks all traces, parking departures, the minified game entry and the gallery bundle. Run it with `node tests/field-records.mjs`. For the optional browser test, pass the preview origin to `node tests/field-gallery-smoke.mjs`. That test needs Playwright and Chromium. Set `SAFE=1` for reduced graphics.

To regenerate the data, run these commands from the repository root. Every drive must complete before packing. Passing `--parking` to the packer replaces only the parking clips.

```sh
ARRIVAL_TRACES=artifacts/field-drives/paths node tests/arrival-campus.mjs
ARRIVAL_TRACES=artifacts/field-drives/return node tests/arrival-campus.mjs echo_underpass
ARRIVAL_TRACES=artifacts/field-drives/parking node tests/arrival-campus.mjs --parking
ARRIVAL_TRACES=artifacts/field-drives/latest node tests/arrival-driving.mjs
ARRIVAL_TRACES=artifacts/field-drives/latest node tests/road-site-anchors.mjs
node tools/site_design/pack-drives.mjs
node tests/field-records.mjs
```
