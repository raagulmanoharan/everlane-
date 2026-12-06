# Lantern Coast visual pilot

The user wants a faithful rendering target, not a different art direction. Three ImageGen reference views (approach, offshore tower reveal, quay) were made from Elsewhere screenshots before new asset work. The generated picture is not a screenshot, sky texture, terrain texture, or game content. References retain the grey overcast, deserted coast, existing roads and wharf.

Play from the signed approach with `?drive=lantern-coast&visual=lantern-coast`. Remove `visual=lantern-coast` for the same route and current rendering. No ordinary opening, content, save, geometry, physics, driving, or roadmap switch is enabled by default.

## What changed

- An upper-hemisphere luminance map from the [Poly Haven Overcast Soil (Pure Sky) photograph](https://polyhaven.com/a/overcast_soil_puresky) (CC0) replaces the procedural cloud sky in the opt-in pilot only. The wet world and haze are not baked into the image. Sky and water both use one sample and the same horizon tint. Target textures for the cloud panorama are not created or updated on this path; retain their original path as the texture-error fallback. The lower fog noise field, gameplay weather, shadows and scene lights are unchanged. This is a still cloud deck, not dynamic cloud geometry.
- A smooth regional weight around the existing Wharf mutes the uniform growth at the edge of the road. Grass colonies reuse the real terrain triangles, existing instanced geometry and grass limits; fewer, narrower roots in the gaps. No new plants, grass materials, geometry or draw calls. Outside the area and in the default build grass placement stays unchanged.
- Distance fog is slightly clearer in that same footprint, leaving fog active and retaining the existing volume passes. The tower, waterline and existing headland geometry are unchanged.

Archive record for the new 1,024×256 WebP: use the top 256 rows of the official 1K linear Radiance download. Compute Rec.709 luminance, map log2 luminance between the 4th and 97th percentiles of the upper 225 rows and clamp, then quantize to 8-bit and encode as quality-86 WebP. This file is data, not sRGB color. No ground or synthetic forms enter it.

## Iteration and release gate

Compared the same path and weather in the real WebGPU game with disabled and enabled visual pilot. The first pass removed cache work but its cloud detail read too flat. The second pass corrected sky elevation and contrast. The third applies the local fog blend immediately at the camera and modestly lifts existing daylight exposure, so the near road does not remain lost in grey. Match camera, weather, resolution and assets for visual comparison. A stationary frame or test-station capture isn't an end-to-end drive. Keep overcast/drizzle; reject a patch that needs extra full-screen passes, late peak uploads, new road geometry or a resident-density increase. Record p95/p99 on cold and warm runs on the intended desktop GPU before merging. Software WebGPU demonstrates rendering and the instrumented work; its wall time is not a hardware performance number.

Web comparisons: [Casa Ocaso](https://github.com/Leonxlnx/casa-ocaso#how-it-is-built) combines a photographic horizon with rendered nearby geometry, [Slow Roads](https://web.dev/case-studies/slow-roads) concentrates the terrain budget on the driving corridor, and [Sunwake](https://developers.openai.com/showcase/sunwake) uses a lighthouse as an actual destination. Borrow those choices, not extra post effects.
