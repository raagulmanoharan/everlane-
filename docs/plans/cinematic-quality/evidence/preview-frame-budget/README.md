# Preview rendering regression — 8 December 2026

Baseline: `fd8049d67a3eb2d5ee11d807ad201787da5f0583`, the June A preview.
User reported severe lag and pixelation. This repair preserves the existing
resolution floors, scene tiers, foliage, weather, voice and driving controls.

## Demonstrated defects and repairs

1. **Shadow reuse missed the sun.** The cockpit loads concurrently with the
   county. Its mirror scheduler enumerated lights at construction, before
   `Environment` created the sun. Discover the fixed light pool once at the
   first rendered frame, after initialization. No per-frame scene discovery.
   Native cockpit evidence: three shadow submissions become one; main and
   both visible mirrors still render. The current-frame shadow is never reused
   across frames. Manual updates, different caster layers, errors, third-person
   and standalone photo rendering retain their existing ownership.
2. **Intermediate images ignored their resolution budget.** Three r187's
   `RTTNode.setSize()` does not disable automatic resizing. Constructing the
   display/FXAA targets with null dimensions caused both to expand to canvas
   resolution during rendering. This performed premature bilinear enlargement
   before FXAA and fed FSR an already-enlarged input. Explicit constructor sizes
   let the application's resize path own those targets. FXAA now operates on
   scene pixels, then FSR reconstructs once to presentation resolution.

## Fresh evidence

See [validation.json](validation.json). Actual full-game native cockpit at
Return Crossing, fixed nonwinter dusk/rain, 960×540/DPR 1:

| Initial frame | Before | Shadow repair |
|---|---:|---:|
| Submitted triangles, all views/passes | 4,307,724 | 3,680,292 |
| Draw calls | 631 | 547 |
| Sun shadow passes | 3 | 1 |
| Scene resolution | 960×540 | 960×540 |

That is 14.6% fewer submitted triangles and 13.3% fewer draw calls in this
captured frame. [Before](baseline.png) and [after](shadow-fix.png) are actual
gameplay target readbacks and are byte-identical. They demonstrate preserved
appearance, not an art improvement. Two ordinary keyboard/RAF frame targets
passed without recorded application/asset errors; this is not a complete drive.

The native presentation diagnostic uses primitives, not gameplay. With a
720×405 scene and 960×540 output, display and FXAA previously rendered at
960×540; both now stay 720×405 **after native rendering**. This removes 43.75%
of those two passes' pixels without lowering scene or output resolution. Native
and photo captures are pixel-identical to baseline. Returning from photo mode
restores the correct intermediate sizes. The diagnostic now rejects any
intermediate that escapes the scene pixel budget after rendering.

All 18 native shadow ownership cases passed, including deliberate errors,
different caster layers, manual shadows, third-person and standalone photos.
Targeted postprocessing, mirror reuse, adaptive resolution/foliage, photography,
camera transitions and June voice/cache tests passed. Production game build
passed. June A's 44 audio files remain unchanged.

## Limits and remaining work

This environment uses SwiftShader. Counts and readbacks are valid; its timings
cannot qualify desktop hardware FPS, sustained driving or a universal smoothness
claim. These are two verified rendering defects, not proof that all sources of
lag or pixelation are resolved. Foliage's screen-space LOD stippling remains
visible in the capture and has not been changed speculatively. Ground-cover
geometry and mountain meshes are still substantial work in each mirror view.
Those are measured follow-up targets, not completed optimizations.

Raw local runs: `artifacts/preview-frame-budget/` (ignored). No production merge
or production promotion is part of this preview repair.
