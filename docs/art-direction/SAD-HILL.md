# Sad Hill Cemetery — NS-12

A large, drivable interpretation of Carlo Simi's cemetery set from *The Good, the Bad and the Ugly*, based on photographs of the restored location in the Mirandilla valley near Contreras, Burgos. This is an approximate recreation within Everwild's wet, deserted world, not a surveyed digital twin.

## Research

- [Sad Hill Cultural Association](https://www.acsadhill.es/) links to its English archive.
- [Official cemetery restoration history](https://asociacionculturalsadhillen.wordpress.com/cemetery/) records reaching 5,000 restored tombs on 5 February 2019.
- [Official Sad Hill Unearthed history](https://asociacionculturalsadhillen.wordpress.com/sad-hill-unearthed/) describes the Spanish Army building over 5,000 graves in 1966, the original stone circle and its rediscovery beneath approximately 8 cm of soil.
- [The Guardian, 22 June 2017](https://www.theguardian.com/film/2017/jun/22/the-good-the-bad-and-the-ugly-graveyard-back-from-the-dead) corroborates the wooden crosses, circular arrangement and restoration.
- [Site geography and access](https://es.wikipedia.org/wiki/Cementerio_de_Sad_Hill): the limestone Peña Carazo landscape; gravel access from Contreras and Santo Domingo de Silos.
- Photographic studies: [hillside panorama](https://commons.wikimedia.org/wiki/File:Sad_Hill_vista_xeral_01.jpg), [ground-level graves](https://commons.wikimedia.org/wiki/File:Cementerio_Sad_Hill_3.jpg), [overview](https://commons.wikimedia.org/wiki/File:Cementerio_de_Sad_Hill.jpg). These photographs were inspected as research; they are not distributed as game textures.

The ImageGen [concept reference](references/sad-hill-concept.png) was generated from the real aerial and ground references, then inspected before asset authoring. It is a concept, not a gameplay screenshot.

## Composition and scale

The field contains exactly **5,000 grave markers in 33 concentric rows**, approximately **291 metres across**, surrounding a **30-metre stone circle**. Those dimensions are design estimates from the photographic proportions, not measured historical dimensions. Intact wooden marker heights range from 0.52–1.62 metres, with independently varied width, lean and cross-arm proportions. Large scale comes from repetition, distance and the small car, rather than oversized tombstones.

Most graves retain rough wooden crosses. There are also 568 modest chipped stone markers with two profiles, broken uprights, a few fallen crosses and independently varied beam proportions. Only 1,805 graves retain exposed low soil mounds; the rest settle into the vegetation. One to five partly buried border stones replace the identical six-stone outlines. There are no mausoleums, statues, inhabitants or artificial cemetery floodlights.

The engineered driveway is an intentional game adaptation. An unmarked gravel track enters the valley, continues through an unobstructed radial avenue and the circle, then connects to an outer return track and a second highway junction. It works in both directions. The circle has no rectangular parking pad or navigation sign; the stone-circle guide stands outside the field on the valley approach. Two ordinary dry-stone posts and broken wall wings mark an open entrance with 12.1 metres of clearance. The supported lane remains 7.2 metres wide; the worn gravel edges taper naturally into vegetation without painted green shoulders. Correlated patches of taller grass and ferns reclaim the rows. The published evergreen seed has 317 native oak, ash, pine and young aspen trees in asymmetric groups around the field and approach, including saplings in the outer rows. Nearby seeds have slightly different counts because road clearance is retained. Gentle bowl-shaped relief is blended into the existing landscape over a 700-metre radius and graded only where the vehicle road needs support.

The destination is appended as **NS-12** so the previous eleven destinations retain their ordering and identities. County maps, advance signs and a remote billboard lead to the site. Its billboard motif is a set of interrupted grave rings with three empty positions. Discovering the central circle records the shareable address.

## Real materials

Original 1K Poly Haven CC0 scans provide color, OpenGL tangent-space normals and roughness:

- [Rock Face 03](https://polyhaven.com/a/rock_face_03): limestone edging and valley outcrops. Reuses the game's existing scanned color map.
- [Weathered Planks](https://polyhaven.com/a/weathered_planks): wood fibres aligned along the individual cross beams.
- [Cobblestone Floor 08](https://polyhaven.com/a/cobblestone_floor_08): retained in the initial-version asset archive; its three maps are no longer loaded. The revised circle uses irregular limestone geometry and the Rock Face 03 material instead of a repeating tiled surface.

The exact source URLs, byte counts, license and SHA-256 hashes are in `public/assets/sad-hill/manifest.json`. Source MD5 values were verified on download. The original eight-map archive totals approximately 5.28 MB. The runtime now loads five of those maps and reuses the existing world limestone colour map; the unused cobblestone maps remain archived for provenance. Color maps use sRGB; normal and roughness maps remain linear. Shared MeshStandardMaterial instances provide actual PBR normal and roughness responses.

## Runtime design

The grave field uses static InstancedMesh batches divided into quadrants. Crosses, broken stakes, stones and earth mounds share geometry; there is no per-grave animation or geometry generation on approach. The template is prepared during the existing loading stage. Scanned textures are uploaded and the grave/track shader programs are compiled asynchronously during loading, before driving. Revisit clones share geometry/materials and have independently disposable instance buffers. The terrain still streams through the usual world system.

The measured candidate template has 27 draw calls, 592,330 triangles including all instances, approximately 2.66 MB shared geometry and 1.96 MB instance data. These prop-only counts exclude the surrounding native tree and grass pipeline. This is an explicit desktop detail cost, not a claim of zero performance impact. No extra lights or thousands of physics bodies are introduced. Browser screenshots use software rendering and do not constitute a hardware frame-rate benchmark.

## Initial gameplay review — 3 November 2026

The first actual browser captures exposed an overly steep procedural bowl around the field, large photographed grass strands on the ground and a clean-edged brown road ribbon. The next pass widened the valley grading, added ordinary native trees at its margins, mixed short turf with scanned soil, restored more local mist, desaturated the limestone material and broke up the gravel edges with mottled wheel wear. Redundant cross-beam subdivisions were removed, reducing the authored triangle count by about 15 percent. The historical grave count and all road clearances remain unchanged.

A final close-up pass keeps the short turf proportional in width as well as height, lifts weathered timber grain out of near-black, and uses scanned soil for the low grave mounds. Four final engine views cover the arrival, full field, grave detail and central paving. The aerial and close material views use QA cameras; they are real engine renders, not generated marketing images.

## Naturalisation and independent review — 4 November 2026

The user requested less uniform markers, overgrown grass, substantially more trees and a better entrance. A dedicated reality-check agent inspected the actual previous screenshots against the restoration photographs. Its priorities were the clean central road, repeated exposed grave shapes, uniform low grass and detached tree ring. The new [generated reference](references/sad-hill-overgrowth-concept.png) was inspected before editing the geometry; it is art direction, not gameplay.

The implementation follows those corrections while retaining the 5,000-marker concentric identity, shared scanned materials and connected route. Tree roots remain outside vehicle corridors, most soil mounds are reclaimed, marker silhouettes differ, and broad growth patches cross the old grave grid. The entrance receives simple open stonework and a gravel mouth that meets the highway before its edge wear gradually increases. The central paving is now 1,047 differently shaped, settled limestone flagstones with 266 missing cells and boundary gaps. Damp soil is visible between the stones and in missing patches; grass creeps into selected edge sectors outside the vehicle avenue. All visible stone tops remain below the previous 0.115 m top, with bases buried into the soil.

Final venue photographs are captured from the running browser renderer, with the interface hidden and cinematic QA camera positions. No generated image or external image enhancement replaces the rendered scenery. See [naturalisation checks](../qa/SAD-HILL-NATURAL.md) for the independent review, route verification and capture details.

## Arch Stanton tribute and weathered clearing

The user supplied a photograph of the handmade **ARCH STANTON / 3 FEBRUARY 1862** headboard. A second [generated reference sheet](references/sad-hill-tribute-circle-concept.png) was inspected before implementing its chipped timber silhouette and the worn circle. The actual inscription uses the exact user-supplied date, independent of lettering inaccuracies in the generated concept. One existing wooden marker, grave 153 a few rows beyond the circle, is replaced by this modest headboard. The named marker is not duplicated or spotlighted. A small owned canvas texture provides weathered painted lettering over the same scanned timber PBR material.

A single cached mesh replaces the flat tiled circle with differently shaped limestone cells, missing patches, soil joints and buried edges. This adds shared geometry rather than hundreds of per-stone objects or physics bodies. The highway fork review also exposed approach trees encroaching on the main road; all authored tree roots now additionally clear the world highway by six metres, verified across three seeds.
