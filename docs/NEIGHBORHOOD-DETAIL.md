# Domestic variation and street wear

Property history now drives landscaping instead of a universal fenced play yard. Five histories (cultivated, overgrown, patchwork, open lawn and gravel court) combine with five boundary treatments and four path finishes. Row-house owners choose garden treatments and path finishes independently. Low walls, timber, broken fencing, hedges and open boundaries leave different gaps. Apartment/condo heights range from two to four storeys where appropriate; detached widths vary inside the existing safe parcels.

Play equipment appears on only some properties and can be a swing, sandbox or both. Kitchen beds, open space, stored timber, refuse bins, household litter and occasional pools provide other uses. Front planting avoids entrances and driveways. Irregular shrub/fern clusters and yard trees replace evenly spaced bushes; trees use the existing botanical assets, stable IDs, wind and LOD pools. Their trunks have collision boxes. Copying the terrain tree list before adding domestic trees prevents cached descriptors accumulating duplicates on reload.

Soil, mud, gravel and mulch patches use deterministic irregular boundaries, shared textures and feathered edges. Slab paths have seams; neighboring row-house paths can use different materials. The first visual pass exposed overly black, hard-edged ground marks, corrected before release. Street accumulation is concentrated near gutters, drains and access points, with small papers/bags, patched paving and facade service clutter.

Existing town poles carry additional sagging communications lines. Junction boxes, cable coils and service drops connect to real nearby same-side building facades; rural village poles avoid duplicate town lamp poles. The original rural transmission spans remain. Details are static geometry merged by shared material, not individual animated objects.

One property recipe owns boundaries and gardens: the superseded universal fence/terrace/row-bed construction was deleted. Forty seeds produced byte-identical property descriptors before and after that cleanup. The last screenshot candidate and cleaned release differ only by that verified dead construction removal.

Validation covers 369 seeded properties (all histories/boundaries/surfaces, 134 mixed row-house treatments, 337 planned trees, 44 play yards), a separate 273-property geometry/collider sample, 225 settlement lots, stable district regeneration and vehicle controls. The sampled residential maximum is 13 material batches and 5,144 triangles before shared planting. Street geometry tests exercised 13 connected service drops. Seven scene captures and a final street smoke check use software WebGL; they are not physical-phone FPS measurements.

The compressed JavaScript increase over the mirror release is approximately 4.7 KB. No new runtime dependency, downloaded tree model or texture pack was introduced. Buildings remain exterior shells; household details are environmental dressing.
