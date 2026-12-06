# Art-locked rendering and stream work

Performance-only candidate based on production c237fe6. It doesn't include the Lantern Coast opening change. No road, world, palette, sky, fog, grass placement, material, quality preset, weather timing or shader changes.

- Stagger major scene publications: near terrain, distant terrain replacements, authored sites and scanned props get one slot per normal world update. The old background remains in place until its replacement can be admitted. A staged obsolete result is disposed.
- Change tree membership from entering and leaving tiles rather than scanning the retained reserve after every terrain chunk. Existing tree objects, genomes, worker admission order, reference counts and reveal states are preserved.
- Upload changed parts of weather vertex buffers only. All edits retain explicit attribute versions. Overlapping writes accumulate correctly when an effect is temporarily out of view. This doesn't change amount, opacity, motion, draw ranges, weather transitions or the main render pipeline.

## Acceptance evidence

- The production weather fixture, through Three's real WebGPU attribute manager and byte writer with a recorded queue, produced byte-identical shader inputs for every compared sample. In one established rain-splash update the write fell from 16,128 to 896 bytes. In the example prior-to-rain update it fell from 3,072 to 48 bytes. A repeated view of a settled lightning bolt writes zero rather than 2,304 bytes. Snow's changed positions still upload in full. These counts describe weather buffers, not whole-frame memory or GPU time.
- With 3,840 resident roots and 40 trees replaced, the fixture processes 120 identity lookups instead of 7,680 for a full rebuild of membership, preserving exact tree plans and existing resident objects. This is a work census, not an FPS benchmark.
- Admission, deferred ownership, coherent background mask, preloading, stale cleanup and adaptive budget tests passed.

Before promotion: repeat a cold and a warm drive in the hardware browser that showed the hitch. Compare frame-time tails around scenery arrival and remaining first-use allocations, and ensure visual continuity. Do not claim the hardware hitch solved from synthetic work counts or software WebGPU.
