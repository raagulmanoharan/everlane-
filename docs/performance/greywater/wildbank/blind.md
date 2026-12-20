# Greywater blind reviews

The reviewers were independent model agents with fresh contexts. Each received only unlabelled JPEGs and an instruction to evaluate photographic believability, ignore the HUD, explain visible cues and allow ties. Ten meant indistinguishable from a photographed location. The results below summarise their comments. They are subjective still-image assessments. They cannot establish the feel of driving, temporal stability or performance.

The context frame was a separate screenshot from [Strada](https://stradagame.com/), a lake road with a different vehicle, lighting and weather. This varied the scene within each set. It was never an A/B match. The reviewers saw neither implementation details nor the [generated art study](art-study.png). No Strada image is shipped.

## Initial diagnosis

| View | Reader 1 · eye_46 | Reader 2 · eye_73 |
|---|---|---|
| [Rock cut](before-89-1-2.jpg) | 08 · 5.5 · Flat facets, abruptly mottled water | Omitted |
| [Bend](before-89-1-35.jpg) | 51 · 4.5 · Pole-like trunks, stones against bare ground, repeated grass | 20 · 6 · Strong wet sky and headland, bare slope, dull boot |
| [Approach](before-88-2-1.jpg) | 46 · 5.5 · Abrupt black trunks, bright stripe down road | 71 · 5.5 · Continuous glare, dark trunk bases |
| [Cockpit](before-89-1-3.jpg) | 27 · 5 · Flat-bottomed grass, angular brush, dark pillar | 38 · 7 · Strong framing and hood glare, angular brush and rows of grass |
| Context | 39 · 7.5 · Cohesive foliage and reflections, repeated rock ribs | 63 · 7.5 · Reflections wrap the car, peaks too sharp |

These scores varied even for the same image. Subsequent reviewers compared versions side by side in mixed order.

## First revision

| Views and order | Reader 3 · scan_wet | Reader 4 · film_eye_k |
|---|---|---|
| Cut · original A / [trial N](first-cut.jpg) | 5.5 / 6 | 6.2 / 6.4 |
| Bend · [trial B](first-bend.jpg) / original L | 6 / 5.5 | 6.5 / 6.3 |
| Context X | 8 | 7.6 |

Both preferred N and B by small margins. Both singled out the softer wet patches. Reader 3 liked the warmer bark and wanted different reflections across paint and glass. Reader 4 called out the bare slope, flat trunks, tyre contact and the car straddling the centre line. Both noticed a conspicuous rain streak in L. Rain particle timing varies between captures, so that difference cannot be credited to a material change.

The next revision added the low canopy between the roadside trees and the ridge, flared trunk bases, lower and wider shoulder clumps, changes to the existing contact shadow and a curved rear-glass reflection. The camera and location remained matched, including the test harness's road-centre pose. No steering or lane selection was added.

## Second revision

Reader 5 (compare_sea) gave [V](second-cut.jpg) and K at the rock cut 5.5 each. The rear glass looked too dark, and the boot remained flat. The reviewer slightly preferred [S](second-bend.jpg) at 6.3 to R at 6.0 for the new lower trees and sky on glass. A harsh dark corner on the glass remained distracting. The context frame G scored 8. The matched cut therefore had no convincing win on this revision.

The third revision softened the rear-pane reflection near the pillars, allowed shallow unevenness and rain trails in the paint, strengthened the light around thin breaks in the overcast and added groups of low shrubs. It also narrowed submissions of trees already hidden by their distance fade.

One reviewer wanted the sedan in a lane. The fixed poses used to isolate visual changes are on the survey line. The real Greywater start uses a lane offset of up to 1.8 m in [drive-starts.js](../../../../src/drive-starts.js). See the [previous preview launch](previous-spawn.jpg).

## Third revision against the original

| View | Reader 6 · lens_411 | Reader 7 · photo_654 | Reader 8 · angle_16 |
|---|---|---|---|
| Rock cut | 32 revised 5.8 · 51 original 5.6 | Y revised 5.9 · D original 5.9 | — |
| Upper bend | 19 revised 6.2 · 94 original 5.8 | B revised 6.2 · A original 5.8 | — |
| Approach | — | C revised 5.8 · Z original 5.6 | 04 revised 6.0 · 71 original 5.8 |
| Cockpit | — | — | 92 revised 6.3 · 18 original 6.1 |
| Context | 67 · 7.3 | M · 7.5 | 55 · 7.3 |

Reader 6 slightly favoured the [revised cut](third-cut.jpg) on asphalt variation and shadow but found the rear window surprisingly clear. Reader 7 liked the softer water and variation in the boot and preferred the definition of the earlier rock face. Both preferred the [bend](third-bend.jpg) for the way the sky wrapped the car. Both flagged a sharp patch on the right of the boot. Reader 7 called out the lamp reflections sitting apart from the car and jagged glass edges.

Readers 7 and 8 both preferred the [approach](third-approach.jpg) for more broken road glints and readable bark. Reader 8 preferred the less regular plants in the [cockpit](third-cockpit.jpg), but noted a dark seam below the big rock. The margins were small. The context frame still led for reflected branches, varied verges and integrated surfaces. The judges found repetitions and overly sharp mountains in that scene too.

The fourth trial tested a filtered reflection in paint only, plus the effect of the existing rear lights on wet asphalt in daylight. The rear lights previously contributed direct illumination only at night. A sharp reflected image is expected some distance behind the bumper due to the lamp height. The missing broad red spill made that image appear isolated.

## Fourth revision

| View | Reader 9 · roadview_22 | Reader 10 · look_100 |
|---|---|---|
| [Rock cut](fourth-cut.jpg) | A fourth 7.5 · S third 7 · M original 6 | H fourth 7.3 · C third 6.6 · D original 6.2 |
| [Upper bend](fourth-bend.jpg) | — | N fourth 7.2 · B third 6.7 · T original 6.4 |
| Context | Q · 8 | R · 7.8 |

Both preferred the fourth cut. They credited the broken red light on uneven pavement. Both also saw light washing over the boot. Reader 9 missed the third version’s lens definition and found the glass too clear for the rain. Reader 10 preferred the fourth bend, especially the combination of lamp centres and wet reflections. The reviewer suggested softer foreground rain, more tree silhouettes and tyre spray if the vehicle was moving. The cars in the comparisons are parked.

In the fifth revision the light sources moved 4 cm closer to the actual lens faces and 1.2 cm lower. The daytime wet contribution was reduced by about 17% for running lights and 18% for brakes. The existing maximum night intensities and priority of nearby sign lights stayed in place.

## Fifth revision

| View | Reader 11 · cove_8 | Reader 12 · streetlens_29 |
|---|---|---|
| [Rock cut](after-89-1-2.jpg) | V fifth 6.8 · F fourth 6.7 · J original 5.8 | 83 fifth 6.5 · 89 fourth 6.5 · 45 original 5.5 |
| [Upper bend](after-89-1-35.jpg) | — | 11 fifth 6.5 · 31 fourth 6.5 · 85 original 5.5 |
| Context | C · 7.6 | 22 · 7.5 |

Reader 11 preferred the fifth cut by a tenth of a point, crediting the balance of lens detail and reflected light. Reader 12 saw a tie between the last two versions at both cameras and preferred both to the starting point. Both readers wanted more environmental information in the rear window at the cut. Reader 12 liked the reflection of the sky at the bend but found the red patches there too smooth. Reader 11 highlighted cloud and mountain depth, angular trees and broad, blurry water on the road.

The fifth build retains the reduced spill. The two latest reviewers placed the rock cut about one point above the original and 0.8 to 1 point below the reference. Comparisons are meaningful within a single reader's set. The fourth and fifth versions are effectively tied. A change from one reader’s score to another’s cannot measure a gain or loss. None of these reviews measured frame pacing or compared identical weather across games.

Reader 13 (framing_09) compared the remaining two original and release views. The [approach](after-88-2-1.jpg) (35, 6.5) beat 24 (5.5) for the red light on the road and less regular glare. The [cockpit](after-89-1-3.jpg) (41, 6) tied 90 (6). Rain and distance worked well in both. The reader slightly preferred the original bonnet highlight and still saw flat bases on the hillside vegetation. Context 31 scored 7.5 for integrated light and roadside detail. Across the final review sets the three exterior views beat the original, the cockpit tied, and the context frame still led in each set.
