# A drive and a crash on Crosstown

[Listen to the 12-second driving test](https://raw.githubusercontent.com/raagulmanoharan/everlane-/0cb26b0a40aa3bc2214bfe04c2958b121580da76/docs/art-direction/crosstown/drive/crash/collision.mp3) · [Compare free vehicle systems and download the Unreal test course](../trial/README.md)

The first two pictures show the browser game at the same point on Alder Avenue at 60.5 km/h. Press **C** to switch. The chase camera uses a maath angular spring, follows some of the travel direction during a slide and keeps a full orbit radius through a spin. The 76° cockpit view shows the wheel, hands and instruments. Measured acceleration in Jolt moves the viewpoint up to 3.5 cm under braking and 1.8 cm sideways. Steering at rest produces no lean.

![Chase view on Alder Avenue](chase.png)

![Driver view on the same frame](cockpit.png)

## The front-left strike

A repeatable test aims the car at an existing street tree and steps the production solver. At a closing speed of 66.3 km/h the left lamp went out, the glass cracked and 12 pieces broke loose. The engine lost power but the car could still drive. These WebGPU images show the result from a test inspection camera and the normal driver’s seat. The [visual study](study.webp) is a separate generated concept.

![Left-front damage after contacting a trunk](impact.png)

![The fractured glass from the driver's seat](driver.png)

The impact location comes from Jolt’s contact points. Closing speed and leverage determine the estimated severity. The main collision shape stays rigid. Local mesh deformation persists across camera switches and automatic recovery. Hard hits can disable a light, break glass, leave a steering pull, cut power or wreck the car. Up to 20 pieces of trim and glass can bounce against the road and stationary scenery. They retire after 18 seconds. **R** repairs the car and returns it to a safe spot.

## What to listen for

The recording uses the browser audio mix and five controlled driving tests on a flat surface. Times mark the start of each manoeuvre.

| Time | Test |
| --- | --- |
| 0.00 s | Handbrake turn. Rear slip and tyre load control the recorded squeal. |
| 2.70 s | A glancing hit on a metal rail followed by a scrape. |
| 4.55 s | Light knock against concrete. |
| 6.75 s | Hard impact against wood. |
| 9.23 s | Full frontal impact. The engine cuts out. |

The ten [CC0 impact and scrape recordings](../../../../../public/assets/impacts/credits.json) total 111,768 bytes. The impact mixer limits simultaneous one-shots to six. A missing sample falls back to the existing AudioWorklet. No audio or vehicle asset from a commercial demo is bundled.

## Repeat the checks

- `node tests/crash-damage.mjs` checks seven collision cases, asset integrity, repair, damaged lights, deformed vertices, debris cleanup and the difference between asphalt and loose terrain. [Results](results.json)
- `node tests/driving-cameras.mjs` checks occlusion, a half-turn, slide tracking, reverse, braking, pause and airborne behavior.
- `node tests/crash-audio.cjs` records the actual mixer with Jolt in Chromium and checks for duplicate hits, silent samples, clipping and pause behavior. [Mixer readings](audio.json)
- `node tools/evaluate-view.cjs tracking` captures a fixed run in both views. [View measurements](framing.json)
- `node tools/evaluate-view.cjs contact-final --crash` captures the street impact. [Contact data](shot.json)

The browser checks require Playwright and Chromium. The game runs on Three.js WebGPU. These captures used software rendering, so there is no hardware frame-rate claim. At the same speed and location, the chase frame drew 608 calls and 1.73 million triangles. The cockpit frame drew 918 calls and 3.03 million triangles including additional passes. That extra work matters before adding a heavier player car.
