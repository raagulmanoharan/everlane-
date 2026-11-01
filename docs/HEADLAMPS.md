# Headlamp fit and beam continuity

The earlier emitters were estimates at x ±0.58, y 0.70, z −2.0 in the car's model frame. The actual outer lenses are centered near x ±0.722, y 0.704, z −2.286. The old sources therefore sat behind the lamp faces and too close to the grille, illuminating parts of the bumper while the fog effect used only the left source.

`src/headlamps.js` clips the original outer-lens triangles and retains their UV artwork. Sixteen fitted triangles share the car's existing texture and form one emissive lens draw. Each Spotlight sits 8 mm outside its corresponding glass surface. Both sources, their targets and the lenses belong to the cabin root, so their position and aim follow the same interpolated pitch, roll and yaw as the visible car. The warm low beams aim downward by approximately 1.43 degrees.

Surface lighting, airborne dust and fog all consume the same two world-space origins and directions. Fog is integrated only inside the finite cones and stops at the scene depth hit, starting immediately beyond the lenses. Two samples per source retain the previous total of four fog-density samples. There are still two Spotlights and no headlamp shadow maps or additional postprocessing passes. The small fitted lens draw is the only added draw call.

The head-on night check also exposed extreme wet-road highlights spreading through the bloom pyramid and whitening the entire view. Highlight selection still uses HDR luminance, but the bloom contribution now has a soft radiance limit. Native lamp brightness and wet-road reflections remain in the scene; only their blurred optical spill is bounded. The night capture checks that facing the lamps does not wash out the car and surroundings.

The existing lighting reference in `docs/LOCAL-LIGHTING.md` guides the warm glass, soft spill and restrained fog. This repair reuses the uploaded sedan's lens geometry and artwork; it does not replace its vehicle asset.

Validation:

- `node tests/headlamps.mjs`: reads the real Meshopt-compressed vehicle, ray-tests each emitter against its lens, verifies rotated/transformed beam alignment, checks paired activation, allocation bounds and disposal.
- `node tests/light-dust.mjs`: both actual headlamp origins feed the fixed particle buffer.
- `node tests/postprocessing.mjs` and `node tests/local-lighting.mjs`: shared pipeline and existing practical-light behavior.
- `node tools/check-headlamps.cjs`: actual night gameplay, front/on-off, side and cockpit captures; matching surface/fog/dust origins; four fog samples; zero added shadow maps; no console or shader errors. Its front-view brightness check catches the former bloom whiteout.

Gameplay images are written to `artifacts/headlamps-fixed-*.png`; `artifacts/headlamp-housings-fixed.png` is an isolated in-engine model view. Software WebGL verifies rendering and integration, not desktop GPU frame rate.
