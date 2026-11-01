# Anonymous driver

The sedan now contains one realistic adult driver in its right-hand seat. The source is Microsoft's Rocketbox **Male_Adult_18**, an authored, rigged human wearing a raised hoodie. The avatar library explicitly changed to MIT licensing in November 2020; the shipped package contains Microsoft's license, pinned source revision, source hashes, modifications, validation and a closed file roster. No other inhabitants are added.

The generated reference precedes the asset work and guides the black clothing, covered face and seated posture. It is a concept sheet, not a game screenshot or a source of runtime geometry. Reference: `exec-3935b2fa-1096-4649-997e-c4febeb9d3ea.png`; the reference prompt is retained in `tools/driver/reference.json`.

The original face, eyes, mouth and neck polygons are removed. Their texture is omitted. An opaque fabric covering without eye openings fills the existing hood, and black glove material covers the hands and extends under the sleeve cuffs. All garments, shoes, gloves and the mask use neutral black albedo with matte highlights; the former blue tint is removed. The model keeps the original hood, clothing folds, trousers, shoes and skeletal deformation. It is fitted to the actual seat, roof clearance and steering-wheel positions rather than scaled onto a generic sitting animation.

The body remains visible in first person. The hood and face covering use a separate camera layer: exterior views and mirrors retain them, while the driver's camera hides them near its own head, including during view transitions. Two arm chains follow the wheel through its full ±1.6 rad rotation. The hands retain their grip through this range; no hand-over-hand animation is added.

The first-person eye is derived from the fitted head bone. Its forward position, 72° field of view and resting angle show both hands while driving; looking down shows the legs. A one-time leg fit places the ankles above the original cabin floor and the shoe tips against the existing clutch and accelerator faces. This corrects the source sitting pose's low feet without changing the packaged model or adding per-frame leg animation. Pose checks include chassis pitch and roll, eye alignment, hand framing and the view down into the pedal box.

The grip correction measures the original wheel's 18.1 cm rim radius and 1.47 cm tube radius. Shoulder protraction gives the seated reach a bent elbow; both palm frames sit against the outside of the rim. All ten digit chains are fitted once, with opposing thumbs and curled terminal joints. Their fitted orientations follow the wheel exactly. The former compressed hand rotation let the palms slide off the rim at steering lock. Gloves retain black albedo with a slightly smoother grazing reflection so their shape reads without changing the face covering. This changes the existing skeleton and materials, with no new asset, geometry, light or rendering pass. Browser checks measure the finger joints against the actual wheel triangles across the steering range and retain front and side close-ups.

The self-contained GLB is 1,512,332 bytes, 5,414 triangles, 52 bones and four draw primitives, with two embedded 1024 px textures. It uses existing lighting, shadows and mirror passes. There are no new lights, render targets, physics bodies or animation clips. Hardware frame rate has not been benchmarked.

## Reproduction

The optional `game-dev` executable is unavailable in this environment. The checked-in local fallback uses Blender, direct GLB validation, source hash checks and package hash verification; it does not claim a game-dev receipt.

1. `python3 tools/driver/fetch.py /tmp/driver-source /tmp/driver-normalized`
2. `blender --background --python tools/driver/prepare.py -- /tmp/driver-source /tmp/driver-normalized`
3. `python3 tools/driver/package.py --source /tmp/driver-source --normalized /tmp/driver-normalized --package /tmp/driver-package`
4. Add `--destination /absolute/project/public/assets/anonymous-driver` only for the intended admission. The script verifies the package immediately before copying, rejects a different existing package unless its exact prior version is explicitly named with `--replace-version`, and verifies the destination afterward.

`node tests/driver-asset.mjs` verifies shipped hashes, budgets, opaque materials, missing facial rig and embedded resources. Vehicle fit and mirror geometry are covered by `tests/vehicle-fit.mjs` and `tests/mirrors.mjs`. Browser checks use the actual renderer and distinguish isolated model views from gameplay captures.
