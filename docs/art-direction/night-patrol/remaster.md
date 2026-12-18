# Night patrol, the opening cut

[Watch the screening copy](https://everwild-exploration.vercel.app/review/night-patrol/opening.mp4) · [Launch Elsewhere](https://everwild-exploration.vercel.app/) · [Rebuild the edit](../../../tools/patrol/ARCHIVE.md)

The old screening copy was 30 seconds at 832 × 468. The new cut lasts 37 seconds at 1280 × 720 and 24 fps. The last three seconds happen in the live game. The old film is preserved at [5f6ef40](https://github.com/raagulmanoharan/everlane-/blob/5f6ef405e563250d98f03d04bd453726a625cb07/public/review/night-patrol/opening.mp4).

## What the references changed

I compared frames from both versions with field photography and sampled sequences from three ESO films. These sources guided the staging. No photographic stills or ESO footage are in the edit.

| Reference | Observation and decision |
| --- | --- |
| [Glen Coe](https://commons.wikimedia.org/wiki/File:130707_Glen_Coe_from_east_C.jpg), [Bealach na Bà](https://commons.wikimedia.org/wiki/File:Bealach_na_Ba_Pano.jpg), [Saksun](https://commons.wikimedia.org/wiki/File:Saksun,_Faroe_Islands_(2).JPG) | In the photos a settlement occupies a fold in the valley. Raised verges, projecting spurs and successive dark ridges separate scales. Our first coastal road had an abrupt drop, simple boulders and an open turquoise backdrop. The retake has survey relief, a dry-stone edge, passing shade and more separation between headlands. |
| [Hoh](https://commons.wikimedia.org/wiki/File:BIG_LEAF_MAPLES_HOH.jpg) and [Yakushima](https://commons.wikimedia.org/wiki/File:Shiratani_Unsui_Gorge_17.jpg) | The branches form uneven overlapping groups. Real clearings have occupied margins. The old cinema clearing was bordered by evenly spaced cutouts. The new one uses leaf alpha, oaks, different ages of pine and grouped grass. |
| [Mount Wilson](https://commons.wikimedia.org/wiki/File:Chara-2000-09-15.JPG), [La Silla](https://www.eso.org/public/teles-instr/lasilla/36/) and [Kurobe](https://commons.wikimedia.org/wiki/File:Kurobe_Dam_survey.jpg) | Access structures give the dome scale. Damp areas follow joints and drainage paths. The station gained stair flights, a service tower, antennae and power hardware. The baths gained an asymmetric distribution of mineral streaks. |
| [Jewel on the Mountaintop](https://www.eso.org/public/videos/uhd_lasilla2_2014/), [La Silla trailer](https://www.eso.org/public/videos/lasillatrailer-notext/) and [cloudscape](https://www.eso.org/public/videos/uhd_cm_lasilla_01/) | In the first film the foreground clears faster than the distant terrain over roughly six to eleven seconds. The trailer lets a small approach road describe the slope. In the cloud sequence the sky changes relative to rigid machinery. The cut now gives the pass nine seconds and uses a moving foreground before the first modern view of the dome. The dry Chilean summit is a reference for scale and camera movement only. |
| [Wet material research](https://graphics.ucsd.edu/~henrik/papers/rendering_wet_materials/) and [FPV shutter study](https://oscarliang.com/nd-filter-fpv/) | A wet aggregate can darken while water returns a bright sky reflection. The road and puddle need different responses. Motion softness should follow camera velocity. The first seven seconds now integrate the camera across a short exposure. There is no global shake on the drive. |

## Priorities from nine separate technical reviews

| Priority | Review | Original evidence | Change and residual issue |
| --- | --- | --- | --- |
| 1 | Camera | The same flat elevation of the station appeared three times | Wider branch-side view, an aerial reveal and a low locked puddle shot. The archive camera comes to rest before the pool cut. |
| 1 | Direction | At 3.5–5s a waving hand obscured a face, with a formal line of people facing out | Wider retake 3b, a staggered group with a passing foreground and a parked car. Small gestures still look rigged. |
| 1 | Temporal stability | From 14–22s and 27–30s the earlier review used 66 original WebGPU frames for 264 presentation frames. The encoder introduced small differences between holds. | The handoff now uses 72 readbacks for 72 presentation frames. The 1978 action still uses 12 exposures per second under independently sampled camera motion. |
| 2 | Geology and scale | Angular rocks behind the cyclists and below the observatory | Survey-derived road backdrop and displaced ridge projected through the original Blender flight camera. Some distant profiles remain soft. |
| 2 | Vegetation | Near 10.5s the original leaf shader lost its mask and the clearing ended in a uniform row of trees | Restore foliage masks, vary crowns, feather the meadow. Distant flight trees remain low-detail stand-ins. |
| 2 | Architecture | The screen appeared freestanding. The old dome had little visible service access. | Trusses, footings, speaker rows, exterior stairs, disconnected electrical gear and a sign. Several window bays still repeat. |
| 2 | Wet surfaces | Dark road patches, regular sea bands and a weak wake at the old wharf | Local road roughness and tyre occlusion, a wave field, propeller wash and varying bow foam. |
| 2 | Lighting and air | Flat, uniformly tinted distance layers in the archive and at the station | Gate falloff, lagging exposure, colder layered mist in the modern shots, small surface-specific highlights. |
| 3 | Vehicle | Old driving inserts risked wheel contact errors. The parked dashboard close-up suggested keys turning without a hand. | Keep the car parked. Use the actual sedan, closer receiver, depth pass, starter dimming and key vibration. The player's ignition, Jolt handling and road simulation are unchanged. |

## Blind review log

Reviewers received random stills, short clips and ordered contact sheets with timestamps. They had no creation history, code or creative target. The first comparisons use the top 80% of each image to suppress interface clues. They are model assessments, not a human audience study. The seeds below can be used with [sample.py](../../../tools/print/sample.py) and the corresponding cuts.

| Pass | Findings | Response |
| --- | --- | --- |
| Original opening, seeds 192613 and 69373 | Both called the material CGI. At 0.62s shoulders hardly moved. At 2.05s the crowd seemed frozen. At 3.68s arms hinged, at 5.77s swimmers looked upright, at 14.95s the car looked like a model and at 20.04s the keys looked flat. | Restaged all four memories. Rebuilt the wharf and cabin for close views. |
| First 21 seconds, seeds 55231 and 478 | Both still saw CGI. At 3.61s and 3.62s the hands and upright bodies were conspicuous. At 9.67s a wall stain repeated about every 89 pixels in the sample. At 10.74s the cinema had ring-shaped repetitions. At 18.09s there was a diagonal edge through the fog. Both found the time change legible. | Another take through branches, hand motion on different beats, new screen and concrete materials, local water wakes and a second terrain pass. The first review used motion proofs for the summer cinema and pool. |
| Revised assembly, seeds 796927 and 22885 | Both still saw CGI. At 10.62s the grass formed blocks. At 21.91s the wake barely varied. At 24.24s beads tracked straight down the glass. At 29.38s the reflection looked too calm. The false window, return to the drive-in and ID were noticed. | Feathered grass and tree groups, varied the wash, made beads accumulate, accelerate and refract the background, added weaker raindrop rings around the main ripple. Kept the unpowered window deliberately dark. |
| Full screening, seeds 13647 and 61946 | Both judged the material CGI. The new terrain and atmosphere helped the aerials. Both still saw a frozen arm at 2.04–3.36s, abrupt grass margins at 10.45s and too little rain disturbance from 7.81s. At 25.14s the glass, radio wear and key reflections stood up better than the wide shots. | Re-rendered the family and a standing spectator, changed car profiles and parking, replaced the orchard floor with layered turf and soil, added scattered surface impacts in three depth bands and reduced the streak brightness. |
| First delivery check, seeds 194315 and 97278 | Two more reviewers saw stiff arm pivots around 2.11s. One saw a splash without a stroke at 6.62s. They agreed on the aerial depth and radio wear. | Reposed the adults with hands lowered and separate head and torso beats. Animated the closest swimmer ducking under. Repositioned the splash on the swimmer. |
| Final opening ten seconds, seeds 59244 and 94065 | Both still identified stylized CGI. At 2.33s the tail lights repeated. At 3.60–4.89s shoulders and hips were stiff during the wave. The pool reflections worked, but the swimmers’ propulsion and sparse weeds remained apparent at 5.21–6.46s and 9.60s. | The rigs use posed joints, a small set of cars and limited regional animation. A new performance capture, more period vehicles and coupled swimmer and water animation would address the next limits. |

## Verification and limits

The 34-second in-game picture is 8,314,955 bytes. The screening file is 37.000 seconds with 888 decoded frames and synchronized stereo audio. Neither encode contains adjacent pixel-identical frames. At 30 seconds the reflected window is warm and the actual pane is cold. At 33.58 seconds both are cold. The game’s original engine starter fires only once. There is no recorded dialogue yet.

The production smoke run on software WebGPU tested ordinary and returning launches, skip at the quay, natural completion and throttle response. The live camera returned at 850 rpm in third person with no recovery. This run preceded the final regional retakes. The same player was then retested with the revised media in Chromium. The review movie uses offline readbacks for that final move. No live GPU frame rate is implied.

The opening uses the available CPU render budget, archived 960 × 540 Cycles flight exposures, post-rendered water effects and regional animation. A mixed-resolution screening cannot establish native 4K detail. The two different versions of the observatory share a visual language but their exterior details differ. A single foreground wind pose supplies occlusion for the replacement ridge and can leave slight tree-edge differences.

The reference standard remains location photography. The repeat checks measure timing, not realism. The largest remaining constraints are background performances, re-used period sedans, close terrain detail and the difference between the offline camera and the real-time renderer.
