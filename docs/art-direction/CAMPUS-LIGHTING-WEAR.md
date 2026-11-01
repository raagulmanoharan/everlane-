# Campus lamps and weathered materials

The user asked for many more lights and lamps like the original misty, warm-lit reference, and substantial wear instead of polished surfaces. The [lighting and wear concept](../../public/review/campus-lighting-wear-reference.png) was generated and inspected before this pass. Original: `exec-88d6ab24-cb7c-475a-9a42-90fa76e0cd10.png`. It is an ImageGen concept, not gameplay.

The final lighting direction uses red artificial light with cool contrast supplied by the natural night sky. Blue lamps are excluded. The existing [campus gate concept](../../public/review/campus-reference.jpg) and the initial industrial lighting/wear concept were inspected before authoring the new restrictive access geometry. The [updated access and red-light concept](../../public/review/campus-restricted-lighting-reference.png), original `exec-967e0dcd-5d93-407b-85fc-21bb8c7409f2.png`, records the combined direction and was also inspected before completing the access work. All reference images are concepts, not gameplay.

## Light rhythm and scale

Campus streets gain aged metal poles with downward-facing amber apertures. Open-ended instrumentation halls have repeated suspended work lights, two rows of caged bulkheads and fittings on both portals. Lower facade lamps, sanctuary base washers and colonnade fittings provide warm reference points at human scale. The research installations remain deserted; none of the lamps implies inhabitants or active experiments.

Research halls use red work/safety lighting along an equipment bank and dim warm task lights along the other. Selected external research facades, portal rows and sanctuary fittings carry the red-light treatment. Ordinary campus road lamps provide warm wayfinding between sectors. Unlit architecture retains natural cold night ambient; no blue/cyan practical sources are introduced. Existing campus accent lenses are warmed as well. Actual selected red spots and low wall spill cast color onto surfaces; luminous lens geometry alone is not evidence of illumination.

`src/campus-lighting-details.js` batches fittings into the existing concrete, metal, dark and amber material groups. Fixture descriptions enter the existing practical-light selection, with nearby lamps receiving actual spot illumination. The production pools remain twelve local lights: four practical spots, two frontage/bounce spots, four point spills and two beacon spots. Repeated distant apertures remain visible without allocating a light per fitting. No new shadow maps, rendering passes, texture families or probe bakes are added.

Street poles are kept off the swept vehicle routes and outside building solids. The new poles have narrow physical colliders. Personnel stairs, equipment and the clear hall lanes retain their existing arrangement.

## Restricted access

Security fencing, guardrails and covered entry lanes define controlled approaches. Main gate wings remain parked fully open beside the vehicle corridor; maintenance gates and secondary approaches read as closed. Fence runs are clipped around the actual road network. Shared collision bands protect the boundary without creating a body for every wire or post. The original paved through-routes and separate exits remain available.

## Material age

`src/authored-material-weathering.js` treats the existing mapped campus materials, which skip the shared untextured material-patina path. Site-local metre coordinates make aging stable across streaming, translated instances and site rotations. Low-frequency staining, narrow gravity-aligned runoff, dark damp lower walls, chalk and filtered aggregate break the clean concrete surfaces. Painted equipment gains faded/chipped areas and oxidized dielectric patches; higher roughness and shallow filtered normal relief reduce smooth metal highlights.

The treatment reuses the existing stone albedo/bump samples and the shared wetness uniform. It adds no texture reads or allocations. Snow still covers exposed upward-facing surfaces after the weathered color and roughness are applied. Per-profile shader keys prevent concrete, metal and painted finishes from accidentally sharing different shader programs. Shared pavement keeps its existing aggregate, wetness and irregular-puddle response.

## Actual review

The [new gameplay comparison](../../public/review/campus-lighting-wear.html) and [PDF](../reviews/campus-lighting-wear-before-after.pdf) cover six overcast-day and five foggy-night pairs, including the covered approach. All are actual production cockpit/chase captures; the concepts are displayed separately. The earlier connected-road review remains an unchanged historical record.

Capture placement settles the real car but does not prove continuous driving. Geometry, collision and lighting checks provide separate evidence. Chromium/SwiftShader render counts and captures do not establish hardware FPS parity. See [the QA record](../qa/CAMPUS-LIGHTING-WEAR.md) for source digests, commands and limits.
