# Liminal outdoor places: writing and set direction

A place feels liminal when it retains the practical shape of ordinary life but the people and the expected activity are absent. The unease should come from waiting, scale and unanswered purpose, not from constant horror symbols. Keep the road legible, the weather plausible and the world quiet enough for the player to notice a single detail.

Design precedents include Victor Turner's idea of a threshold, Marc Augé's writing about transitional non-places, and Mark Fisher's distinction between the weird and the eerie. These are creative interpretations, not claims that the game reproduces those works.

## Sequence and recurring details

- Approach: an ordinary stretch of road with a distant silhouette. A single streetlight or faded sign suggests an everyday purpose.
- Arrival: let one landmark define the scene, with space around it. An empty swing, dry fountain, covered road, flyover, lone tower or abstract sign is more effective than all of them together.
- Departure: return to farmland, woodland or open terrain so the next place can feel discovered. Signs may imply routine, but should not explain a plot.
- Materials: muted weathered concrete, tarnished metal, worn paint, damp ground and restrained practical lighting. Seasonal vegetation and weather continue around the built objects.

The seeded planner keeps landmark sites separated and outside village cores; each site has a consistent footprint, driveway where appropriate and collision. A covered road is a standalone shelter, not a tunnel carved into terrain. The implementation is an initial low-cost procedural set, not a finished photorealistic asset collection.

## Visual moodboard

The supplied references suggest two complementary moods: a clean grassy embankment, concrete drain and power lines beneath an immense blue sky; and a quiet suburban street in violet twilight, with an ordinary house, one working streetlight and a bright hydrant. Neither needs a threat to hold attention. Include moments of clear weather as well as wet, grey ones; fog should reveal layers of distance, not flatten the landscape.

The generated image at `/workspace/generated_images/exec-22a49ba8-de0d-4780-bba1-b85b473a9d41.png` is a **visual target, not a gameplay screenshot**. Its culvert and flyover, playground, civic fountain, tunnel and circle sign illustrate a restrained, plausible palette and the space around each landmark.

## Place grammar for the planner

These are direction and future design targets; they are not a claim that every detail is already implemented. Choose one principal landmark, then two or three supporting signs of its original use. Seed the choice and the details together, establish the surrounding terrain before showing it, and leave a quiet approach and departure. Give each site a recognisable access route, drainage and a reason for being next to this particular road.

- **Covered road or tunnel:** daylight approach, an unambiguous entrance and visible exit. Structural supports and any walls must respect the carriageway and collision clearance; vegetation should not protrude into the drivable passage. A damp seam or modest maintenance light is enough to make it feel used.
- **Flyover:** an elevated crossing supported outside the driveable corridor, with terrain and an access or service logic that explain it. Let the overhead silhouette frame the sky before the driver passes underneath.
- **Dry fountain:** a small civic square with a practical pull-off and pedestrian approach. A stained basin and repaired paving suggest previous use; one working lamp can coexist with encroaching weeds.
- **Playground:** a few recognisable, properly grounded pieces, a worn surface and an accessible edge, with taller grass around the perimeter. A single incongruity, such as a freshly painted rail among older fittings, is more evocative than horror props.
- **Tall structure:** a distant tower or building whose scale can be read against a service apron, trees or power lines. Keep it off the roadway and let it become visible gradually through changes in terrain and foliage.
- **Billboard:** a solitary, weathered board facing approaching traffic and set back with sensible posts and ground clearance. Use a small number of distinct designs instead of repeated random lettering. Original examples for future textured assets:
  - faded ochre sun and two hills: “A GOOD MORNING / WHENEVER YOU ARRIVE”;
  - pale blue circle and an off-centre red dot: “THE VISITOR CENTRE / OPEN WHEN LIT”;
  - empty chair silhouette in sage: “TAKE YOUR TIME / THERE IS ROOM”;
  - cream arrow pointing into a blank field: “THIS WAY HOME / PLEASE CONTINUE”.

Give each place one anomaly and several ordinary details. A functioning utility pole beside a disused playground, a repaired drain beside a faded sign, or a freshly mown verge beside a neglected fountain suggests a history without requiring exposition. Use original shapes and words, not copied identities or quotations.

## Research and interpretation

[Patrick Troy Zimmerman's architectural thesis on threshold and transition](https://trace.tennessee.edu/entities/publication/3ed14650-144d-48a9-8328-9ff97564413b) describes the limen as a transition between states or spaces. It informs the approach, passage and departure sequence above. [Diel and Lewis's study of uncanny physical places](https://doi.org/10.1016/j.jenvp.2022.101844) links strong structural deviations with uncanniness and reduced aesthetic appeal; its experiments concerned indoor spaces, so applying the idea to outdoor driving scenes is a design interpretation, not a proven result. Speculative fiction such as J. G. Ballard's *Concrete Island* and Susanna Clarke's *Piranesi* suggests another useful creative principle: describe a strange place through its ordinary infrastructure and habits. The game should develop its own places and visual language.

For mobile, reuse shared assets and materials, use distance detail levels, and prepare seeded landmarks before they enter view. Maintain stable placement on return visits; weather and vegetation can change gradually without visible asset replacement.

## Lynch-inspired direction

[Continued Blue Velvet review by Roger Ebert (1986)](https://www.rogerebert.com/reviews/blue-velvet-1986) describes its shifts between small-town satire and disturbing realism, and critiques their effect. As a creative interpretation for this game, put one quiet, incongruous sign of care or interrupted routine into an otherwise plausible site: a working lamp at a dry fountain, a solitary maintenance chair near a playground, or a stopped public clock. Keep these occasional, stable for a given seed, and subordinate to the landscape; do not copy recognizable characters, dialogue or logos.
