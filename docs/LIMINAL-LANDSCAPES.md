# Procedural liminal countryside

The direction is a quiet, recognizable world between destinations. A road can feel spacious and restful while a lit, empty waiting place makes it feel as though everyone has just left. This is an interpretation for Everwild; the research does not prescribe a single correct aesthetic.

## What the references actually say

- Patrick Troy Zimmerman's [Liminal Space in Architecture: Threshold and Transition](https://trace.tennessee.edu/entities/publication/3ed14650-144d-48a9-8328-9ff97564413b) treats liminality as a transition between spaces or states, emphasizing layering, ambiguity and blurred boundaries. Our relevant threshold is the enclosed cabin / exposed landscape, and the movement between open moor and a roadside waiting place.
- Alexander Diel and Michael Lewis's 2022 [Structural deviations drive an uncanny valley of physical places](https://orca.cardiff.ac.uk/id/eprint/151790/) experimentally connects architectural anomalies with uncanniness; the effect of human presence differs between public and private interiors. This supports using only slight departures from familiar patterns. It does not prove that any empty landscape will be liminal, or that heavier fog is better.
- Photographer Mari Yokoichi's [Waiting waiting, passing by](https://mariyokoichiphotography.mypixieset.com/project/) examines ordinary transportation places without their usual pedestrians, focusing on the interaction of light, shadows and geometric structure. This directly informs empty bus shelters, lights, benches and the unoccupied road.
- The [Slow Roads author case study](https://web.dev/case-studies/slow-roads) supports generating bounded detail around a continuous route and investing in materials/shaders. Slow Roads assets and code are not reused.

## Generation grammar implemented

A deterministic site appears every 512 metres, centered at `128 + 512 * index` along the road. Variants cycle between a covered waiting shelter, a bench rest and an anonymous maintenance stop. Side selection is seeded. The first shelter is on the left, 52 metres ahead of the initial driving position.

Each site gets a 28 metre paved pull-in, a low raised pedestrian strip, faded bay divisions and a short run of three modest lamps. The road approach stays legible; no structure is placed in the carriageway. The existing side wall remains intact behind the shelter, with geometry and the streamed physics wall agreeing. The structures are scenery; walking, entering buildings and individual prop collision are not implemented.

Long intervals between these sites retain open meadows. Tree placement remains seeded, with less continuous coverage and a clear band around each waiting place. Roadside reflectors repeat every 24 metres to establish familiar scale and perspective. All props are built with real dimensions and restrained metal, stone, wood-like dark surfaces and translucent glass. Unreadable text, impossible architecture, creatures, jump scares and aggressive horror grading are deliberately absent.

These details are generated from local road chunks, not from an ever-growing scene graph. Procedural geometry is merged by material; owned geometries are disposed when chunks stream out. The existing 49-chunk budget, near/far tree split, terrain height and road-center functions are unchanged.

## Material and atmosphere coherence

The initial atmosphere is subdued overcast (`weatherAmount = 0.30`) with a little residual dampness (`wetness = 0.20`). Broad cloud cover, a cooler neutral horizon and restrained distance haze preserve visible terrain and readable turns. Grass samples blend different rotations and scales to break directional texture stripes.

`Environment.state.wetness` tracks precipitation history, rising faster than it dries. `World.updateWeather(state)` darkens asphalt slightly and lowers road/wall roughness with wetness; sparse lamps grow brighter as daylight falls. No screen-space puddle reflections are claimed. The sky keeps the existing `weather`, `clock`, and `sun` uniforms.

`Environment.setState({ weatherAmount, wetness })` supports deterministic captures. Active precipitation starts above 0.42, consistently with the Rain label. A 3.2 metre horizontal exclusion around the vehicle keeps outdoor rain particles out of the enclosed cabin; window droplets are a separate glass-rendering concern.

## Validation

Production build passes after these changes. The parent integration captures cockpit views and rainy glass using the final vehicle choice. Scenic checkpoints: shelter at z=128; bench stop at z=-384; maintenance stop at z=-896. A camera at z=152 approaches the initial shelter. This visual direction has not been evaluated by players; liminality is an artistic target, not a validated emotional outcome.

A visual capture exposed remaining hillside stripes caused by the coarse distant mesh crossing the detailed mesh. A tiny 7×7 nearest-filtered coverage texture now marks exactly which near chunks exist; the far ground shader discards only those occupied cells. This removes overlapping ground surfaces without lowering the background excessively or assuming that asynchronous chunk generation has finished. Coverage uploads occur only when the chunk set or window changes.

The second browser capture at z=152, head yaw 0.2, shows the integrated Jeep and first shelter with zero browser errors and 49 chunks. Saved at `/tmp/liminal-first-site.png`. A CPU comparison of 48,400 near-field sample positions found 318 places where the old coarse mesh protruded above the detailed surface, with a maximum intrusion of 1.002 m; the coverage mask addresses this geometric issue directly. Browser software-rendering timing is not physical-device performance evidence.
