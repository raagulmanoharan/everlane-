# Local light and fog pass

The concept is `artifacts/lighting-reference.png`, generated before implementation (original `generated_images/exec-426fcfdb-e26b-47f6-b7d3-16ca7f5c1d1d.png` outside this checkout). It guides amber pavement pools, warm entrance spill, restrained red/teal reflections and a soft lighthouse beam. It is a concept image, not a gameplay capture.

Previously, only four residential/campus lamps and two estimated commercial frontages could illuminate surfaces. Fog-town poles, authored pier lights, doors and windows, underpass fixtures and roadside lamps had emissive materials or sprites but no registered light sources. The lighthouse lantern had no beam. Wet pavement's broad roughness also muted local specular highlights.

`night-lighting.js` retains a fixed pool of twelve unshadowed sources: four downward street spots, two warm entrance spots, four local colored/warm point lights, and two opposing lighthouse spots. Sources register from the same procedural plans as fixtures and transform with their sites. Nearby sources are selected independently of chunk order, with stable pool assignments and distance/daylight fades; unloading removes their illumination. No lights or shadow maps are allocated per building or pole. Low pier poles use proportionally lower intensity than six-metre streetlights.

Neon facade and pylon spill sits outside the visible sign surfaces and uses the same seeded flicker channels as the red facade tubes and teal lower sign. Point lights participate in standard diffuse and specular shading. Wet roads become less rough; paving retains its existing irregular wetness, aggregate normal and crack relief, with sharper highlights in the wettest patches. These are direct-light highlights, not a new screen-space reflection or mirror pass.

The lighthouse has opposing Fresnel lobes turning once every twelve seconds. The existing depth/focus pass integrates the view ray through each finite cone, feathering the edge and attenuating the light along its length. Analytical ray/cone intersections keep thin distant beams from disappearing between widely spaced samples. Integration stops at the scene depth hit. Mist and night control scattering; clear air retains surface illumination without a painted opaque cone. The existing headlight scatter remains intact.

The fixed pools prioritize nearby sources. They do not simulate global indirect light, per-fixture shadows or offscreen occluder shadows. Darkness outside the lights is intentional. Structures remain exterior scenery. Desktop software WebGL checks validate shaders and appearance, not hardware frame rate.

## Validation

Run `node tests/local-lighting.mjs` for source alignment, illumination levels, neon electrical synchronization, beacon rotation, daylight, clear air, unloading and disposal. Existing `night-scene`, `street-lamps`, `neon-state`, `authored-discovery-renderer`, `postprocessing`, `liminal-kit` and `fog-town-streets` tests cover the related systems.

With the development server on port 5402, run `node tools/check-local-lighting.cjs`. `GAME_URL`, `PLAYWRIGHT_PATH` and `CHROMIUM_PATH` override the defaults. The script selects deterministic street, lighthouse and diner views, captures matched local-lights-on/off PNGs in `artifacts/lighting-*-{on,off}.png`, checks active pools and daylight shutoff, and fails on JavaScript or WebGL shader errors. Radio is stubbed offline. The report is `artifacts/lighting-review.json`. Captures from this script are real gameplay.

For manual inspection, `?qa=1` exposes `__everwild.localLighting(false/true)` to compare local illumination without moving the camera or changing emissive meshes, and existing `surveyStreet`, `surveyAuthored`, `surveyNeon` controls select repeatable views.

The completed pass passed the production build and fourteen relevant Node test commands. The production-build Chromium run passed all three view checks and daylight shutoff with no JavaScript or shader errors. Final images were inspected against the concept and on/off controls; street intensity and sign proximity were reduced after the first captures showed washed-out pavement and sign hotspots. Pixel comparisons in `artifacts/lighting-pixel-checks.json` confirm added illumination on the road, added scattering in sky beside the lighthouse, and both red and teal contributions on diner paving. Hardware frame rate was not profiled.

## Dust and optical dirt

The follow-up dust pass uses the ImageGen concept `artifacts/light-dust-reference.png`, generated before implementation (original `exec-40a4c924-fddd-4983-9c72-d236ebff7db7.png`). This is a concept; `artifacts/dust-*-on.png` and `-off.png` are gameplay.

`light-dust.js` owns one fixed buffer of 640 fine motes in a 40 × 16 × 40 metre region. World-position wrapping keeps particles in place as the camera moves until they wrap at the faded boundary. Slow drift follows the simulation clock. Particles catch up to eight nearby real lights and the car headlight cone, retaining source colors and direction. Depth testing hides motes behind geometry; the near-camera fade keeps the cockpit clear. Rain reduces density, daylight switches the effect off, and the buffer does not grow with streamed chunks.

Headlight and lighthouse scattering gain slowly drifting world-space density variation, preserving their existing depth clipping and soft edges. This is suspended particulate scattering, not a solid textured cone.

A shared deterministic 256px lens mask contains sparse soft dust flecks and faint smudges. The existing film shader reveals it using the thresholded HDR bloom pyramid. Ordinary dark scenery cannot expose a screen-wide grime layer, and daylight suppresses it. The mask remains fixed in lens space, distinct from moving world dust and display-pixel film grain. No additional full-screen pass, light or shadow map is added; particles use one draw call.

Run `node tests/light-dust.mjs` and `node tests/postprocessing.mjs` for bounded particles, deterministic sparse dirt, real light inputs, daylight gating, bloom binding, and disposal. With a built preview on port 5403, `node tools/check-light-dust.cjs` captures matched dust-on/off lighthouse and neon views, checks daylight shutoff and fails on browser/shader errors. `GAME_URL` overrides the preview origin; its report is `artifacts/light-dust-review.json`. QA control: `__everwild.lightDust(false/true)`.

Dust validation passed the production build, `light-dust`, `postprocessing`, `local-lighting`, and `night-scene` Node commands, plus the production-build Chromium comparison with no page or shader errors. Both matched views passed daylight shutoff checks. Actual captures were inspected against the reference; pixel comparisons measured mean changes of 0.153/255 (lighthouse) and 0.211/255 (neon), with an unlit sky region changing only 0.007/255. This keeps the effect localized and faint. Existing rain streaks in those captures are weather, distinct from the new fine motes and optical dust. Hardware frame rate remains unprofiled.

## Integration with current main and driveway reflection correction

The merge preserves main's transformed practical-light descriptions, overcast photocell response, billboard/canopy targeting and fade-before-moving pool assignments, along with its atmosphere and material-grit work. Four shared practical spots coexist with the two frontage spots, four local spill points and two beacon spots. Duplicate town/campus registrations are removed. Practical fixtures can remain lit during gloomy daytime; airborne dust, lens dirt, neon spill and beacon scattering retain their night gating.

Inspection of the reported square highlight found a separate, smooth road-material driveway apron meeting rough terrain at a hard rectangular mesh boundary. Aprons now share the forecourt's textured asphalt, with world-space wetness and aggregate normals. Their actual longitudinal boundaries are retained across chunk seams using the existing paving-span attribute; weathered edge roughness breaks highlights before the mesh ends. Wet patches are slightly less mirror-like. Collision surfaces and driveway dimensions remain unchanged.
