# Mere Lantern Lighthouse · earlier drive

These captures document the original countdown and the two missing turn cues. The [current road guidance](../road-guide/) shows how the same approaches look after the change.

[Play Elsewhere](https://everwild-exploration.vercel.app/?view=chase) · [All map controls](../) · [Drive log](drive.csv)

**The missed turn rerouted automatically.** The assist also showed both left and right turns. **Neither of the two wharf entrances triggered a cue.**

## From Headland Approach

The original trip was 7.04 km. The map calls the destination **Mere Lantern Lighthouse**. The route ends at Mere Lantern Wharf, the road entrance to the site.

![The original route between Headland Approach and the lighthouse](initial-route.webp)

### 1. The turn I missed

The first instruction pointed right toward Greywater Coastal Link. I drove straight through the junction and left the map closed.

![Right arrow and 60 m in the sky above the car on Headland Approach](first-right.webp)

### 2. The new turn

The route changed about 109 m past the missed entrance. It sent the car to a different junction on West Coast Road. This arrow appeared about 65 m before the turn.

![A right arrow with 20 m left to the new turn in the rain](new-right.webp)

![The car taking the right-hand road as it turns onto West Coast Road](coastal-turn.webp)

### 3. The fork the assist missed

The wharf entrance branches right, about 525 m before the pin. The pavement divides just beyond the signs. No arrow appeared before or at the split. The routing graph includes the branch, but [the cue logic](../../../../src/route-guidance.js) measures a change of only 5.5° between these roads. It requires more than 0.29 radians (16.6°).

![A signed road branches off to the right with no instruction above the car](wharf-approach.webp)

A short **keep right** cue here would help distinguish this exit from staying on West Coast Road. Ordinary bends can stay quiet.

### 4. Arrival

The route cleared 13.9 m from the pin. The car reached the gate after 7.60 km with no vehicle resets. From this direction the view ahead is the wharf gate. The beacon is off to the right.

![Final approach through rain at the wharf](lighthouse-road.webp)

![The car at the covered entrance, 6 m from the pin, with the route cleared](arrival.webp)

## A left turn from Mere County Road

This is a separate approach to the same destination. The left arrow starts at 65 m and reads 30 m here.

![Left arrow showing 30 m to the West Coast Road junction](alternate-left.webp)

## Across the inlet

I drove the other approach from West Coast Road to the same pin. Its entrance also branches at a shallow angle, just 2.7° to the left. The game kept the route to the lighthouse, but no cue appeared anywhere on this 1.32 km approach.

![The lighthouse and beacon just across the water as the road curves around the inlet](across-inlet.webp)

I turned the chase camera toward the lighthouse at the quay, about seven metres from the pin. The pin marks the drivable entrance, roughly 150 m from the tower.

![The sedan at the entrance to Mere Lantern Wharf, looking across to the lighthouse](quay-view.webp)

## Comparing the two routes

| Original route via Greywater Coastal Link | After driving straight on Headland Approach |
| --- | --- |
| ![Map centred on the original start](initial-turn.webp) | ![Map centred past the missed turn with a new road highlighted](replot.webp) |

Reopening the map recomputes the route. The right-hand map is from a separate pass for illustration. The evidence for automatic rerouting comes from the two drives below, both with the map closed.

| Check | Drive with screenshots | Repeat without capture pauses |
| --- | ---: | ---: |
| Missed junction | 273 m | 273 m |
| Route replaced at | 382 m | 383 m |
| Replacement route from the car | 7,226 m | 7,225 m |
| First cue for new turn | 770 m | 771 m |
| New junction | 835 m | 835 m |
| Distance driven | 7,602 m | 1,040 m |

Junction and cue distances are measured from the start on Headland Approach. The replacement length runs from the car at recalculation to the wharf. Replaying the same planner from the recorded car position gave 7,226.04 m. The live game reported 7,226.31 m. The small difference is about one physics step of travel.

## How the drive was checked

The [public WebGPU build](https://github.com/raagulmanoharan/everlane-/commit/9d0e62ee902191630ad96a4f8c337f5d6136ce0d) ran in Chromium with its QA controls enabled. I set the starting road through QA and selected the lighthouse once through **Places** on each run. Automated steering, throttle and braking drove the sedan through the game’s physics at 60 steps per simulated second. There were no position jumps during the drive. An independent driving line chose the detour and the final wharf fork, so arriving alone does not establish that navigation gave every instruction.

The 1088 × 612 screenshots use the live WebGPU frame and the game’s own on-screen controls and turn indicator. This machine uses software rendering. I skipped intermediate draws and paused stepping to capture individual frames. The arrow expires on a real-time timer, so the pauses shorten the visible countdown in the screenshot run. On the uninterrupted repeat, both instructions counted down from 65 m to the arrow alone before clearing as the car passed each junction.

The [CSV](drive.csv) includes changes in guidance, screenshot positions and selected road samples. `drive_m` measures progress along the test course. `planned_route_m` is the length when a route was calculated and stays constant until replacement or arrival. The main drive is `harbour`. The other runs cover the uninterrupted repeat (`repeat`), left turn (`left`), map comparison before reopening (`replot`) and inlet approach (`coast`).
