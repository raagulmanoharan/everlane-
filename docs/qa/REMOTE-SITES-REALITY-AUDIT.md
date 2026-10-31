# Remote destinations: reality audit

Reviewed 31 October 2026 against the ImageGen concept in `docs/art-direction/REMOTE-DESTINATIONS-CONCEPT.png` and actual WebGL gameplay captures. The concept is a design reference, not gameplay evidence.

**Result: scoped visual pass.** The ten remote destinations read as distinct institutional or public places reached by service drives. No blocking terrain, access, foundation or sign-placement defect remains in the views inspected after the corrections below. This is not a claim that every seed, angle or weather condition has been visually inspected.

## Actual views inspected

The revised ten-destination arrival set is in `public/review/survey-*.jpg`: keeper pier, observatory, overlook, reservoir steps, orchard screen, departure court, relay garden, lido, crossing and conservatory. These captures show varied silhouettes, facade entrances and open courts in the shared misty world. Earlier fog-obscured captures and isolated model renders were not used to approve final terrain integration.

Additional evidence closes specific issues:

| Gameplay capture | What was checked |
| --- | --- |
| `public/review/survey-waterfront.jpg` | Lighthouse, offshore pier and intervening water are visible from an accessible dry land terrace. The car remains behind the waterfront stop. |
| `public/review/survey-access-road.jpg` | Winding observatory access stays on the developed ground; grass clears the pavement and the inspected bend does not cut through terrain. |
| `public/review/survey-departure_court.jpg` | Final 09:55 UTC capture: canopy braces attach to actual columns. |
| `public/review/survey-echo_underpass.jpg` | Final 09:55 UTC capture: branching supports meet columns rather than hanging unsupported. |
| `public/review/survey-reservoir-water.jpg` | Final 09:57 UTC capture: gauge-house platform, tower and arch feet extend into the basin. The earlier air gap above the water is removed. |
| `public/review/survey-billboard.jpg` | Final 09:58 UTC capture: the graphic and “RESERVED FOR TOMORROW” headline face approaching traffic and remain unobstructed from the actual highway shoulder. Both support feet meet the terrain; the destination is not beside the clue. |

## Corrections driven by the audit

- **Terrain:** The original long perpendicular offsets forced several campuses into mountain ridges and produced deep excavations. Placement now separates net setback from winding drive length, evaluates a full campus grid and curved lane, rejects water conflicts, prioritizes worst earthwork and widens terrain transitions. The inspected observatory still requires roughly 44 m of adjustment in this seed; its developed slope does not cut through the visible entrance or facade.
- **Access and clues:** Advertisements originally faced away from incoming traffic, trail plates faced across their drives, and left-side entrances showed the wrong arrow. Those orientations were corrected. Remote hosts are separated, map stops have gravel pull-offs and barrier openings, billboard feet conform independently to ground, and a bounded incoming-road sightline clears trees that previously concealed the artwork.
- **Structures and water:** Terminal/crossing braces now join real columns. Reservoir supports now continue below the water into the basin bed. The lighthouse has a distinct offshore setting and a usable land viewpoint rather than simply standing in its roadside court.
- **Atmosphere:** The original fixed veil concealed the landmarks at their intended viewing distances. The revised continuous campus transition makes their architecture legible while retaining a dense outer streaming veil. It uses the game atmosphere, not a screenshot-only clear-weather override.

## Verification limits

The capture logs report no browser errors and successful shared-entrance/pause checks. The supplementary views retained 81 resident terrain chunks. Deterministic multi-seed placement, water/clearance checks and physical driving tests are recorded separately in `docs/qa/REMOTE-SITES.md` and the corresponding artifacts; still images alone cannot establish those properties.

These captures use Chromium with software WebGL (SwiftShader), so they establish visual correctness and bounded residency, **not desktop GPU frame rate or hitch-free performance**. Water shading remains restrained, distant mountain forms remain stylized, and mist reduces the billboard's small-print contrast. Fine surface realism is not equivalent to the supplied photographic references. Those limits do not conceal an unresolved foundation or access blocker in this reviewed set.
