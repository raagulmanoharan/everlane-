# Mere County: places with a believable past

Audit date: 5 November 2026. Baseline: `9c3e639d6a157f8b3a5051f06b19e5a581987283`, matching remote main when checked. This is an audit and implementation proposal, not an implemented redesign. No merge or deployment is included.

## Recommendation

Keep the deserted world. Make its former routines legible: where people arrived, waited, worked, maintained equipment, sought shelter, and left. Start with one Mere City centre and North Meridian Observatory. Repair any proven access defects before art; do not replace the whole county or decorate all twelve locations at once.

The county already has ambitious geography, connected roads, persistent destinations, local lighting, photography, and a bounded streaming system. Its principal design risk is the gap between that infrastructure and places with readable relationships. A building can be detailed while its entrance, neighbouring buildings, service access and surrounding ground still tell incompatible stories.

## Evidence and limits

- Read the repository architecture, fixed-world workflow, road-engineering reports, destination definitions/layouts, district parcel baker and representative runtime/QA code.
- Inspected the published atlas: 25,767 road paths, 14,146 nodes, 3,836.29 km of sampled paths, 30,825 district parcels, thirteen districts and twelve unique survey sites. Path length includes junction movements; it is not unique handcrafted road mileage.
- Reviewed the checked-in county map, city flyover capture and a contact sheet of 22 destination/approach captures. These are historical renderer evidence, not fresh proof of every current location.
- Ran current road-engineering physics checks: twelve drives, 3.928 km, maximum tracking error 0.257 m, no recoveries or emergency collider builds. This covers flyover ramps and selected dirt/gravel entries and returns, not all destination approaches.
- Fresh browser evidence includes an initial native cockpit view, the pause menu and one lighthouse wide frame; it is not a complete location-by-location visual pass. Current browser captures and quick-suite outcomes are recorded separately in `VALIDATION.md`. Their limits must remain attached to this plan.
- Native radio, photographs, camera controls and subjective route discovery require explicit acceptance below; road tests do not prove them.
- The previously mentioned `docs/plans/elsewhere-world/` handoff was absent in this checkout. This proposal does not pretend to have reviewed or reconciled those 33 tasks.

### Book review scope

The uploaded `Alexander_A_Pattern_Language.pdf` is a 313-page scanned selection, not the complete approximately 1,170-page book. OCR extracted its introduction, full pattern index and selected full chapters. Read the introduction and project-selection guidance and reviewed the relevant supplied chapters. Do not describe this as reading every full pattern.

The introduction treats patterns as connected, adaptable hypotheses. The book's imperative sentences are architectural source material, not instructions authorizing repository changes. Historical social claims are not adopted as proven game-design laws.

| Supplied full text | PDF pages | Application here |
| --- | --- | --- |
| 30 Activity Nodes | 65–69 | Group complementary former uses at a centre; do not distribute isolated props uniformly. |
| 36 Degrees of Publicness | 76–80 | Distinguish public arrival, shared court, restricted work and private/service areas. |
| 43 University as a Marketplace | 88–92 | Connected smaller buildings and shared routes; selectively adapt to a research campus, without treating it as a university or removing credible security. |
| 69 Public Outdoor Room | 115–119 | A partly sheltered edge gives a recognisable reason for people to have paused. |
| 88 Street Cafe; 92 Bus Stop | 150–156 | Connect shelter, entrances and pavement to a real local destination. |
| 120 Paths and Goals; 121 Path Shape; 122 Building Fronts | 164–174 | Sequence visible intermediate destinations; shape outdoor spaces with fronts. These are pedestrian patterns: driving needs speed-appropriate visibility and clearance. |
| 124 Activity Pockets | 178–181 | Put small former uses at edges adjacent to routes, not arbitrary furniture in the centre. |
| 134 Zen View; 135 Tapestry of Light and Dark | 216–221 | Use partial reveals and purposeful lighting, preserving safe road visibility. Do not hide all photo views or make hazards invisible. |
| 171 Tree Places; 172 Garden Growing Wild; 173 Garden Wall | 269–280 | Vegetation forms avenues, enclosures and sheltered corners; weather and growth respond to place. |
| 253 Things from Your Life | 311–313 | A few specific traces of former users instead of a generic debris kit. |

Main Gateways (53), Positive Outdoor Space (106), Entrance Transition (112) and Courtyards Which Live (115) appear in the supplied index but their full chapters are absent. References to those concepts below are adaptations, not claims of a full-chapter review.

## Findings: what to preserve and what to change

### 1. The county has routes; centres need stronger authorship

The checked-in map distinguishes coast, inland cities, forests, reservoir, river and regional circuits. Preserve this structure. The dense urban grids read more clearly as concentrations of roads than as a sequence of named local centres. The reviewed flyover image shows repeated tall blocks, broad road surfaces and large residual green areas; it does not establish a convincing street-level focal place.

`tools/world/bake-districts.mjs` places lots at road-station intervals (44 m for cities, 24 m for villages), tests setbacks/overlaps, and varies height and appearance. It does not start from an authored civic-space network. All 30,336 city parcels have the semantic type `cottage`; tall rendering is controlled separately by `fogTown`, height and floors. That label is not evidence that the city literally renders as cottages, but it limits explicit land-use meaning.

**Change:** reserve one existing connected intersection/short local street for a modest civic centre. Arrange a closed cafe, shelter/stop and civic frontage around a shared paved space; put parking and service access at its side/rear. Keep a slow drivable route around it. Reuse existing buildings before adding new ones. Choose the exact parcel IDs after street-level capture, not from the district centre coordinate alone.

**Success:** from normal car height the player can identify the centre, find a legal stopping space, understand the public-facing doors and return to the road without recovery. The same place remains recognisable without special camera framing or map pins.

### 2. Survey sites are concentrated in one corridor

Frozen sites run from approximately z = -1,944 to -29,862; their x coordinates range from about -3,462 to +1,988. The county extends to z = -74,000 and west to x = -44,800. Therefore most of the county is outside the survey-site corridor. This is a distribution finding, not proof that its other scenery is empty or uninteresting.

**Change:** first make the corridor's existing locations worthwhile. After pilots pass, author a small number of new regional stops using the 32 reserved parcels: one former port-use stop near Greyhaven and one reservoir/southern-route stop. Select actual parcels after reachability and view audits. Give new stops new IDs; never silently relocate old discoveries to populate a different region.

### 3. Authored intentions already exist; verify their delivery

`src/authored-discovery-plans.js` already records arrivals, reveals, photo opportunities and cross-site callbacks. `authored-campus-layouts.js` already supplies vehicle streets, halls, foundations and photo points. Starting those concepts from scratch would duplicate existing work.

The historical destination captures often show a strong hero object beyond a broad open foreground. These show scale and atmosphere, but less clearly a connected former daily routine. Current captures are required to distinguish outdated evidence from a persistent defect.

**Change:** give each pilot a spatial former-use brief. Example for North Meridian: visitors arrived at reception; staff crossed a sheltered court; heavy equipment entered the instrumentation hall from a service approach. Place doors, routes, loading edges, sheltered waiting and surface wear to support those three routines.

Do not force visitors to drive a huge experiment hall as the only apparently legitimate way to visit. Keep the existing dramatic hall drive as an optional exploration/service circuit if physically safe; give public arrival its own legible role.

### 4. Access is a measured requirement, not an aesthetic assumption

Current road checks pass for the selected ramps and track seams. The published-atlas lighthouse and North Meridian routes also passed continuous drives in both directions (see validation). Their complexity still deserves careful visual arrival review. Frozen route lengths include about 985 m of lighthouse approach plus 589 m exit; North Meridian has about 1,191 m approach, 612 m campus streets and 680 m exit. Sad Hill's exit is about 2,086 m. Length alone does not prove bad pacing; empty or repetitive segments require cockpit review before shortening anything.

**Change:** finish the visual lighthouse approach/exit audit first because it combines tight directional changes, shore levels and a quay. The fresh physical drives found no blocking continuity defect, so do not schedule a speculative road rebuild. Check curve speed, pavement continuity, guardrail openings, supports, water separation, braking room, turn/reverse space and both travel directions. Fix only demonstrated defects. Do not claim the lighthouse is broken based on an old request.

For all pilots, test the complete trip from the receiving road through arrival, parking/photo and return. A screenshot or a teleport onto a destination street cannot validate access.

### 4a. Lighthouse context needs a deliberate decision

One fresh current-renderer wide capture was obtained at `artifacts/pattern-audit/keeper_pier-wide.jpg` in nonwinter weather. It shows the tower against a dark rising hillside, with the local water basin/quay beyond a broad foreground of paths, shelter and grass. The tower is less visually separated from its background than in the older published front view. A frozen QA wide frame can contain unsettled reveal/LOD detail; do not diagnose a broken lighthouse material from its dithered appearance alone.

The atlas places the wharf near x = 83, z = -1,944, far inland from the western Greywater coastline. Its water is a site-local basin. Decide explicitly whether this is an inland navigation/research beacon or meant to read as a sea lighthouse. At the frozen address, strengthen the basin/working-wharf story and choose a safe road-level view where the tower separates from the hillside. Do not silently move it to the coast, and do not claim a seaward reveal that the geography cannot deliver. If a true coastal relocation is later wanted, treat that as a separate address/save/clue migration decision.

### 5. Former use should cause detail

A service door needs an approach and loading space; a shelter needs a route from the stop to a door; a drain needs a low point; splash staining belongs where water runs. Randomly adding benches, bins, cracks and ivy makes density, not history.

**Change:** use a small former-use record per authored subspace: role, connected entrances, former movement, shelter, maintenance, and two or three persistent traces. Make those relationships drive placement. Keep narrative callbacks subtle; do not turn every trace into a collectible or glowing clue.

### 6. Preserve darkness with readable destinations

Blue natural night illumination, warm lamps, red research interiors and wet gritty materials already fit the intended world. Apply pattern 135 through redistribution of existing light pools, not higher global brightness or more lights. A strong red glow behind an inaccessible wall should not be the only apparent route cue.

**Change:** compare nonwinter overcast day, dusk and night from the same driver poses. Road edges and the next safe manoeuvre remain readable. Entrance light, canopy cover and material change should agree on what is accessible. Keep photography viewpoints and protected pedestrian-only areas distinct.

## Pilot designs

### Mere City: one former civic centre

Select a 2–3 block area on existing local streets, away from flyover landings. Avoid reauthoring the whole 20 km district. Proposed starting study area is the district around (-8,000, -21,000); the final footprint must use actual lot/road IDs after inspection.

1. Preserve one through street and form a smaller shared court on one side, with two clear connections to surrounding paths.
2. Reorient/reuse fronts so doors face the court. Separate service backs with a short yard/edge rather than exposing identical fronts on every side.
3. Group a closed cafe, stop/shelter and civic frontage whose former users could plausibly have shared the space. Keep their paved connections continuous.
4. Put a car stopping bay off the through route. Frame a recognisable court view from native photo mode.
5. Add one sheltered edge, a drainage line and restrained former-use traces. Keep meaningful empty space; no crowds, animals or crowd audio.

### North Meridian: a complete research campus

Keep `north_observatory` and its frozen world address (approximately x = 1,987.807, z = -5,958). Preserve the dome and existing distinctive apparatus.

1. From the receiving road, make the turnoff readable before the braking decision. Use the existing dome as an intermediate glimpse where terrain and fog permit.
2. Build a genuine entrance transition from county road to campus lane using width, boundary and surface, without putting a hard chicane into the driving line.
3. Connect reception, shared court and instrumentation hall with a visible pedestrian system. The court is bounded by useful building fronts, not leftover lawn.
4. Keep heavy-equipment/service circulation coherent with hall portals and separate from the visitor stopping bay.
5. Retain an optional continuous drive through the experiment sector; make the normal arrival and outbound route legible without a QA camera.
6. At the stopping bay, the dome, hall or instrument yard produces a photo worth framing. Keep an alternate return view rather than repeating the entire approach reveal.
7. Restrict detail to former work: loading wear near the hall, sheltered notices near reception, drainage at real low edges, vegetation reclaiming protected margins.

## Location-by-location expansion brief

These are proposed changes. All twelve have code/atlas inspection; historical capture coverage varies and does not prove current physical defects.

| Location / stable ID | Preserve | Specific next design action after pilots |
| --- | --- | --- |
| Mere Lantern Wharf / `keeper_pier` | Lighthouse, keeper house, quay and water view | Separate working quay from visitor turnout; trace keeper/service access; ensure every barrier opening matches the actual connected road. Keep narrow pier pedestrian-only. |
| North Meridian / `north_observatory` | Dome, instrumentation hall, experiment identity | Execute pilot above; distinct visitor, staff and service relationships. |
| Last Mile / `last_mile_overlook` | Monumental survey frames, valley | Give the stopping terrace a sheltered edge and honest scale cues; place frame reveals along a safe approach instead of exposing everything in one frontal view. |
| Stillwater / `reservoir_steps` | Gauge tower, water levels, pump hall | Make inspection and maintenance access readable; arrival court stays on supported dry ground; rails define genuine drops and water edges. |
| Orchard / `orchard_screen` | Drive-in screen, posts, ticket booth | Make ticket→row→projection/service→exit intelligible; spacing reflects former cars, including a valid turning aisle and photo stopping row. |
| Departure Court / `departure_court` | Canopy, bus bays, clock | Connect stop, waiting shelter, doors and foot routes; distinguish bus turning from visitor drop-off. This is a former transit place, not just a large roof. |
| Hollow Relay / `relay_garden` | Mast, dishes, experiment hall | Show receiving/unloading and restricted test areas; maintenance circulation explains yards and fencing; no invented transmitted voices. |
| Blue Hour Baths / `blue_hour_lido` | Sunken basin, arcade, cyan reflections | Clarify parking→admission→changing→pool progression visually; car remains above the basin, with an unblocked return route. |
| Return Crossing / `echo_underpass` | Drivable canopy and through connection | Differentiate public passage, control islands and maintenance pocket. Keep both driving lanes open and make the turnout visibly optional. |
| Morrow / `winter_conservatory` | Rotunda, glazing, quiet garden | Connect growing beds, greenhouse, potting/service access and sheltered garden edge; review in nonwinter conditions despite the location name. |
| Hollow Grove / `hollow_grove` | Old growth and canopy clearing | Use existing trees to form threshold and enclosure; keep access understated and protect roots/drive clearances; do not add civic furniture by default. |
| Sad Hill / `sad_hill` | Circle, landscape and quiet | Preserve its open ritual geometry. Audit approach/return pacing and supported lane before adding anything; avoid generic benches/signs that weaken the place. |

Greyhaven should eventually express harbour/service fronts and old streets; Dunwich should develop its own local centres rather than copy Mere City's pilot wholesale. Bracken, Alder and Millstead need a small connected common space each, not miniature cities. Rural routes need purposeful farm/service/view access and quiet stretches, not points of interest at uniform intervals.

## Implementation sequence and acceptance gates

Effort is relative: S = local change, M = cross-module change, L = bake/runtime/validation change. No calendar promises are implied.

| ID | Task | Depends on | Effort | Done when |
| --- | --- | --- | --- | --- |
| A01 | Record baseline addresses, parcel appearance, manifest hashes and save fixtures | — | S | Baseline is recoverable; representative photos/discoveries survive an unchanged reload. |
| A02 | Add safe candidate bake output and full validation before activation | A01 | L | Bake into a separate directory; failed/partial output cannot replace the active atlas; a complete candidate can be selected coherently and rolled back. |
| A03 | Stabilise parcel identity and random streams | A01 | M | Inserting/removing one parcel leaves untouched parcel IDs, numeric appearance inputs, dimensions, facade and dressing identical. Preserve current appearance via migration rather than reseeding everything. |
| A04 | Rebuild selected site layouts at frozen addresses | A02 | L | Selected journey/foundation/clue dependencies rebuild together; untouched sites and discovery IDs remain unchanged. `--reuse-sites` alone is insufficient because it also freezes the old layout. |
| A05 | Capture current map, cockpit approaches and all twelve sites | A01 | M | Each finding has a current pose/route/weather record; historical evidence is labelled. |
| A06 | Lighthouse two-way continuous access audit; repair proven issues | A02,A04,A05 | M | Entry, quay, turnout and exit complete without teleport/recovery; rails open at mouths; car stays on supported dry surfaces. |
| A07 | Define Mere City pilot boundary and former-use/route plan | A03,A05 | M | Actual parcel/road IDs chosen; shared court, public fronts, service backs and stopping bay drawn together. |
| A08 | Greybox Mere City pilot using existing geometry | A07 | M | Both directions, parking and exit work; no road/foundation overlap; clear public-space enclosure from normal camera. |
| A09 | Define North Meridian pilot and visitor/service hierarchy | A04,A05 | M | Current dome/hall preserved; entrances, court, routes, parking and exit specified in one plan. |
| A10 | Greybox North Meridian and physically drive the complete routes | A09 | M | Visitor arrival, optional hall drive, photo bay and exit pass continuously in both directions. |
| A11 | Review new visual references before any new visual assets | A08,A10 | S | Required ImageGen references are clearly separated from gameplay evidence, per AGENTS.md. Reuse existing kit where sufficient. |
| A12 | Complete fronts, thresholds, sheltered edges and service backs | A11 | M | Doors and paths meet real ground; scale and surface changes support former use. |
| A13 | Add limited causal wear, drainage and former-use traces | A12 | M | Every placed detail has a role/location reason; colliders, swept paths and photo sightlines remain clear. |
| A14 | Shape vegetation around spaces and preserve sightlines | A12 | M | Trees/growth form places, do not block signs, roads, doors or turnouts; streaming remains deterministic. |
| A15 | Align day/night lighting with arrival and access | A13,A14 | M | Nonwinter day/dusk/night comparisons pass without increasing light pools or washing out blue night ambience. |
| A16 | Native gameplay and persistence acceptance | A15 | M | Camera switching/look, radio controls, photo capture/gallery persistence, notebook/map and continuous driving pass; external radio availability reported separately. |
| A17 | Streaming/resource comparison against baseline | A16 | M | Same route/poses/device, no unbounded queues/caches or resource leak across repeated travel; current limits retained. Hardware FPS claims require hardware measurement. |
| A18 | Pilot player review | A16,A17 | S | An unfamiliar player finds entrance, stopping place and exit without developer guidance; can describe former use from space, not just signs. Record mistakes rather than merely a pass label. |
| A19 | Apply place-specific briefs to remaining ten survey locations | A18,A06 | L | Small batches; each includes full trip, return, photo and streaming checks. No generic campus template copied everywhere. |
| A20 | Add small village centres and Greyhaven/Dunwich-specific pilots | A18 | L | Town identities survive; fronts/common space/access connected before detailed dressing. |
| A21 | Author limited western/southern stops on verified reserved parcels | A19,A20 | M | New IDs, safe access and meaningful regional purpose; existing survey/save addresses unchanged. |
| A22 | Review county map hierarchy and route pacing | A19,A20,A21 | M | Road classes and discovered locations read at useful zooms; no undiscovered survey pins leaked; quiet journeys retained. |

Do not expand past A18 until the pilots work. A02/A03/A04 are safeguards for later implementation, not evidence that the audit changed the bake or parcel system.

## Acceptance details

For every changed destination, record an uninterrupted receiving-road→entry→arrival→photo stop→exit→receiving-road itinerary with ordinary steering/pedals. Add actual Jolt coverage for grades, joins, wet turns, guardrail mouths, water edges and upper/lower road levels. Test reverse-direction arrival and an ordinary missed-turn recovery without emergency reset. Manual QA relocations may establish initial test conditions, never bridge a failed segment.

Use native cockpit and third-person cameras as well as the QA survey camera. At the design speed, the entry cue must arrive early enough to decide and brake; establish the required distance from measured deceleration and conditions, not a universal arbitrary number. A short clear reveal can be intentional; obscured collision or a last-instant turn cannot.

Save matched nonwinter poses for overcast day, dusk and night. Judge entrances, building-ground contact, road edges, sheltered waiting, public/service separation, photo composition and return legibility. Do not brighten the whole scene to rescue a poorly placed cue.

Run the existing quick suite and county/road checks appropriate to changed systems, plus dedicated destination driving. Many legacy world tests exercise generated authoring fixtures rather than the published atlas; keep this distinction explicit. Repeat streaming trips after warmup and after evacuation/reload. Compare chunks, geometry, textures, collider work, light pools, worker queues and pavement caches against the observed baseline. Do not replace measured bounds with a larger cap to obtain a pass.

The final subjective check is specific: can someone tell where visitors arrived, where work happened, and where they would stop the car? If they need the design document to explain it, the space still needs work.
