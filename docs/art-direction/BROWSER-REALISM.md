# Browser realism revision

This revision follows the user's wet-road reference and the previously generated
material reference at `artifacts/visual-fidelity/reference.png`. It preserves the
driving camera, road geometry, vehicle model, physics and deserted world.

## Asphalt and lighting

The highway now uses Poly Haven's **Asphalt 02** by Rob Tuytel: matching 2K
colour, OpenGL normal, roughness and displacement maps at their published
3 × 3 metre scale. Colour and data channels use the correct separate colour
spaces. One pair of stochastic offsets is shared by every channel, so a stone's
normal and roughness agree with its colour. This replaces the mismatch between
the old road albedo and independently generated pavement normals.

Normal strength is 1.65, with 16× anisotropy (hardware-clamped). Shallow offset
parallax uses the height channel, fades between 8 and 28 metres, and adds no
collision or mesh displacement. Water fills depressions, suppresses some
aggregate relief and reduces roughness; exposed wet aggregate retains its relief.
Shallow weathering adds two world-space relief scales (14 mm and 4 mm) to the
surface normal, so middle-distance asphalt retains shape after individual stones
become smaller than a pixel. It fades before 100 metres and flattens in pooled
water/snow, with no extra texture, mesh or draw call.
Puddle boundaries also respond to the source height, instead of a smooth white
noise mask over a flat road. Markings share the weather/puddle field.

Poly Haven's **Kloofendal Overcast** by Greg Zaal supplies unclipped HDR
illumination. It is convolved once at startup; weather adjusts its intensity
smoothly. The visible clouds remain procedural. The previous procedural sky is
the fallback if this local probe fails to load. Hemisphere fill was recalibrated
to leave room for the HDR source. No extra scene light or shadow map was added.

Both assets are CC0. Provenance and verified source/packaged hashes are in
`public/assets/road-pbr/manifest.json`. Four packaged files total 14,730,948 bytes.
They are loaded before driving, not fetched when chunks enter view. The three
2K RGBA maps have an estimated 64 MiB GPU footprint including mipmaps, depending
on the driver's storage. This is an estimate, not a GPU-memory measurement.

## Selective reflections

`WetReflectionPass` traces only wet highway pixels, using the existing scene
colour and depth. A cached 129-sample highway profile rejects surfaces at the
wrong width/elevation; reconstructed normals additionally reject upright faces.
That keeps car roofs, walls, grass and terrain from becoming accidental mirrors.
The profile updates after 128 metres of travel, not every frame or camera turn.

- One fullscreen draw; no additional scene/normal pass or cube capture.
- Maximum target 640 × 360, 32 ray steps plus four hit refinements.
- Target plus profile: 1,845,264 bytes at the maximum size.
- Sustained slower frame estimates select 480 × 270 / 20 steps, with hysteresis.
- Dry roads, snow and the global effects toggle disable the pass.
- Roughness blur, depth-aware upsampling, edge/travel fades and fog attenuation.
- Missing/offscreen hits retain the existing environment reflection.
- No temporal history, so reset/teleport/camera changes cannot leave old trails.
- Photography consumes the same reflections before its depth of field and fog.

This is a bounded screen-space approximation. It cannot reflect objects outside
the camera image, and it deliberately excludes side streets/campuses/flyovers at
another elevation. Those surfaces keep their PBR environment reflections.

## Detail retention and vegetation

FXAA previously used maximum subpixel blending, which softened fine asphalt and
foliage. Subpixel blending is now 0.35; silhouette edge filtering remains. No
sharpening filter or extra post-processing draw was added.

Tree crowns now attenuate ambient light toward inner/lower branches. Direct
headlights and existing shadowing remain intact. Leaf self-emission is removed,
and the grass lighting floor is reduced. Roadside filler candidates form small
irregular clusters with gaps, retaining the same 24-candidate budget and all
access/plot/water exclusions. Native full-detail trees, instancing and LODs remain.

## Evidence and limits

The WebGL material/reflection probe compiled all 18 shader programs and reported
GL error 0. Actual readbacks showed changed light response with aggregate normals
and 1,483 nonzero reflection pixels; reflection confidence peaked at 0.374.
Repeated frames retained 7 geometries / 25 textures in the controlled probe.
The separate rain/vehicle probe also passed without resource growth.

Matched 1920 × 1080 wet and night captures (`realism-final-*`) reported no browser
or shader errors. Wet daylight reported 358 calls, 3,595,894 triangles,
321 geometries and 197 textures, versus 357 / 3,595,893 / 321 / 193 previously.
Night reported 368 calls and 4,497,096 triangles, also one draw/triangle above its
baseline. Geometry and texture counts stayed the same between weather views.
The additional triangle/draw is the reflection fullscreen pass.

The image review found softer-than-intended road grain and overly bright leaves
in the first capture. Lower FXAA subpixel blending, stronger matched normals,
less foliage ambient fill and inner-crown attenuation improved those issues.
The road has visible aggregate near the car and interrupted wet reflections,
while the trees and mountains retain soft fog separation. The distant asphalt
is still less detailed than the supplied reference; this is not a claim of
matching that reference's complete visual quality. The final weathering
adjustment is captured separately as `realism-release-wet.png`.
That release capture also reports no browser/shader errors and the same wet-scene
draw, triangle and resource counts. Visual inspection confirms the weathering
breaks up highlights without introducing road-edge displacement or changing the
driving surface.

All 50 quick checks passed, including rain transitions, driving/camera behavior,
road materials, photography, post-processing and bounded reflection resources.
After the final road-only weathering adjustment, the road contract check, actual
WebGL material/reflection probe and production build passed again. The build
retains its existing large-bundle warning; no runtime dependency was added.

Captured images and raw reports are under `artifacts/visual-fidelity/` and
`artifacts/realism/`; these are actual game/diagnostic renders. The optional
Game Development Studio CLI is unavailable, so the project uses its own
Chromium/Playwright capture and WebGL probes.

The available GPU is SwiftShader. **60 FPS at 1080p on a capable desktop GPU is
not established here.** The reference's complete scene/asset fidelity is also not
claimed. Hardware profiling can use the capture tool without forcing software:

```sh
SOFTWARE_GL=0 FULL_HD=1 PROFILE=1 GAME_URL=http://127.0.0.1:5441 \
  STAGE=hardware node tools/capture-visual-fidelity.cjs
```

Inspect the returned GPU identity: an unforced browser can still fall back to
software. Only hardware results should be used to accept the 60 FPS target.
