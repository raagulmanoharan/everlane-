# V7 passenger grips during the interview

The adjustment in `wardrobe.js` changes only V7 full lifts, with no extra model, draw, sound, timer or saved field. Each movement happens once in the existing three seconds of silence. The left hand stays in its fitted pose. The right hand finishes in a different pose and stays there. Seconds are relative to lift acceptance, including the door shot. A change to the recorded lengths or caption layout would require checking these marks again.

| Rider | Pause in the score | Action | Suggested view times |
|---|---|---|---|
| Clara | 47.95–50.95 s into the interview, after Clara-full-09 | Shoulder rises with the laugh, then fingers loosen and travel along the tilted tin from 48.43 to 49.42. Shoulder settles by 49.67. | 47.9, 48.3, 48.9, 49.7 |
| Arthur | 54.87–57.87 s into the interview, after Arthur-full-08 | Draws the hand back over the parcel from 55.35 to 56.82. Elbow and shoulder settle by 57.46. | 55.0, 56.1, 57.5 |

## Contact check

The [offline probe](grip-samples.txt) uses the existing geometry probes with the isolated source, real desktop and phone passenger GLBs, uploaded sedan, V7 props and belt. Bitmap decoding is stubbed. Each rider and tier had 37 samples at 100 ms intervals, with 10 denser samples at 4 mm spacing along triangle surfaces. The two tiers agree to the shown precision. All measurements are approximate millimetres.

| Measure | Clara | Arthur |
|---|---:|---:|
| Right wrist displacement | 40.13 | 31.42 |
| Distal middle finger displacement | 31.91 | 31.42 |
| Left wrist drift against object | <0.01 | <0.01 |
| Largest gap between nearest right-hand vertex and main prop | 0.53 | 4.26 |
| Right hand to prop, final position | 0.02 | 0.19 |
| Smallest gap to label or twine | 50.06 | 0.66 |
| Belt to prop, closest | 33.70 | 79.74 |

The initial pose retains two small contacts measured before the gesture. Clara's little finger grazes her trousers by 1.09 mm and Arthur's hand grazes the paper by 0.54 mm. Neither contact remains at the end of the movement. The probes use a cylindrical or rounded-box approximation for the main shapes and separate boxes for twine and label. They cannot establish continuous clearance or camera readability. See `result.txt`.

## Save and restore

[The reload test](../../../../tests/story-v7-grip.mjs) uses the V7 timeline, createLifts, actual character loading from local files, and the save reader. Clara in B1 on desktop and Arthur in B3 on phone each resumed partway through the movement. For the two wrists and right distal thumb, middle and little finger joints, maximum position error against uninterrupted play was below 0.001 mm. No further shift was measured between the end of the movement and 105 seconds into the interview. See `reload-mid.txt`. The headless checks do not measure texture appearance, browser motion, GPU load or subjective response.
