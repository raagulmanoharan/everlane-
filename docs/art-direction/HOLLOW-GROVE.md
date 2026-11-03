# The Old-Growth Grove — NS-11

The user's correction replaces the hollow-tree sculpture with a dense, natural
forest around the road. There is no hollow trunk, drive-through tree, giant
root model or separate geometric forest silhouette.

The [new generated reference](references/old-growth-forest-concept.png) was made
before implementation. It guides the enclosing canopy, ordinary solid trunks,
layered tree heights and overgrown floor. It is concept art. The
[review page](../../public/review/hollow-grove.html) contains actual game captures.

The scene uses the game's native EZ Tree generator: individually seeded Oak
Large, Ash Large and Pine Large trees, roughly 19–45 metres high. Irregular
roadside groups establish the enclosure; jittered interior stands and younger
trees fill the spaces behind them. Low pine branches are kept farther from the
road, and the entire road graph, stopping bays and highway entrances remain
clear. The full crown geometry, bark maps, leaf textures, wind, wetness and
shadows come from the existing botanical pipeline.

The forest extends along the approach and return drive as well as around the
stopping place. Its roughly 230–250 trees stream through the existing two
workers and bounded upload queue. The same root identities feed the four-view
forest impostors; full-detail trees and stand-ins use the normal smooth LOD
handoff. No separate giant mesh or additional renderer is installed. This is
more native tree detail than the previous eight-tree composition, so it is not
a claim of unchanged GPU cost or measured hardware FPS.

The large tree foundation pads have been removed. Roots follow actual terrain
height. Only the small stopping bay has a level foundation. Shared instanced
ferns and shrubs supplement the normal grass and undergrowth. Two ordinary
lamps, a weathered bench and a blue NS-11 plate mark the stopping place.

The display name is **The Old-Growth Grove**. Its internal `hollow_grove` ID is
retained so existing saved discoveries and shared destination links still work.
The original approach, return junction, map code and other ten destinations
retain their addresses. Remote billboard art now shows unbroken growth rings.
