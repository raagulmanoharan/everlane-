# Connected roads and deserted research sectors

The visual reference is [connected-destinations-reference.png](../../public/review/connected-destinations-reference.png), generated and inspected before the new road and architecture work. Original: `generated_images/exec-5b7e2c34-8f30-46b0-b42d-f913140e0a3a.png`. It is an ImageGen concept, not gameplay.

The user asked for proper highway branches into magnificent, believable abandoned campuses, with normal paved vehicle circulation and interesting details to appreciate from the car. Personnel stairs, narrow piers, pools, telescope equipment and machinery are scenery outside the driving corridors. There are no inhabitants, animals, voices, active experiments or jump scares.

## Road language

Destination roads share the existing weather-responsive highway asphalt, road markings and grounded shoulders. The North Meridian branch crosses a real lower road on a separately collidable, supported deck. Main approaches, campus streets, photographic pull-offs and outbound roads come from the same sampled route network. Layout version 4 preserves stable destination identities while updating their entrances and directions.

Roads grade corridors and actual building foundations rather than levelling the entire reserved campus rectangle. Large architecture has extent-aware residency independent of its centre terrain tile; existing practical-light pools consume its fixture descriptions. Bridge decks remain independent of terrain and the lower road.

Highway walls, rails and edge paint open across the entire paved departure and merge taper. Town poles, parking meters and frontage paving respect the same authored-road reserve in rendering and collision. Existing ordinary building compounds are admitted using their transformed collider extents, including long campus fences well away from the small building model's origin.

## Architecture and details

- **North Meridian:** retained masonry observatory and dome; a real double-portal instrumentation hall, overhead crane, vacuum chamber with flanges and feed lines, control racks, cable trays, upper service gallery, instrument court and a separate exit. The auxiliary tower is grounded by a complete supporting shaft.
- **Hollow Relay:** substantial assembly/process hall, dormant test vessel, pipework, equipment cabinets and a broad experimental-sector street.
- **Stillwater:** a vehicle-rated pump maintenance bay and coherent waterworks equipment, with pedestrian infrastructure protected at the reservoir edge.
- **Last Mile:** tall asymmetric concrete survey pylons, open colonnade and a valley court. Personnel stairs sit beside the vehicle route.
- **Other sites:** internal streets and deliberately placed maintenance, transport, water, projection or specimen details preserve each site's identity. Photograph bays sit off the through lane.

Conventional doors, stairs, railings and the production car supply human scale. New halls are architectural shells with open portals and actual structural collision boundaries. Equipment occupies coherent side banks, not the lane. Dark inner roof and recess surfaces and restrained amber practicals provide interior depth within the existing lighting system.

## Reuse and provenance

Existing Building Tools near/far GLBs supply detailed records, office, service and estate annexes through `world.buildingKit.landmarks.cloneAsset()`. Their buffers and palette remain shared. All eight files were checked against `public/assets/landmarks/manifest.json` SHA-256 entries. Upstream: `ranjian0/building_tools`, commit `0216534645b15b3f8aac0bd1d7e6674e2972b9b3`; MIT, Copyright 2019 Ian Karanja. See [LANDMARKS.md](LANDMARKS.md) and the adjacent asset license.

The research machinery, hall shells and sanctuary details are new procedural geometry guided by the concept. They use existing material families. No new external industrial model or runtime road-generation dependency was admitted. The optional Game Development Studio CLI was unavailable, so its canonical workflow for admitting additional external model packages was not used.

Review actual gameplay captures separately from this concept. Geometry, physical driving, browser rendering and hardware frame rate are separate forms of evidence; software captures do not establish hardware FPS parity.
