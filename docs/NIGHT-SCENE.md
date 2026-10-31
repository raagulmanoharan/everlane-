# After-dark atmosphere

Use `/?mood=night` to start a normal procedural drive at approximately 22:05 with overcast skies, wet roads and mist. No QA mode or menu is required. Existing routes, random world seeds and time/weather evolution remain active; the normal launch is unchanged.

Night lighting keeps a cool ambient floor for nearby geometry, retains structured cloud layers, adds a cloud-filtered lunar haze, increases highlight bloom and thickens the existing height-dependent fog. Fog density now damps over time instead of snapping when a snow region changes. The single sky-reflection bake stays neutral so a night launch can progress toward daylight without a daytime rebake.

A fixed pair of unshadowed spotlights illuminates the nearest commercial/civic frontage. Light count and shader variants remain bounded while chunks stream. Signs retain emissive materials and red/cyan localized halos; halo fog now uses a world-position reconstruction valid for both sprites and instanced geometry. Mobile keeps its single combined atmosphere pass; desktop keeps HDR bloom. No AO or new shadow maps were added. The grass library’s minimum-light floor follows daylight, preventing luminous verges after dark.

Validation: night start, readable lighting targets, stronger night mist/bloom, continuous sunset, bounded light count, disposal and fog-coordinate reconstruction; existing postprocessing, settlement and 100 km climate tests. Four local browser captures cover mobile diner/village/cockpit and desktop diner. Software WebGL is not a phone performance benchmark.
