# V7 passenger contact check

Working tree on feat/elsewhere-v7, base 40b36c2. Changes in src/narrative/passenger-encounter.js and src/narrative/v7/wardrobe.js. Arthur holds the twine until the parcel reaches his knees. Clara cups the rim with her near hand. Her settled wrist is 75 mm lower, and the near elbows differ by 72 mm in one matched frame.

A headless Node probe loaded the actual desktop and phone GLBs, the car and the V7 encounter with stub bitmap decoding and a flat stop. Both tiers gave identical results. The probe sampled skinned vertices against the main rounded box or cylinder every 20 ms for the 2.2 s belt action. It then sampled 32 seated poses at 200 ms intervals with changing gaze, speech, steering and braking. Distances are approximate millimetres.

| Check | Arthur | Clara |
|---|---:|---:|
| Greatest sampled hand intrusion during the belt action | 0.54 | 0.37 |
| Closest belt vertex to the prop | 46.28 | 5.14 |
| Closest drawing hand to the prop during the held grip | 3.28 | 4.23 |
| Largest middle finger joint to tongue centre distance during the held grip | 32.03 | 32.03 |
| Wrist drift relative to the prop during the seated samples | <0.01 | <0.01 |

At the click a denser triangle sample put each prop within about 1 mm of each trouser leg. The prior parcel swallowed the far thumb by about 46 mm. Lifting Clara’s returning wrist took a 10 mm trouser intersection at 2.06 s after the belt action began to 13 mm clearance.

The early door handover is still approximate. Clara’s fingers can intersect the upright tin by about 23 mm before the seated grip forms. Sampled tin to cloth overlap reached 5 mm during entry and about 3 mm seated. One settled little finger sample grazed the trousers by about 1 mm. The check does not certify continuous collision clearance, camera readability, GPU performance or a human viewing. No new models, draws, texture loads or changes to belt timing.
