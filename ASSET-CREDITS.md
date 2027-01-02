# Asset credits

## Phone vehicle textures

The phone sedan and driver use the same source models, geometry, rigging, materials and licences as the desktop versions. [The offline packaging script](tools/assets/phone-vehicle.cjs) reduces the largest embedded images for smaller displays.

## Greywater coastal pilot

[Leonxlnx and Strada contributors](https://github.com/Leonxlnx/Strada/tree/49c6e860c5370dbeac152e8b1a59f57cb88c219a/src), 2026. The [MIT notice](public/assets/STRADA-LICENSE.txt) ships with the game. `src/render/road-surface.js` adapts moisture, puddle roughness and rain distance weighting from Strada's `surface.js` to Three.js nodes. `src/greywater.js` adapts the rock contact falloff from `soil.js` to the existing terrain vertices. Strada's `fidelity.js` informed the order of quality adjustments. The road, scenery, vehicle, audio and textures come from Elsewhere and its existing licensed sources.

The smaller [road maps](public/assets/road-pbr/README.md) use the existing CC0 scans by Rob Tuytel.

## West Reach passenger

The full character, skeleton, facial controls, original fabric and skin maps are Microsoft Rocketbox **Male_Adult_03**. The [pinned source](https://github.com/microsoft/Microsoft-Rocketbox/tree/0943055db6ec570bcef9f2c8b41c9e5467c808f9/Assets/Avatars/Adults/Male_Adult_03) and [MIT licence](public/assets/homecoming/LICENSE.txt) cover the base. The Blender export scales the figure, bakes the checked coat into the original clothing atlas and adds wire spectacles, lapels, a cravat, a pocket square and a carnation. The greeting, stride, waiting posture and seated glance use [four licensed Rocketbox performances](tools/homecoming/motion-sources.json) from the same revision under the same MIT terms. The boarding, door contacts and hand warming are animated specifically for this sedan. Source hashes are in [tools/homecoming/source.json](tools/homecoming/source.json).

The fictional passenger’s reference voice was generated from text using [Qwen3-TTS 1.7B VoiceDesign](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign), Apache 2.0, via [qwentts.cpp](https://github.com/ServeurpersoCom/qwentts.cpp), MIT. The only speaker reference is this synthetic recording. The five performances were generated offline with [Kyutai Pocket TTS](https://huggingface.co/kyutai/pocket-tts) English 2026-04 via [KevinAHM’s ONNX export](https://huggingface.co/KevinAHM/pocket-tts-onnx/tree/58a6d00cf13d239b6748cb0769f35c580a8f606c), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). We edited the takes, filtered and levelled them, and added short interior reflections to the seated lines. See the [selected takes, edit points and source hashes](public/assets/homecoming/voice.json). Only the edited clips play in the game. Door and belt foley reuse [car recordings](public/assets/car-audio/CREDITS.txt) and [impact recordings](public/assets/impacts/credits.json).

## High Pass

- [Rock Face 03](https://polyhaven.com/a/rock_face_03) by Dario Barresi and Rico Cilliers. The new normal, displacement and roughness maps share one texture. [Source and checksums](public/assets/ROCK-FACE-LICENSE.txt).
- [Rock Moss Set 01](https://polyhaven.com/a/rock_moss_set_01) by Kless Gyzen and [Fern 02](https://polyhaven.com/a/fern_02) by Rob Tuytel and Rico Cilliers. Two boulders and one fern were simplified in Blender and repacked for instancing. [Source files and reproduction notes](public/assets/upland/LICENSE.txt).
- All three scans come from Poly Haven under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The ImageGen concept is a development reference in the repository, separate from the game assets.

## Storm break

- [Belfast Sunset Pure Sky](https://polyhaven.com/a/belfast_sunset_puresky) from Poly Haven, [CC0](https://polyhaven.com/license). Photography by Dimitrios Savva, processing by Greg Zaal and sky edits by Jarod Guest. The upper hemisphere of the tonemapped panorama was resampled to 4096 × 1024 and encoded as WebP. The same texture supplies structure to the daylight sky and reflected sky on water.
- The line poles and electrical hardware are original Blender meshes. Run `blender -b -t 2 -P tools/art/bake-line-pole.py -- src/line-pole.json` with Blender 4.3 to regenerate the compact, Y-up indexed asset.
- [TinyQueue 3.0.0](https://github.com/mourner/tinyqueue), by Vladimir Agafonkin, provides the route planner's priority queue. See the [ISC license](public/assets/tinyqueue-LICENSE.txt).

## Offline road authoring

[scenariogeneration 0.16.3](https://github.com/pyoscx/scenariogeneration), MPL-2.0, by the pyoscx contributors. Used unmodified as an offline Python dependency to write OpenDRIVE parametric road geometry. The bake tool reads back that geometry and creates the browser atlas. Python and the library are not bundled in the game. [Upstream license](https://github.com/pyoscx/scenariogeneration/blob/main/LICENSE). The county connectivity, elevations, pavement ownership and runtime renderer are project code.

## Phone controller libraries

- [PeerJS 1.5.5](https://github.com/peers/peerjs), MIT, copyright Michelle Bu and Eric Zhang. Used for WebRTC signalling and the session channel; source is unmodified. [License](public/licenses/peerjs-MIT.txt).
- [node-qrcode 1.5.4](https://github.com/soldair/node-qrcode), MIT, copyright Ryan Day. Generates pairing QR codes locally; source is unmodified. [License](public/licenses/qrcode-MIT.txt).
- [PeerServer 1.0.2](https://github.com/peers/peerjs-server), MIT, copyright Michelle Bu and Eric Zhang. Development-only local signalling server for real WebRTC tests. [License](public/licenses/peer-server-MIT.txt).

## User-supplied vehicle (current)

The current car comes from the user-supplied **`dirty-car.zip`** archive, including **`car_noname1.fbx`** and its supplied worn textures. The source is recorded as a **user-provided asset**. Supplied files, hashes and conversion details are recorded in `public/assets/uploaded-car-PROVENANCE.txt`.

The integration retains the full exterior and interior, the original brown dashboard, worn paint and supplied texture appearance. Steering and all four wheels animate from Jolt vehicle data, including wheel rotation and suspension travel. Both cockpit and third-person cameras use the same complete vehicle model.

## Earlier classic Defender vehicle

**Land Rover Defender 110** by **meeww**, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Original listing](https://sketchfab.com/models/5773ec04488b46148816b5f7a9f3f44f/embed), redistributed in [pedrosoandre/carros](https://github.com/pedrosoandre/carros). The retired reduced cabin is available in Git history. Exact source hashes, provenance and adaptation notes are in `public/assets/vintage-defender-LICENSE.txt`.

Adaptations include retained enclosed cabin geometry, muted materials, normalized metres, simplified/merged geometry and Meshopt compression, original animated steering, working analog speed/RPM instruments and odometer, period-style FM tuning, live mirrors, added physical wipers and weathered glass. Fuel and temperature dials are decorative. The radio uses local synthesis, not a live broadcast.


## Earlier enclosed Jeep vehicle

**Jeep Grand Cherokee Trackhawk** by **David_Holiday**, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Original model listing](https://sketchfab.com/3d-models/jeep-grand-cherokee-trackhawk-f8024595e11c48119877c9c7cc554abc). Web-optimized GLB from [pedrosoandre/carros](https://github.com/pedrosoandre/carros), commit `2d18dfd9db96bbf0d9cffa949deaf7f571388cbf`. The retired vehicle remains in Git history. Adaptations include normalized geometry, separated animated steering, coherent materials, weathered glass, dynamic instruments/radio and live mirrors. Exact provenance and hashes: `public/assets/enclosed-jeep-LICENSE.txt`.

## Earlier asset notes

### Earlier Ferrari asset

**Ferrari 458 Italia by vicent091036**, CC BY 4.0. Reused from the immutable Three.js example asset. License recorded in the [Three.js asset audit](https://github.com/mrdoob/three.js/issues/23089#issuecomment-1001258942). The retired model remains in Git history.

Runtime adaptations: charcoal leather, satin metal, muted tan trim and forest-green paint; outdoor image-based lighting; first-person seating; animated authored steering; dynamic speed, RPM and odometer; dashboard radio; custom steering emblem; real camera reflections on the model's mirrors. Full provenance and license are available from `public/assets/grand-tourer-LICENSE.txt`.

## Materials and scenery

- Earlier Ferrari cockpit leather normal/roughness (no longer loaded): **Leather Red 02**, Rob Tuytel / [Poly Haven](https://polyhaven.com/a/leather_red_02), CC0.
- Grass, asphalt and stone: Poly Haven textures, CC0, retained from the original landscape implementation.
- Tree geometry: generated with [EZ-Tree](https://github.com/dgreenheck/ez-tree), MIT. Tree texture provenance and license are in `public/assets/SCENIC-TREES-LICENSE.txt`.
- Procedural terrain, roads, material blending and scene assembly: original application code. Slow Roads informed rendering techniques; its game code and assets are not included.
- Radio: local Web Audio synthesis with three original sustained-chord stations; not a live broadcast.

## Libraries

Three.js (MIT), THREE.Terrain (MIT), Jolt Physics (MIT), Vite (MIT). MeshoptDecoder is bundled from Three.js for compressed vehicle assets. The earlier Draco decoder has been retired. Its Apache 2.0 notice remains in `public/draco/LICENSE.txt`.


## Requested library integrations

- **EZ-Tree 1.1.0**, Daniel Greenheck, MIT. Pinned development dependency; `npm run assets:trees` exports seeded oak GLBs and a matching distant impostor. Start the local dev server on port 5174 before running the export (or set `TREE_LAB_URL`); `TREE_OUTPUT_DIR` can preserve existing production assets.
- **Alea 1.0.1**, Johannes Baagøe, MIT. Generates independent seeded road control points. Copyright and license in `public/licenses/Alea-LICENSE.txt`.
- **HexGL Audio**, Thibaut Despoulain / BKcore, MIT. ES module adaptation of `bkcore/Audio.js`, revision `6addc95a2fce3bf05f4d751823cc054c61a16d68`. License in `public/licenses/HexGL-Audio-LICENSE.txt`. Engine/wind/rain buffers are locally synthesized original ambience, not HexGL recordings.
- **infinite-cars** was inspected for streaming lifecycle patterns. Its GPL source and pixel-art assets are not included.

See `docs/REFERENCE-LIBRARIES.md` and `docs/ROUTE-GENERATION.md` for research, exact integration boundaries and tests.


## Mountain terrain material

**Rock Face 03**, Dario Barresi and Rico Cilliers / [Poly Haven](https://polyhaven.com/a/rock_face_03), CC0. Original1k diffuse image in `public/assets/rock-face.jpg`; exact source and hash in `public/assets/ROCK-FACE-LICENSE.txt`. Blended with existing meadow materials using regional mountain weights and slope.

## Scenery fidelity pass

Grass 004 by Lennart Demes / [ambientCG](https://ambientcg.com/view?id=Grass004), plus Gravelly Sand and Brown Mud Leaves 01 from [Poly Haven](https://polyhaven.com/), CC0; exact download URLs and hashes in `public/assets/SCENERY-SURFACES-LICENSE.txt`. New living oak and pine meshes are generated with EZ-Tree; see `public/assets/LIVING-TREES-LICENSE.txt`. Slow Roads screenshots in the reference study are comparison evidence attributed to Anslo; they are not runtime scenery assets.

The North Hollow iteration uses project-generated fern geometry, a deterministic woodland field, and analytic height fog. Its generated visual target is credited separately from actual gameplay in reference-study.html.


Painted Wooden Bench by Kirill Sannikov / Poly Haven, CC0. Runtime asset is 630 triangles and 206 KB with resized PBR maps. See `public/assets/POLYHAVEN-PROPS-LICENSE.txt`.

## Mere County print archive

`public/assets/mere-county-atlas.png`: 24 original images generated with OpenAI ImageGen for this project, 30 October 2026. One 1448 × 1086 sheet, four columns by six rows; each print is 362 × 181. Original motifs and regional identity: survey/outlook, late hospitality, lost and found. No external game artwork is used in this atlas. SHA-1: `0b8906ccba1be30af8768c6825885fd793048153`. The sheet is a runtime texture, not a gameplay screenshot. Art direction and staging rules: `docs/MERE-COUNTY-ART-DIRECTION.md`.

## Neon signs and empty-town audio

Commercial neon cabinets, tube geometry, lettering textures and electrical state are generated by project code in `src/neon-signs.js` and `src/neon-state.js`. The supplied photographs inform the sign vocabulary; their artwork and brand names are not used as runtime assets. Typography uses browser system fonts.

Transformer hum, electrical crackle, weather air, structural resonance and the additional combustion idle layer are synthesized locally using Web Audio. `public/review/neon-idle.mp3` is a controlled stereo render of that graph, encoded for the review page; it is not a downloaded recording and is not required by the game runtime.

### Residential lights and paving
- `public/review/street-reference.jpg`: OpenAI ImageGen concept reference, generated for this project before implementation; not a gameplay capture or runtime background.
- `src/street-lamps.js`: original procedural lamp geometry, guided by the reference.
- `src/pavement-materials.js`: original procedural albedo, normal, bump and roughness maps generated once per shared material; no external texture licensing dependencies.

### Earlier desktop EZ Tree vegetation
- Runtime branch grammar and all 12 tree presets plus 3 bush presets: Daniel Greenheck's EZ Tree 1.1.0, MIT. Vendored source, license and upstream hashes: `src/vendor/ez-tree/`. Package: https://github.com/dgreenheck/ez-tree
- The original 1024px leaf and bark maps are in Git history. The game uses `public/assets/ez-tree-v2/`. Upstream bark sources are TextureCan birch/pine (https://www.texturecan.com/details/221/ and https://www.texturecan.com/details/588/) and Poly Haven oak/willow (https://polyhaven.com/a/bark_brown_02 and https://polyhaven.com/a/bark_willow_02); see upstream package attribution.
- Leaf spray folds, deterministic per-tree variation, worker integration, batching, shared wind/season shaders and grass geometry: original project adaptations. No new screen-space ambient-occlusion pass.
- `public/review/botany-reference.jpg`: ImageGen concept sheet generated before implementation; not a gameplay screenshot.

## EZ Tree current demo fidelity revision

Runtime generator: [EZ Tree release/v2.0.0](https://github.com/dgreenheck/ez-tree/tree/9c4428c16c003a0d7619e3113ee75484bcc8794c), MIT, by David Greenheck. Leaf, grass GLB and ground assets are bundled from this pinned demo repository; bark textures are ambientCG Bark001/002/003, CC0. Native files are preserved under `public/assets/ez-tree-v2/`. See its LICENSE.md and `src/vendor/ez-tree/PROVENANCE.json` for exact source files and verified hashes. The branch's package metadata remains 1.1.0.

## Selective Building Tools landmarks

Mall, church, apartment complex and records/observatory GLBs were composed and exported offline with [ranjian0/building_tools](https://github.com/ranjian0/building_tools), MIT, pinned commit `0216534645b15b3f8aac0bd1d7e6674e2972b9b3`, using Blender 4.3.2. Native floorplans, floors, openings, roofs and balcony slabs are combined with project-authored canopies, fixtures, trim and site details. The generator is `tools/generate-landmarks.py`; upstream license is `public/assets/landmarks/LICENSE.txt`. Geometry hashes and operation counts are in `public/assets/landmarks/manifest.json`. These are original compositions, not downloaded third-party building models.

`public/review/landmarks-reference.jpg` is an OpenAI ImageGen concept generated before modeling. The separately labeled landmark screenshots show actual game renders. Existing shared game texture credits remain applicable.

## Landmark campuses and foundation planting

`public/review/campus-reference.jpg`: original ImageGen art-direction sheet, generated before implementation. This is a concept, not gameplay. Gates, boundary fences, arch, approach roads, soil patches and service-corner debris are project-authored procedural geometry in `src/landmark-site-renderer.js`, driven by `src/landmark-grounds.js`. No additional external model or texture packages. Existing EZ Tree vegetation and shared pavement/stone materials retain their original credits.

## Interface typography and title

Cormorant Garamond by the Cormorant Project Authors and Manrope by the Manrope Project Authors, SIL Open Font License 1.1. The locally hosted Latin WOFF2 subsets are derived from [Google Fonts' Cormorant Garamond](https://github.com/google/fonts/tree/main/ofl/cormorantgaramond) and [Manrope](https://github.com/google/fonts/tree/main/ofl/manrope). Copyright notices, full licenses, original file hashes and subset hashes are retained in `public/assets/ui/fonts/`. Interface line icons are original project SVG paths. The title background is a native game render; the generated concept in `docs/art-direction/references/game-interface-concept.png` is art-direction reference only.

## Jolt Physics

Vehicle and collision simulation uses [Jolt Physics.js](https://github.com/jrouwe/JoltPhysics.js), version 1.1.1, and [Jolt Physics](https://github.com/jrouwe/JoltPhysics), by Jorrit Rouwe and contributors, under the MIT license. See [license](public/licenses/Jolt-Physics-LICENSE.txt) and [integration notes](docs/physics/JOLT-VEHICLE.md).

## Anonymous hooded driver

Microsoft Rocketbox **Male_Adult_18**, MIT, from [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) at revision `0943055db6ec570bcef9f2c8b41c9e5467c808f9`. The original face, eyes and neck geometry and facial textures are removed; the existing hoodie is retained, with an opaque black face covering, gloves and neutral black clothing. The seated skeleton is fitted to the sedan and steering wheel. The [packaged license](public/assets/anonymous-driver/LICENSE.txt), provenance, validation and closed SHA-256 roster accompany the self-contained GLB. See [driver integration](docs/art-direction/ANONYMOUS-DRIVER.md) for the generated concept reference, modifications and reproduction pipeline.

## Phone controller surfaces

Original authored Blender pedal and horn models with seeded rubber, pewter and vinyl textures. An earlier controller iteration used only subtle vinyl grain on large thumb pads. Earlier pedal/horn GLBs and renders are archived under `assets/source/phone-controller/`. No third-party models or textures are used. ImageGen supplied the design reference only. See `docs/art-direction/PHONE-CONTROLLER.md` and `public/assets/phone-controller/provenance.json`.

## Cycles controller console

Original Blender housing, rubber pads, grip strips, fasteners and amber horn diffuser/indicator, rendered with Cycles. ImageGen provided the design references and rubber albedo; prompts and source identities are tracked in `assets/source/controller-console/`. The lettering and settings gear use DejaVu Sans Condensed Bold, with its Bitstream Vera/DejaVu license retained alongside the native scenes and in `public/assets/controller-console/FONT-LICENSE.txt`. Only static WebP renders reach the phone. See `docs/art-direction/CONTROLLER-CONSOLE.md`.

## Coastal county road adjacency

[Delaunator 5.0.1](https://github.com/mapbox/delaunator), ISC, copyright 2021 Mapbox. Used only by the offline county layout baker to establish regional adjacency; not imported into the browser game. Full notice: `public/licenses/Delaunator-LICENSE.txt`.

## Rain and cabin sounds

The [recording register](tools/field-audio/takes.json) lists authors, Freesound pages, CC0 licences and source hashes. The [edit script](tools/field-audio/build.py) trims and filters the cabin and exterior rain, crosses the loops, separates wiper half-strokes, and cuts the handbrake and light selector. It lengthens the idle loops from the original recordings of the same BMW. [Output hashes](tools/field-audio/receipt.json) also cover the MP3 alternatives for devices without Vorbis. Those use the existing CC0 [road](public/assets/car-audio/manifest.json) and [engine](public/assets/car-audio/matched-engine-manifest.json) recordings. The original starter credit follows.

## Touring V8

[1953 Studebaker Idle up to 6000rpm by lonemonk](https://freesound.org/people/lonemonk/sounds/238847/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Chevrolet 350 V8. Eight sections of one engine-bay recording, mixed to mono, filtered, order tracked, retimed, looped and level matched with [v8.py](tools/field-audio/v8.py). [Source, edit points and hashes](public/assets/v8/manifest.json). Loop RPMs are pitch targets estimated from the recording, without tachometer data.

## Sedan ignition

The one-shot public/assets/ignition.mp3 is an adaptation under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
The key and engine catch are from [Car Sequence Part 1 by JaimeLopes](https://freesound.org/people/JaimeLopes/sounds/591104/).
The starter is from [Car Ignition Starting with Idle and Stop by EvanBoyerman](https://freesound.org/people/EvanBoyerman/sounds/756000/).
Excerpts were trimmed, filtered, levelled and mixed to mono. The starter runs five percent slower.

## Overnight patrol sound

The opening sound bed and the one-shot patrol cues in `public/assets/patrol/` use the following Freesound recordings under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The excerpts were trimmed, filtered and levelled, then mixed with original receiver noise. The distant ferry horn and the secondary bicycle and splash layers were also retimed. The sound files are mono MP3 at 24 kHz. The ignition, engine and changing weather come from the live driving mix.

- [16 mm projector by espectral](https://freesound.org/people/espectral/sounds/31020/), [freewheel](https://freesound.org/people/SpliceSound/sounds/218302/) and [laughter](https://freesound.org/people/SpliceSound/sounds/188212/) by SpliceSound.
- [Birds by sad3d](https://freesound.org/people/sad3d/sounds/538618/), [park ambience by Colonnades](https://freesound.org/people/Colonnades/sounds/805344/), [swimming pool by rthijs](https://freesound.org/people/rthijs/sounds/679146/) and [jump into water by yurkobb](https://freesound.org/people/yurkobb/sounds/280219/).
- [Ferry horn by bone666138](https://freesound.org/people/bone666138/sounds/398415/) and [waves by LPA134](https://freesound.org/people/LPA134/sounds/547232/).
- [Squelch by JovianSounds](https://freesound.org/people/JovianSounds/sounds/524205/) and [NOAA marine weather captured by relwin](https://freesound.org/people/relwin/sounds/397088/). Short weather fragments omit the original place names. The automated bulletin only plays over the in-car receiver. The opening conversation uses subtitles pending voice recordings.

## The North Meridian opening

Elevation tiles from the [Mapzen terrain dataset on AWS](https://registry.opendata.aws/terrain-tiles/), Terrarium zoom 12, columns 1989–1992 and rows 1260–1262. Europe terrain data produced using Copernicus data and information funded by the European Union, EU-DEM layers. United Kingdom terrain data © Environment Agency copyright and/or database right 2015. All rights reserved. GMTED2010 and SRTM courtesy of USGS. See [terrain attribution](docs/art-direction/night-patrol/terrain-attribution.md). The foreground road and station are fictional.

The [Overcast Soil (Pure Sky)](https://polyhaven.com/a/overcast_soil_puresky) 4K HDRI is by Sergej Majboroda and Jarod Guest, CC0. Road, granite, moss, fern, forest and building materials come from the original project’s Poly Haven collection. The linked tree models use EZ Tree. The asset folders retain the relevant licences, hashes and author credits. The original car is the project owner’s supplied weathered sedan. Its original rights remain with their holders. See public/assets/uploaded-car-PROVENANCE.txt. The compressed game meshes were decoded to standard GLB for Blender, which changes the file hashes. The original engine and wet-tyre recordings are credited to GiocoSound and bmacphail in the bundled CC0 manifests. The weather stems originate from Elsewhere’s weather synthesis.

The bicycle route and aerial inserts adapt the project’s earlier High Pass landscape. The scoreless sound edit includes its original wind recording. See the [print sources](tools/patrol/ARCHIVE.md) for the game meshes, character rigs, shaders and atmospheric layers. The historical crowd only appears in the opening.

## Open Drive exhaust

The exterior and cabin mixes blend the existing engine-bay recording with [Ears68's hot rod](https://freesound.org/people/Ears68/sounds/146832/), [romanholtwick's Chevrolet Caprice](https://freesound.org/people/romanholtwick/sounds/391671/) and [Henaway's big block](https://freesound.org/people/Henaway/sounds/127980/). All three tailpipe sources are [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Cropped, filtered, levelled and looped with [exhaust.py](tools/field-audio/exhaust.py). The [take record](public/assets/v8/exhaust.json) includes source hashes and timings.
