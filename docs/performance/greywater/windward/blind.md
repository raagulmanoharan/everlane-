# Independent review notes

Each reviewer worked in a fresh context with only the listed stills, opaque filenames and a request to judge believability. They had no code, concept image, chronology or implementation details. These are AI reviews of individual frames. They do not measure animation, driving feel or GPU time.

## First iteration

The starting frames were from the [previous survey](../wildbank/README.md). This round used the original capture timing. The caveat below matters for judging reflections.

| Reviewer | Pair | Judgement |
|---|---|---|
| reader_six | U [original bend](../wildbank/after-89-1-35.jpg), P [trial bend](trial-bend.jpg) | P 7.5/10, U 7. The more open pine crowns and light on the boot improved the image. The trunks were still smooth and the edge of the reflected tree looked abrupt. |
| reader_six | B [trial cut](trial-cut.jpg), C [original cut](../wildbank/after-89-1-2.jpg) | Tied at 7.5. Both showed dry-looking seats in rain and an indistinct contact patch. |
| field_eye | L [trial approach](trial-approach.jpg), V [original approach](../wildbank/after-88-2-1.jpg) | Preferred V. More of the branches hung down and overlapped. L showed too much tapered brown trunk and blocky foliage. |
| field_eye | R [original bend](../wildbank/after-89-1-35.jpg), M [trial bend](trial-bend.jpg) | Narrow preference for M. The glass and lid caught the surroundings better. The trees still repeated and the tyre contact was hard to see. |

The next pass reweighted the branch angles and spread, added stubs and bark relief, adjusted the width and depth of the reserve crowns, softened the rear-window reflection, shaped the pressing along the boot and reduced the broad shadow behind the rear tyres. It retained a quiet, stationary car without spray.

The [ordinary start](trial-start.jpg) had a visible sky reflection where the relocated camera appeared dark. Several earlier samples rendered the vegetation and final picture in one browser animation frame. Three.js schedules some display and lighting nodes once per frame. We moved the final presentation onto a fresh animation frame and repeated the old and new surveys. Use the new pairs for judging the glass and draw counts.

## Second iteration

The comparison here and in the last round uses the new synchronized capture harness. U was a separate [Strada](https://stradagame.com/) lake-road reference from the earlier review. Its car, light, infrastructure and weather differ. No reference screenshot or game asset is bundled.

| Reviewer | Pair | Judgement |
|---|---|---|
| blind_cut98 | G [previous cut](before-89-1-2.jpg), S [second cut](second-cut.jpg), U reference | G 6/10, S 6.5, U 8. Preferred the shape of the paint and less uniform glass on S. The sharp edge in the window, similar foliage tone and missing tyre contact kept it below U. |
| spruce_lens | D [previous bend](before-89-1-35.jpg), W [second bend](second-bend.jpg) | D 7, W 6.5. W’s body had more depth. The nearest bark broke into long ribbons, and the black edge in the glass drew attention. |
| spruce_lens | E [previous cut](before-89-1-2.jpg), N [second cut](second-cut.jpg) | E 7.5, N 7. Preferred the car body in N, but found the reflections more convincing in E. |

This was mixed feedback. The [second approach](second-approach.jpg) also showed those long vertical strips. The next pass shortened the bark marks, tied their height to the actual stem and reduced contrast at distance. It narrowed the window curvature near the pillars and eased off the distant reflection there. It also broadened the lacquer highlight and moved the soft contact shadow back under the rear overhang.

## Final iteration at 27f3e2f

Three fresh reviewers saw the following material. The images in this section come from a new run on the merged tree and car changes. Compared pairs used matched camera and weather settings.

| Reviewer | Pair | Judgement |
|---|---|---|
| sleet | C [previous cut](before-89-1-2.jpg), R [second cut](second-cut.jpg), J [final cut](after-89-1-2.jpg), Z separate Strada reference | J 7.5/10, C 7.3, R 7, Z 8.3. Favoured J for the contact shadow, glass and paint. Favoured C for the open branches on the ridge. J still has a dark right pillar and blunt foliage tiers. Z’s curved body reflections, underbody and leaf detail read more naturally. |
| lichen | Y [previous cut](before-89-1-2.jpg), B [final cut](after-89-1-2.jpg) | B 6.5, Y 6. B’s heater tracks, boot highlights and deeper shadow improved the shape. The reflections of the lamps still form near-rectangles and light barely reaches through the trees. |
| lichen | L [previous bend](before-89-1-35.jpg), P [final bend](after-89-1-35.jpg) | P 6.5, L 6. Better definition on glass, trunk and branches. Bark patches are still conspicuous. Rear tyre contact was the biggest concern in both scenes. |
| rocktarn | N [previous approach](before-88-2-1.jpg), K [final approach](after-88-2-1.jpg) | K 6, N 5.5. A full point gained on the car, tied on landscape. Preferred the fullness of the older pines and the bark and asymmetric branching on K. |
| rocktarn | S [previous bend](before-89-1-35.jpg), T [final bend](after-89-1-35.jpg) | T 6, S 5.5. Same split on the vehicle and landscape. The nearest leaf clusters look flat and the rear lamps are too uniform. |

All five comparisons with the earlier build narrowly favoured the final image overall. There were three reviewers, with repeated views. This is qualitative feedback, with no statistical claim. The sedan accounted for most of the improvement. The woods still need a combination of open silhouettes, softer overlapping sprays and subtler bark on the nearest pines. The separate lake road is useful as a visual comparison only. It provides no controlled performance baseline.
