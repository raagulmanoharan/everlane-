# Pilot layouts — current-view design decisions

These decisions follow the fresh street/cockpit review in FRESH-OBSERVATIONS.md. They are implementation briefs, not acceptance results. Concept reference: `/workspace/generated_images/exec-3d31bf11-678d-4954-ac6d-261aa40bd6a1.png` (ImageGen, 5 November). This is concept art, not game output; reuse existing kit before introducing any new mesh/material. The narrow picturesque parking in the concept is not a vehicle clearance specification.

## Mere City — former council court and closed cafe

Study boundary: the block south of Mere Avenue 11, bounded by the existing `mere-city:east:10/part-10-2` and neighbouring local streets, approximately x [-8050,-7930], z [-21015,-20885]. Native review shows uninterrupted similar facades; introduce a selective break/setback rather than rebuilding the road grid. Preserve the avenue, neighbouring parcels and street lamps.

Selected parcels: `mere-city:lot:10503` (index 1010503) and `mere-city:lot:10505` (1010505). Keep both identities and appearance seeds; explicitly change their placement/massing to form public fronts. Registry migration proves other parcels remain unchanged. Retain their original road/station addresses. Civic frontage sits behind the court, cafe along its east side. Do not remove west/south block buildings speculatively.

Local design datum (-7990,-20896), orientation π+0.05 (corrected against the actual avenue tangent), so positive Z is into the block. Avenue runs across the front. Shared pedestrian court centred (0,52), civic front at Z≈65, cafe faces west into court. Two open pedestrian links connect court to avenue, not a single fenced neck. Low sheltered edge links cafe/civic doors. Visitor vehicle lane runs behind the avenue pavement, from local X≈48 to −48, with a genuine off-lane stopping/photo bay. Separate rear service spur follows the west margin to the civic back; no unloading equipment placed on public paving. Dimensions and exact gates remain subject to swept-path tests.

Former use: bus passengers and residents waited under shelter, visited cafe and council counter, and crossed the court on foot. Staff/deliveries used the rear yard. Retain three traces only: a sheltered notice face, loading wear at rear door and drainage/slight wet accumulation along low court edge. Growth belongs to soil margins, cracks and sheltered bases, not a blanket on asphalt. Existing warm practicals mark actual doors; no increase in global light capacity.

Acceptance: uninterrupted avenue → pull-in → full stop/photo → exit → avenue, both directions; separate ordinary-controls service access/return. Court cannot consume the through lane or introduce a hidden curb across either vehicle mouth. Native day/dusk/night views must show the civic/cafe relationship and clear exit. Pilot data is candidate-only and must not alter the active atlas.

## North Meridian — reception first, instrumentation optional

Frozen `north_observatory` address and all original landmark geometry retained. Existing dome (0,25), reception (0,-13), west instrumentation hall (-92,5), rear apparatus court and annexe remain. Original receiving-road approach and outbound branch keep their engineered grade and merge geometry.

Primary arrival: main approach → short visitor street across front of reception → existing east outbound. The visitor street sweeps gently from (0,-72) into a level front lane at Z≈−72, then joins (98,-72). Three roles are visible from one native arrival: sheltered reception ahead; off-lane photo/parking right; optional instrumentation road left. The main public court lies between the front lane and reception (Z −57 to −25), bounded by reception and a low sheltered edge. Keep its pedestrian route off the car lane and existing planted beds at X±60.

The old western hall/perimeter road remains a separate optional service circuit, with its ten-metre portal clear and no new hard chicane. A new visitor stopping bay is between reception's east side and the existing planted bed, not in the instrument yard. The original rear photo place can remain an optional apparatus stop. Separate front visitor route and service route in the actual serialized journey, navigation and wayfinding; changing text alone is insufficient.

Former use: public visitors stopped by reception, crossed sheltered court, and waited for admission. Staff crossed toward the hall side entrance; equipment used the hall portals. Loading abrasion belongs to portal shoulders, roof runoff to downpipes and drainage, vegetation to protected margins. Keep red interior work light inside the hall; warm reception light and blue natural night remain the visitor cues. No residents or ambient crowd sounds.

Acceptance: both visitor and optional hall itineraries, each in both directions, including a real photo stop and return, without relocation/recovery. Front lane/court grade must meet existing receiving roads; original upper flyover remains separate from lower highway. Day/dusk/night native views and first-time player review remain gates, not assumed successes.
