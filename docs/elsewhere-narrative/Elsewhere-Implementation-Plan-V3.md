# ELSEWHERE — IMPLEMENTATION PLAN V3
## Exploration, progressive discovery and memory-based navigation

We have already started implementing the original Elsewhere narrative and its subsequent narrative refinements.

This is an incremental gameplay and exploration design update.

Do not restart development, discard completed work, duplicate existing systems or replace functioning architecture unnecessarily.

First inspect:

- The current implementation.
- The existing narrative director.
- The current progress tracker.
- The map and minimap architecture.
- Road graph and navigation implementation.
- Landmark discovery systems.
- Existing player-memory tracking.
- Current save and persistence architecture.
- Existing performance optimisations.
- The previous narrative implementation briefs.

Identify what already exists and integrate this revision into the current plan.

Use /plan and the established multi-agent workflow.

## 01. THE PROBLEM WE ARE SOLVING

Currently, the entire island is available to explore from the beginning.

The map reveals the road network and destinations, and the player can navigate directly to major locations.

This works for a free-driving simulator but undermines the mystery, curiosity and gradual discovery that the new narrative requires.

A player should not be able to open the map immediately, identify every interesting location and systematically visit them without experiencing any sense of discovery.

However, we must preserve the freedom to drive wherever the player wants.

The fundamental design principle is:

**RESTRICT INFORMATION BEFORE RESTRICTING MOVEMENT.**

The player is exploring a world reconstructed from somebody else's memories.

The map itself should reflect that.

The player gradually discovers the island through driving, observation, conversations and personal experience.

## 02. TWO GAME MODES

Introduce two distinct experiences that share the same underlying game systems.

### MODE A — ELSEWHERE

The intended narrative experience.

- Opening cinematic.
- Incomplete map.
- Progressive geographical discovery.
- Recalled locations.
- Hitchhiker encounters.
- Radio transmissions.
- Environmental inconsistencies.
- Memory deterioration.
- World reconstruction.
- The final passenger-window sequence.
- Persistent post-ending exploration.

### MODE B — FREE DRIVE

Preserve the existing driving experience.

- Fully revealed map.
- Existing destination navigation.
- All existing landmarks available.
- Existing relocation functionality where applicable.
- Existing weather and driving controls.
- No mandatory narrative progression.
- No forced cinematic.
- No narrative deterioration.
- Unrestricted exploration.

Both modes must share:

- The same county.
- The same road graph.
- The same terrain.
- The same world assets.
- The same vehicle.
- The same physics.
- The same renderer.
- The same optimisation systems.
- The same environmental audio foundation.

Do not create a second map, duplicate world data or maintain two separate game implementations.

The differences should be controlled through configuration, narrative state and presentation.

Keep mode selection minimal and consistent with the existing UI.

Suggested menu:

```text
ELSEWHERE

Continue
New Journey
Free Drive
Settings
```

Only display options that are relevant to the player's save state.

Do not create a cluttered game selection screen.

Provide independent save states.

Entering Free Drive must never advance, overwrite or reveal unexplored locations in the narrative save.

Returning to Elsewhere must restore the player's existing narrative journey.

Preserve existing player data when introducing the new system.

## 03. THE MAP AS A MEMORY

The map is no longer an omniscient representation of the island when playing Elsewhere.

It is a partial reconstruction of the world.

It should contain information from two sources:

1. June's existing memories.
2. The player's independently accumulated experiences.

These two sources should remain visually indistinguishable to the player during the early game.

Their distinction becomes important during the ending.

### INITIAL MAP STATE

When the player first opens the map:

- Show their approximate current location.
- Show nearby roads.
- Show the immediate geographical context.
- Show faint indications of nearby terrain.
- Show a limited portion of the coastline where appropriate.
- Keep distant geographical information incomplete.
- Hide undiscovered destination labels.
- Hide undiscovered landmark icons.
- Avoid revealing the complete shape of the road network.

The player should feel that there is significantly more to discover.

The map should feel like an incomplete cartographic memory.

Avoid:

- Large opaque black fog-of-war shapes.
- Hexagonal discovery tiles.
- Bright unlocked regions.
- Pulsating question marks.
- Floating mission icons.
- Animated reward effects.
- Region completion percentages.
- Discovery XP.
- Checklist-style landmark collections.

Use restrained, atmospheric visual treatment.

Consider:

- Faint road lines.
- Gradually emerging contour information.
- Softly fading geographical detail.
- Muted off-white cartographic typography.
- Subtle edge dissolution.
- Incomplete coastline silhouettes.
- A monochromatic or low-saturation palette.

Preserve the existing visual identity.

## 04. THREE TYPES OF DISCOVERY

Extend the current map and discovery system to support three sources of discovery.

### A. PHYSICAL DISCOVERY

The player independently encounters a location.

Examples:

- Seeing the observatory through the trees.
- Discovering the cinema from a side road.
- Driving past the swimming baths.
- Following a coastal road to the lighthouse.

The location becomes progressively identifiable.

Use appropriate discovery levels:

#### UNSEEN

The player has no knowledge of the location.

#### GLIMPSED

The player has seen the structure or geographical feature from a plausible distance.

An approximate landmark silhouette or subtle geographical indication may appear on the map.

Do not necessarily reveal its name.

#### IDENTIFIED

The player has approached close enough to recognise the location or encountered readable signage.

The landmark name becomes available.

#### VISITED

The player has physically entered the location's arrival area or driven through its access roads.

The location becomes available for normal destination navigation.

These are internal states.

Do not expose them as badges, levels, achievements or notifications.

### B. RECALLED DISCOVERY

A conversation or environmental memory provides partial information about an undiscovered location.

Example:

> WOMAN: "There was a little cinema somewhere near the lake."

The map may gain faint geographical information around the relevant region.

Potentially reveal:

- A short road fragment.
- A partial coastline.
- A faint geographical shape.
- An approximate region name.
- A subtle cartographic indication.

Do not immediately reveal an exact GPS location.

Do not draw a navigation line automatically.

Do not create a mission objective.

The player should remain free to ignore the recollection.

If the location has already been visited, the conversation should still function as a memory without generating redundant map behaviour.

### C. EMERGENT DISCOVERY

The player independently explores something outside June's remembered geography.

These discoveries are fundamental to the protagonist developing consciousness.

Certain existing roads and locations should be designated as belonging primarily to the player's independent experiences.

When appropriate, use the existing dialogue:

> RESEARCHER: "Do you remember this road?"
>
> WOMAN: "No."
>
> RESEARCHER: "Are you sure?"
>
> WOMAN: "We never came this way."

This should be rare and contextually accurate.

Emergent discoveries must be preserved through the deterioration and reconstruction sequence.

Do not visually label them as special or supernatural locations.

## 05. ROAD DISCOVERY MECHANICS

Reveal geographical information through actual driving.

As the player travels:

- Reveal the road segments they have travelled.
- Reveal nearby junctions.
- Reveal short branches extending from those junctions.
- Reveal nearby geographical context.
- Accumulate a persistent representation of the roads they know.

The player should be able to see enough ahead to make meaningful navigation decisions.

Do not reveal an entire long road simply because the player entered its first segment.

Do not expose distant towns because the player crossed a highway connected to them.

Do not reveal roads through mountains solely because they are geographically close.

Use existing road graph connectivity, terrain relationships and spatial indexing where practical.

Suggested initial tuning values:

- Reveal approximately 250–500 metres of local road context.
- Reveal short junction branches extending beyond the travelled route.
- Adjust preview distance based on road type, visibility and travel speed.
- Allow significant distant landmarks to be glimpsed from authored viewpoints.

Treat these as provisional values for testing.

Do not rely exclusively on Euclidean distance.

The discovery system should account for:

- Roads at different elevations.
- Tunnels.
- Bridges.
- Parallel roads.
- Mountain switchbacks.
- Dense forests.
- Coastal geography.

Maintain usability at different map zoom levels.

The map should never become so restrictive that ordinary driving is frustrating.

## 06. NAVIGATION MODIFICATIONS

In Elsewhere mode:

- Allow navigation to previously visited locations.
- Allow the player to inspect known roads.
- Allow previously discovered landmarks to remain identifiable.
- Prevent destination search from revealing undiscovered landmarks.
- Prevent autocomplete from revealing hidden place names.
- Prevent route previews from revealing the entire undiscovered geography.
- Prevent destination lists from functioning as a spoiler catalogue.
- Disable routine fast travel and teleportation within the narrative journey.

Preserve recovery functionality for genuine vehicle incidents.

Recovery should not be exploitable as a discovery shortcut.

When navigating to an existing known location, use the known road network wherever practical.

If routing requires an unknown connection, provide only enough local navigation information to keep the route usable.

Do not permanently mark an entire route as discovered before it has been driven.

Check all map surfaces for information leakage:

- Main map.
- Minimap.
- Destination browser.
- Search.
- Route preview.
- Navigation instructions.
- Landmark labels.
- Location selector.
- Saved map markers.
- Any existing driving HUD.

Free Drive must retain its unrestricted navigation.

## 07. NARRATIVE LAYERS OF THE ISLAND

The following stages define the progressive narrative richness of locations.

They must not become physical access restrictions.

Do not close roads, introduce arbitrary barriers, disable valid junctions or force the player to follow a predetermined route.

These are suggested narrative associations.

### STAGE 01 — THE FAMILIAR WORLD

Introduce ordinary places associated with June's childhood.

Primary locations:

- Forest roads.
- Coastal highways.
- Blue Hour Baths.
- Orchard Picture Field.
- Residential neighbourhoods.
- The Old-Growth Grove.

Narrative content:

- Opening cinematic.
- First coastal passenger-window memory.
- The photographer.
- Early memories of the car.
- Memories of swimming practice.
- Memories of watching the cinema from the road.

The player should initially believe they are simply exploring a beautiful, deserted island.

### STAGE 02 — THE REMEMBERED WORLD

Primary locations:

- Mere Lantern Wharf.
- Morrow Winter Garden.
- Stillwater Gauge House.
- Mere Departure Court.

Narrative content:

- The fisherman.
- The schoolteacher.
- The red house.
- The remembered bakery.
- Early environmental inconsistencies.
- The woman's memories of her older brother.

The player begins questioning whether the world is changing.

### STAGE 03 — THE UNFAMILIAR WORLD

Primary locations:

- Hollow Relay Station.
- Return Crossing.
- Last Mile Survey Terrace.
- Remote industrial roads.
- Unfamiliar mountain and rural roads.

Narrative content:

- The passenger who doesn't want to leave.
- Radio transmissions responding to actual player behaviour.
- Roads June doesn't recognise.
- Failed recollections.
- Independent experiences.

The player begins questioning who is observing them.

### STAGE 04 — THE OBSERVED WORLD

Primary associations:

- North Meridian Observatory.
- Research infrastructure.
- Isolated viewpoints.
- Remote transmission facilities.

Narrative content:

- Clearer researcher conversations.
- Increasing evidence of the experiment.
- The final hitchhiker.
- The protagonist's independent consciousness.
- The revelation that the brother was never taking June anywhere in particular.

### STAGE 05 — THE FORGOTTEN WORLD

Narrative content:

- Gradual deterioration.
- Loss of remembered geographical information.
- Fading environmental details.
- Loss of radio contact.
- The woman's final recollection.
- World disconnection.

### STAGE 06 — THE RECONSTRUCTED WORLD

Narrative content:

- The protagonist restarting the car.
- Reconstruction based on personal experiences.
- Return of meaningful landmarks.
- The final passenger-window sequence.
- Persistent free exploration.
- The fisherman's optional post-ending callback.

Do not require the player to visit every location associated with a stage.

Do not unlock the stages according to a fixed landmark count.

Use the evidence-based narrative architecture already established.

## 08. NON-LINEAR LANDMARK STATES

Every important location must support early discovery.

The player should be able to reach the North Meridian Observatory within the first few minutes if they happen to find the correct roads.

This should not prematurely trigger the revelation or invalidate later encounters.

Separate physical location discovery from narrative event eligibility.

Example:

### NORTH MERIDIAN OBSERVATORY

Early visit:

- Physically accessible.
- Closed research facility.
- Dark windows.
- Weathered infrastructure.
- No meaningful research conversations.
- No major supernatural event.

Later visit:

- Occasional dome movement.
- Subtle radio interference.
- Faint light in a reflection.
- Partial research conversations.
- Previously established relationship memories.

Late narrative state:

- Clearer experimental transmissions.
- Subtle evidence that the dome is observing the player.
- Contextually appropriate conversations about independent behaviour.

After reversal:

- Permanently dark.
- No researcher transmissions.
- Remains physically accessible.

### ORCHARD PICTURE FIELD

Early visit:

- Ordinary abandoned cinema.
- Existing architecture.
- Empty field.

Later visit:

- Speaker interference.
- Memory of watching the final ten minutes of a film.
- Previously absent bakery nearby.

Late visit:

- A faint, temporary passenger-perspective representation of a familiar journey where technically practical.

After reversal:

- Preserve personally significant details where appropriate.

### BLUE HOUR BATHS

Early visit:

- Abandoned swimming facilities.
- Weathered concrete.
- Empty pool.

Later visit:

- Fragments of water sounds.
- Memories of swimming practice.
- Historical reflection variant where supported.

After reversal:

- Preserve the location within the player's independently reconstructed world.

Apply the same principle to other relevant landmarks.

Use inexpensive state-based variations.

Do not create multiple complete versions of the island.

## 09. LANDMARKS MUST ENCOURAGE CURIOSITY

Improve environmental discovery through visual composition.

Before revealing a landmark completely, consider how it is noticed from the road.

A good discovery sequence could be:

1. A distant silhouette.
2. A brief disappearance behind terrain.
3. A partial reveal through vegetation.
4. A believable physical road sign.
5. A decision to take a smaller road.
6. A gradual change in the road's character.
7. Arrival at the location.
8. A believable place to stop.
9. A natural way back to the road network.

Use existing terrain, roads and access points wherever possible.

Avoid placing a landmark icon on the map before the player has an opportunity to notice it naturally.

Examples:

- The observatory dome emerging through clouds.
- The lighthouse appearing between cliffs.
- The cinema screen visible above distant trees.
- The glass roof of the winter garden catching light.
- A water tower breaking the residential skyline.
- The sound of water preceding the reservoir.
- A relay antenna visible from a remote mountain highway.

Review important approaches from the actual gameplay camera.

Ensure these discoveries work at realistic driving speeds.

Do not compromise sightlines, road safety or performance.

## 10. THE TWO MEMORY LAYERS

Extend the existing player-memory architecture.

Maintain two independent sources of geographical knowledge.

### LAYER A — JUNE'S MEMORY

Contains:

- Recalled roads.
- Familiar regional geography.
- Locations she remembers.
- Environmental details associated with her memories.
- Locations revealed through her conversations.

### LAYER B — PLAYER MEMORY

Contains:

- Roads actually travelled.
- Physically discovered junctions.
- Visited landmarks.
- Meaningful stops.
- Revisited places.
- Authored environmental changes witnessed.
- Independent discoveries.
- Personally significant views and locations.

The same location may belong to both layers.

Represent ownership independently.

Do not expose the distinction directly in the normal interface.

During ordinary gameplay, the visible map is a combination of both sources.

Conceptually:

**Visible geography = Player knowledge + available source knowledge**

During deterioration, June's previously available layer gradually loses detail.

The player's independently discovered geography remains stored.

During the reversal, player knowledge becomes the foundation for the restored map.

Keep the underlying road graph, collision system and actual world geometry independent of map knowledge.

The knowledge system should change presentation and discovery.

It should never destroy canonical world data.

## 11. THE MAP DURING DETERIORATION

The map should participate in the emotional ending.

As June begins forgetting:

- Selected recalled place names become incomplete.
- Previously recalled but unvisited regions lose definition.
- Faint cartographic details disappear.
- Unvisited roads revealed only through her memories dissolve.
- Personally discovered roads remain longer.
- Frequently visited places retain their definition.

Eventually, the map consists primarily of the player's own experiences.

Do not explicitly indicate which roads belong to whom.

Allow the player to discover this relationship naturally.

During complete disconnection:

- Suspend map interaction only for the short controlled cinematic transition.
- Preserve all underlying save data.
- Do not permanently erase exploration progress.

After the second ignition:

- Restore the map from the player's independently acquired knowledge.
- Prioritise familiar locations.
- Retain meaningful discoveries.
- Allow previously unexplored geography to be discovered through continued driving.

Do not automatically reveal the entire map after the ending.

Free Drive remains available separately with unrestricted map access.

## 12. TECHNICAL IMPLEMENTATION

Inspect the existing map implementation before deciding on new data structures.

The previous performance analysis identified expensive county-wide map processing as a potential issue.

Do not reintroduce full graph scans or expensive geometry preparation.

Suggested implementation:

- Stable road segment identifiers.
- Compact discovery bitsets or equivalent representations.
- Separate physical and recalled discovery flags.
- Existing spatial indexes.
- Incremental discovery updates.
- Cached map geometry.
- Dirty-region redraws.
- Distance-based discovery evaluation.
- Local graph traversal around the vehicle.
- Versioned save data.
- Batched persistence.
- Cached landmark state lookup.

Avoid:

- Per-frame scanning of every road.
- Per-frame scanning of all landmarks.
- Creating individual scene objects for every map segment.
- Maintaining two full-resolution map textures unnecessarily.
- Rebuilding the full minimap whenever a short road is discovered.
- Saving raw vehicle movement continuously.
- Blocking the main thread with large save serialisations.
- Loading a second county dataset.
- Creating a second world renderer.
- Expensive runtime pathfinding without caching.

Discovery evaluation should be driven by meaningful vehicle movement, entering relevant spatial regions and narrative events.

Stationary vehicles should not repeatedly perform unnecessary discovery work.

At high vehicle speeds, use travelled-path sampling or swept segment checks so discovery is not skipped between updates.

Avoid permanent false discoveries caused by teleportation, QA relocation or vehicle recovery.

Preserve existing adaptive rendering and frame-budget protections.

## 13. SAVE AND PERSISTENCE

Extend the existing save schema rather than deleting or recreating it.

Persist:

- Current game mode.
- Narrative state.
- Discovered road segments.
- Recalled road segments.
- Identified landmarks.
- Visited landmarks.
- Active environmental variants.
- Player-memory summaries.
- Completed conversations.
- Deterioration state.
- Reconstruction state.
- Post-ending state.

Use stable, versioned identifiers.

Support migration from earlier saves.

If geographical identifiers change in a future map update, preserve compatible discoveries and safely handle removed roads.

Never silently reset the player's journey.

Provide explicit, safe controls for starting a new narrative journey.

Protect existing Free Drive progress and user settings.

## 14. UI AND UX DIRECTION

The map is an important part of the game's visual identity.

Maintain a minimal, sophisticated and restrained interface.

Avoid conventional open-world game clutter.

Potential visual direction:

- Dark, low-contrast cartographic background.
- Muted topographic information.
- Warm off-white roads.
- Restrained landmark typography.
- Faint regional labels.
- Thin linework.
- Subtle textures appropriate to the world.
- Minimal controls.

Do not introduce decorative UI merely to communicate the existence of a new feature.

Unknown information should simply be absent or incomplete.

Avoid excessive animation.

No notifications such as:

> "NEW AREA DISCOVERED"
>
> "LANDMARK UNLOCKED"
>
> "MEMORY RECOVERED"
>
> "EXPLORATION 40% COMPLETE"

Preserve readability and navigation usability.

Before finalising the visual implementation, produce visual studies of the map in at least these five states:

1. First launch.
2. Partial exploration.
3. Extensive exploration.
4. Deterioration.
5. Post-reversal reconstruction.

Use the existing actual road geometry as the reference.

Review the map in desktop and mobile layouts.

## 15. MULTI-AGENT WORKFLOW UPDATE

Integrate this work into the existing multi-agent development workflow.

Assign clear ownership.

### MAP AND NAVIGATION AGENT

- Audit current map architecture.
- Progressive road revelation.
- Landmark visibility.
- Navigation restrictions.
- Map usability.
- Discovery performance.

### NARRATIVE SYSTEMS AGENT

- Narrative eligibility.
- Independent geographical discovery.
- Landmark narrative states.
- Recalled discoveries.
- Integration with the existing event director.

### WORLD DESIGN AGENT

- Landmark approach composition.
- Discovery sightlines.
- Physical signage.
- Authored environmental variants.
- Early and late visit consistency.

### MEMORY AND PERSISTENCE AGENT

- Dual-layer memory representation.
- Save migration.
- Deterioration integration.
- Reversal integration.
- Mode isolation.

### PERFORMANCE AND QA AGENT

- Baseline benchmarks.
- Map frame-time impact.
- Memory usage.
- Discovery correctness.
- Regression testing.
- Out-of-order exploration.
- Alternate journey verification.

### LEAD INTEGRATION AGENT

- Shared contracts.
- File ownership.
- Existing implementation compatibility.
- Creative consistency.
- Technical acceptance.
- Final integration.

Reuse existing agents and responsibilities wherever practical.

Do not duplicate work or create alternative competing map systems.

## 16. IMPLEMENTATION ORDER

### PHASE A — AUDIT

- Establish current implementation status.
- Identify how discovery, navigation and narrative are currently handled.
- Establish map and gameplay performance baselines.
- Identify required save schema changes.

### PHASE B — GAME MODE ISOLATION

- Establish Elsewhere and Free Drive configurations.
- Verify that existing unrestricted driving remains available.
- Protect existing saves.

### PHASE C — PROGRESSIVE MAP FOUNDATION

- Implement road discovery.
- Implement partial geographical revelation.
- Implement landmark visibility states.
- Implement persistence.
- Verify minimap and navigation behaviour.

### PHASE D — FIRST COMPLETE DISCOVERY EXPERIENCE

Use existing locations to implement a representative journey:

- The opening cinematic with the destination question.
- Initially incomplete map.
- Natural discovery of an existing landmark.
- First recalled location.
- First passenger encounter.
- Independent discovery of another road.
- Revisit a previously discovered landmark with a changed narrative state.

Test this before expanding the entire system.

### PHASE E — COUNTY-WIDE INTEGRATION

- Configure the existing twelve landmarks.
- Verify every significant approach.
- Integrate all applicable narrative events.
- Validate early discovery and unexpected visit orders.

### PHASE F — DETERIORATION AND REVERSAL

- Implement the two memory layers visually.
- Verify source-memory deterioration.
- Preserve personal discoveries.
- Validate reconstructed map behaviour.
- Preserve the approved ending and window sequence.

### PHASE G — POLISH AND OPTIMISATION

- Conduct complete player journeys.
- Review atmosphere and pacing.
- Test performance.
- Resolve regressions.
- Document remaining limitations.

Continue existing parallel implementation work where dependencies permit.

Do not discard or unnecessarily delay functioning narrative features.

## 17. REGRESSION AND ACCEPTANCE TESTS

Add the following to the existing test matrix.

### DISCOVERY TESTS

- Start a new narrative journey.
- Open the map immediately.
- Verify that distant destinations remain hidden.
- Drive down a previously unknown road.
- Discover a junction.
- Reverse along the same road.
- Discover parallel roads at different elevations.
- Drive through a tunnel.
- Visit a landmark from an unexpected direction.
- Approach the observatory before other landmarks.
- Discover locations before their associated dialogue.
- Trigger a recollection after physical discovery.
- Ignore all optional landmarks.
- Explore without accepting passengers.

### NAVIGATION TESTS

- Navigate to a known location.
- Search for an undiscovered location.
- Inspect route previews.
- Verify no undiscovered landmark information leaks.
- Check the minimap against the main map.
- Verify navigation remains usable when the known network is incomplete.

### PERSISTENCE TESTS

- Save and resume.
- Switch to Free Drive.
- Explore the entire map in Free Drive.
- Return to Elsewhere.
- Verify narrative discoveries remain unchanged.
- Resume an older save.
- Resume during deterioration.
- Resume after reconstruction.
- Verify no permanent loss of exploration history.

### PERFORMANCE TESTS

- Initial map opening.
- Repeated map opening.
- Rapid zooming and panning.
- High-speed road discovery.
- Long-distance exploration.
- Dense urban roads.
- Approaching multiple junctions.
- Large accumulated discovery history.
- Map changes during deterioration.
- Reconstruction after ignition.

Maintain all existing vehicle, world, audio and rendering regression tests.

Respect previously established performance budgets.

## 18. DEFINITION OF GOOD

We should be able to give the game to someone unfamiliar with its story and observe the following behaviour:

- They begin driving without needing detailed instructions.
- They notice something interesting in the distance.
- They voluntarily take a detour.
- They discover a landmark without being explicitly directed to it.
- They begin recognising roads and geographical relationships.
- They become curious about places mentioned in conversations.
- They choose to revisit familiar locations.
- They notice that the world has changed.
- They gradually question whether they are exploring a real place or a memory.
- They develop a personal relationship with the island.

The player should never feel that they need to complete a predetermined list of locations.

They should also never feel that the game is arbitrarily preventing them from going somewhere.

The narrative should become more meaningful through exploration.

The driving should remain enjoyable even when nothing is happening.

## 19. PROGRESS TRACKING

Update the existing implementation tracker rather than creating a competing plan.

For each requirement, identify:

- Existing implementation.
- Required modification.
- New development.
- Dependencies.
- Assigned owner.
- Acceptance criteria.
- Current status.
- Performance implications.
- Test evidence.

Preserve all previous verified work.

Provide visual comparisons of the existing and proposed map experience.

Report measurable changes in startup cost, map rendering, runtime performance and memory usage.

Clearly distinguish implemented, tested and verified features.

Proceed with implementation after completing the audit.

Do not stop at planning.

## FINAL CREATIVE PRINCIPLE

The opening conversation ends with:

> "I think I'd recognise it if I saw it."

That should also describe the player's relationship with the island.

They should recognise a landscape before they know its name.

They should remember a road because they enjoyed driving it.

They should return to a place because something about it stayed with them.

And when June's memories disappear, the world that remains should reflect the memories the player has made for themselves.

The map is ultimately a record of their existence.
