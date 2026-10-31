# Requested browser-game references

The three repositories serve different roles. The current project should use reusable components while keeping the enclosed Jeep, coherent materials and procedural route intact.

| Reference | Verified license and role | Suitable use here |
| --- | --- | --- |
| [EZ-Tree](https://github.com/dgreenheck/ez-tree) | MIT procedural tree generator; its library can generate trees and its app exports GLB/PNG | Already used to generate the two current oak GLBs and matching distant impostor. Reuse the finite generated asset set with seeded placement and instancing. |
| [HexGL](https://github.com/BKcore/HexGL) | A complete futuristic racing game, not a modern drop-in terrain library. Root MIT license applies except where a file specifies another license. | Its MIT buffered-audio manager is adapted in `src/vendor/hexgl-audio.js`; `src/drive-audio.js` uses it for enclosed-cabin engine, wind and rain loops. |
| [infinite-cars](https://github.com/takaneichinose/infinite-cars) | GPL-3.0 Phaser 2D pixel-art endless racing game, not the source of Slow Roads | Study its route-progress-triggered spawning and removal of passed objects. Its 2D renderer and assets do not meet this cockpit game's visual direction. No source from it has been imported. |

## Exact source inspection

Inspected repository revisions:

- EZ-Tree: `dcf309bd86bd521083d9c70f01f2de45fdc7c457`. The shipped tree asset provenance records the actual generation package as EZ-Tree 1.1.0, seeds 23399 and 3671. Those asset notes remain authoritative for the current GLBs.
- HexGL: `6addc95a2fce3bf05f4d751823cc054c61a16d68`.
- infinite-cars: `8b05f1d48595a1292f0dd6d0e0f55e8886347f35`.

HexGL's [README](https://github.com/BKcore/HexGL/blob/6addc95a2fce3bf05f4d751823cc054c61a16d68/README.md) expressly gives per-file terms precedence over its root MIT license. `bkcore/hexgl/CameraChase.js` and `ShipControls.js` still carry CC BY-NC 3.0 headers and use old Three.js APIs such as `subSelf` and `matrix.rotateAxis`; they should not be copied wholesale into this modern runtime. By contrast, [`bkcore/Audio.js`](https://github.com/BKcore/HexGL/blob/6addc95a2fce3bf05f4d751823cc054c61a16d68/bkcore/Audio.js) has no license override, and exposes reusable buffered playback, per-sound gain, looping and stop operations. Its eager audio-context creation, XHR and legacy fallbacks need modernization for mobile gesture policies and lifecycle cleanup.

The CoffeeScript GamepadController likewise has no license override and offers a small engine-independent gamepad input reader. It needs modern standard-mapping detection, dead zones, disconnection cleanup, analog trigger values and edge detection if adopted.

HexGL's [audio license manifest](https://github.com/BKcore/HexGL/blob/6addc95a2fce3bf05f4d751823cc054c61a16d68/audio/LICENSE) is separate: `wind.ogg` is CC BY 3.0 by kangaroovindaloo, edited by Licson, while other sounds have their own credits. No audio file is assumed MIT merely because the repository is MIT.

infinite-cars `GameScene.js` adds a row when the camera approaches the current map edge and creates/removes obstacles according to player-relative distance. Its `Methods.addMapRow` uses Phaser images and non-seeded random placement. This is a useful lifecycle comparison, but not a realistic terrain-generation solution or a replacement for deterministic 3D chunks.

## What Slow Roads actually teaches

[Anslo's author-written browser performance case study](https://web.dev/case-studies/slow-roads) describes generating the road ahead, concentrating high-resolution terrain around it, scheduling generation over time, recycling geometry, and avoiding per-frame allocations. Small procedural assets and layered shaders provide detail without large downloads. These are architecture decisions rather than a single library to install.

The [author's 2.0 technical discussion](https://www.reddit.com/r/threejs/comments/1iekc71/slow_roads_20_endless_procedurallygenerated/) adds tone mapping, embedded terrain detail levels, subtle ground Fresnel response, altitude-sensitive atmospheric haze, 3D trees with distant impostors, and grass shading aligned with the ground's variation. The [earlier technical overview](https://anslo.medium.com/slow-roads-tl-dr-a664ac6bce40) describes seeded noise, world-coordinate texture blending, slope-based cliffs and foliage shading.

Current Everwild already has a bounded near terrain set, coarse far terrain, merged building geometry, instanced EZ-Tree oaks, matching impostors, ground texture blending, fixed-step vehicle physics and weather-linked materials. This change adds a chunk planning queue that rebuilds when the camera crosses a chunk boundary, prioritizes the direction of travel, and builds at most two pending chunks per update. This reduces repeated planning allocations and distributes generation over frames. These implementation choices are our application of the author's techniques, not copies of Slow Roads code or assets.

## Concrete integrations and verification

EZ-Tree 1.1.0 is a pinned development dependency and `tools/generate-trees.cjs` provides a reproducible export path for the existing seed-based oak assets. Runtime rendering reuses those GLBs and matching impostors; generating complete new meshes every frame would be unnecessary overhead.

The HexGL adaptation retains buffered loop registration, playback, per-sound volume, stopping and removal. It replaces the old global namespace with an ES module, current AudioContext APIs, an injected destination, smoothed gain/playback rates and explicit cleanup. The exact source license and pinned provenance are preserved in `public/licenses/HexGL-Audio-LICENSE.txt`. No HexGL recording, futuristic model, noncommercial controller or legacy renderer was imported.

The driving audio controller creates its context only when `unlock()` is called by a user gesture. Three locally generated buffers provide a quiet harmonic engine, filtered wind and filtered liquid rain. Speed controls engine pitch and wind gain; weather controls rain, with snow excluded. These are synthesized ambience, not recordings of the Jeep. `pause()` suspends the context for hidden-page lifecycle handling; `dispose()` stops and disconnects sources. The controller exposes its state for diagnostics.

Verification covers deferred context creation, three reusable loops, speed response, liquid rain versus snow, repeat unlock, pause/resume and cleanup using a mocked AudioContext. A separate Chromium check uses real Web Audio without the game renderer: zero contexts before the click; running audio after the click; measured nonzero RMS 0.0142 and peak 0.0330 at 80 km/h in rain; a suspended context after pause; no page errors. These checks establish playback and lifecycle behavior, not subjective audio realism or physical-device speaker quality.
