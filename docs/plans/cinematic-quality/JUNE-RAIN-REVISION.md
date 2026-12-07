# June and rain revision

User review after implementation `9a555be` and evidence `4303d40`: the rain
looks drawn-on; replace the static covered June with a free realistic rigged
human holding an umbrella and asking for a lift. Add AI. The user confirmed local NPC behaviour **plus open-ended conversation**.
Implement bounded server-side AI text dialogue alongside the existing story.
No microphone capture; graceful unavailable state without affecting driving.

## Order and acceptance

1. Preserve the preceding tested revision and native captures. No merge/deploy.
2. Produce an ImageGen reference before new visual authoring. Reference:
   `exec-ece82c00-6852-4b46-8368-c4b095de13e3.png`; explicitly concept, not gameplay.
3. Verify a pinned free source and create a sealed runtime package. Selected
   Microsoft Rocketbox Female_Adult_07 at
   `0943055db6ec570bcef9f2c8b41c9e5467c808f9`, MIT. The official catalogue and
   character preview were inspected. Preserve human face, garment textures,
   normal detail and articulated skeleton; fit an umbrella grip and restrained
   hitchhiking gesture. Target <12k triangles, <6 MiB runtime model (raised from 5 MiB for 24 Hz source motion), one character.
   The game-dev CLI is unavailable here. Use the repository's closed-roster,
   source-digest and explicit asset-test workflow rather than loose downloads.
   Source downloads stay in staging. User explicitly requested finding and using
   the free model; no additional admission approval is required.
4. Local bounded behaviour: idle, notice, hail and acknowledge; react to distance,
   approach and the stopped car. Preserve supported placement, safe driving
   clearance, story IDs, shared audio and existing saves; retain June as a seated passenger after pickup. Pose
   updates pause with gameplay and stop outside the useful viewing range.
5. Replace uniform one-pixel rain lines with soft, tapered GPU drop ribbons with
   varied widths, speeds and exposure lengths. Keep one draw, 2,400 drops,
   immutable buffers, world-relative motion and gradual weather transitions.
   Keep wet surfaces, shelter/splash checks, quiet audio and sparse thunder.
6. Validate rig, umbrella grip, bounds, budgets, behaviour and lifecycle. Compile
   the native WebGPU material and inspect motion and actual gameplay. Compare
   fixed-camera before/after rain. Report any failed visual acceptance honestly.

## Research

- https://github.com/microsoft/Microsoft-Rocketbox — 115 rigged human avatars,
  low-polygon meshes, compatible animations; official MIT license verified.
- `Docs/all.pdf` and `Assets/Avatars/Adults/Female_Adult_07/Female_Adult_07.png`
  inspected from the pinned revision before selecting this character.
- Existing rain uses unfiltered hardware LineSegments: constant screen width,
  nearly equal streak lengths and brightness. The replacement should represent
  a short exposure of world-space falling drops, not a static screen overlay.

The preceding 178-check result applies to `9a555be`, not this new revision.

## Expanded boarding requirement

The user subsequently requested natural living motion and a complete Blender-
authored sequence: fold umbrella, approach car, open rear passenger door, enter
and remain seated in the back. The static hide-on-pickup draft is not acceptance.
Inspect the actual supplied sedan, preserve closed-car appearance, and fit the
animation to its real rear seat, door hinge and opening. Source-compatible MIT
Rocketbox umbrella/idle/walking clips have been located; use their body motion
as a base and author grip/folding/boarding contact in Blender. Validate feet,
hand contact, head/roof clearance, clipping, pause/cancel and both arrival poses.
The original uploaded car remains the source of the car geometry and materials.

## Natural motion and voice follow-up — 7 December

User rejected the artificial movement and temporary voice. Use free, local tools:
Rocketbox-compatible side-entry sit, walk, umbrella and chair motion; Blender
retargeting/contact IK; Kokoro stock low-register neural speech; Rhubarb offline
phoneme timing. No paid model generation or new browser inference dependency.
Retain the original character rig/skin bind, original car triangles/materials,
closed-car appearance, story IDs, optional encounter flag and shared audio bus.

Implemented: complete physical pickup, slower start/stop matched to the walking
cycle, source joint timing during entry, per-foot sill placement and ankle
orientation, restrained blinks/gaze, real folding fabric/ribs, visible seated
passenger, six new voice clips with phoneme-timed facial bones. Rain uses varied
soft exposure ribbons, one draw and static buffers. Validation and remaining
limits: [evidence report](evidence/june-rain-revision/README.md).

The external AI conversation endpoint is implemented and locally tested with a
mock provider. No AI Gateway credential is present, so no live conversation or
provider spend was tested. Set the server-only variables in `.env.example` and
a project/key hard spending limit before enabling a public service. The in-memory
rate limit is per server instance; it is not a global spend cap.

## Glasses and occupant posture follow-up

User requested Marla Singer-style dark glasses and more natural hands/legs for
both the driver and June. The generated reference precedes the new head-rigged
oval frames. Preserve June's face, outfit and the driver's covered identity.
Fit hips to the actual cushions, soles to the measured 0.327 m cabin floor,
wrists/fingers to the original wheel, and June's hands over her lap. Rocketbox's
thighs are parented to Spine: torso recline must preserve the hip matrices before
leg IK, otherwise the feet lift after solving. Validate the actual skin, not
only ankle joints or a generic world-ground envelope. Use matched native WebGPU
cutaways plus the native cockpit, then rerun entry roof/handle checks and motion.
Keep exact-angle driver pose caching; no per-frame cloth or accessory simulation.
