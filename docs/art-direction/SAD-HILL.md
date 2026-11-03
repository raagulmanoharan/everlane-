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

The field contains exactly **5,000 grave markers in 33 concentric rows**, approximately **291 metres across**, surrounding a **30-metre cobbled circle**. Those dimensions are design estimates from the photographic proportions, not measured historical dimensions. Normal cross heights are 0.78–1.32 metres. Large scale comes from repetition, distance and the small car, rather than oversized tombstones.

Most graves have rough wooden crosses, with a small proportion of broken uprights and fieldstone markers. Low earth mounds, irregular limestone borders, restrained leaning and different timber tones avoid identical pristine grave rows. There are no mausoleums, statues, inhabitants or artificial cemetery floodlights.

The engineered driveway is an intentional game adaptation. An unmarked gravel track enters the valley, continues through an unobstructed radial avenue and the circle, then connects to an outer return track and a second highway junction. It works in both directions. The circle has no rectangular parking pad or navigation sign; the stone-circle guide stands outside the field on the valley approach. Low turf grows between graves; taller scrub and 67 native oak and pine trees form sparse groups near the perimeter. Gentle bowl-shaped relief is blended into the existing landscape over a 700-metre radius and graded only where the vehicle road needs support.

The destination is appended as **NS-12** so the previous eleven destinations retain their ordering and identities. County maps, advance signs and a remote billboard lead to the site. Its billboard motif is a set of interrupted grave rings with three empty positions. Discovering the central circle records the shareable address.

## Real materials

Original 1K Poly Haven CC0 scans provide color, OpenGL tangent-space normals and roughness:

- [Rock Face 03](https://polyhaven.com/a/rock_face_03): limestone edging and valley outcrops. Reuses the game's existing scanned color map.
- [Weathered Planks](https://polyhaven.com/a/weathered_planks): wood fibres aligned along the individual cross beams.
- [Cobblestone Floor 08](https://polyhaven.com/a/cobblestone_floor_08): damp central paving, with additional low stone geometry around its perimeter.

The exact source URLs, byte counts, license and SHA-256 hashes are in `public/assets/sad-hill/manifest.json`. Source MD5 values were verified on download. Eight new maps total approximately 5.28 MB. Color maps use sRGB; normal and roughness maps remain linear. Shared MeshStandardMaterial instances provide actual PBR normal and roughness responses.

## Runtime design

The grave field uses static InstancedMesh batches divided into quadrants. Crosses, broken stakes, stones and earth mounds share geometry; there is no per-grave animation or geometry generation on approach. The template is prepared during the existing loading stage. Scanned textures are uploaded and the grave/track shader programs are compiled asynchronously during loading, before driving. Revisit clones share geometry/materials and have independently disposable instance buffers. The terrain still streams through the usual world system.

The measured candidate template has 19 draw calls, 828,620 triangles including all instances, approximately 34 KB shared geometry and 3.09 MB instance data. This is an explicit desktop detail cost, not a claim of zero performance impact. No extra lights or thousands of physics bodies are introduced. Browser screenshots use software rendering and do not constitute a hardware frame-rate benchmark.

## Gameplay review and iteration

The first actual browser captures exposed an overly steep procedural bowl around the field, large photographed grass strands on the ground and a clean-edged brown road ribbon. The next pass widened the valley grading, added ordinary native trees at its margins, mixed short turf with scanned soil, restored more local mist, desaturated the limestone material and broke up the gravel edges with mottled wheel wear. Redundant cross-beam subdivisions were removed, reducing the authored triangle count by about 15 percent. The historical grave count and all road clearances remain unchanged.

A final close-up pass keeps the short turf proportional in width as well as height, lifts weathered timber grain out of near-black, and uses scanned soil for the low grave mounds. Four final engine views cover the arrival, full field, grave detail and central paving. The aerial and close material views use QA cameras; they are real engine renders, not generated marketing images.
