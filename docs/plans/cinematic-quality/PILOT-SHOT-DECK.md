# Frozen cinematic pilot deck

7 December 2026. Exact released addresses, lane references and photo-spur points
are in [pilots.json](evidence/continuation/pilots.json). Reproduce using
`node tools/cinematic-pilot-manifest.mjs OUTPUT.json`. This freezes the inspection
contract; it is not evidence that a rendered journey passed.

Use native cockpit and chase cameras. Capture a receiving-road threshold, an
arrival with a human-scale door/rail/car reference, a stopped native Polaroid,
and the return to the receiving road. Run both directions without recovery or
pose writes after the initial placement. Use identical cameras, output, weather,
exposure and scene tier in each before/after pair. Diagnostic 640×360 captures
cannot qualify 1080p visual fidelity. Day/dusk/night solar times and nonwinter
wet weather are explicit in the JSON contract.

| Pilot | Composition and former use | Reject | Current route readiness |
| --- | --- | --- | --- |
| Mere City | Worn public fronts, recessed entrances, warm practical pools against blue shadow; a legible junction and stopping place | Uniform glowing windows, black facades beside lights, flooded white asphalt, ungrounded walls | Exact dense-street address frozen. The selected release has no `mere-council-court`; a complete off-lane parking circuit still needs establishing. Do not pretend the old pilot candidate is selected. |
| Old-growth Grove / NS-11 | Tall dark crowns over a winding road, irregular rooted verge, layered hills and moving neutral mist | Thin tree crowns, alpha holes, fern stickers, a hollow fantasy trunk | Actual photo spur and complete entry/stop/reverse/exit passes production physics in both directions. Native moving visual qualification remains open. |
| Keeper Pier / NS-01 | A coastal approach revealing water and a large working lighthouse; weathered quay, glazing, rail/pile scale | Floating pier, luminous white water, silhouette pop, identical mirror gloss on masonry | Same complete physics checks pass both directions. The 4 m terrain support test has a pre-existing 0.05035 m discrepancy; it is not repaired by moving the road or weakening its tolerance. |
| Return Crossing / NS-09 (`echo_underpass`) | The lower crossing, sheltered road surface, booth turnout, dark overhead span and restrained practical light | Rain inside solid cover, confusing upper/lower route, a photo stop on the live through-lane | An actual parking manoeuvre inside the existing front apron now passes both physics directions after repairing its support. The failed outer attempt and original foundation failure are retained. It has no `photo` graph edge; the QA route uses this apron explicitly. Native rendered qualification and Second Bell remain separately gated. |

Reference direction comes from the already admitted
[wet coastal concept](../../art-direction/references/coastal-visual-target-concept-2026-11-06.png),
[dimensional plants/material study](../../art-direction/references/sparse-plants-materials-reference.png)
and [road engineering study](../../art-direction/references/road-engineering-reference.png).
These are **concept images**, not before/after gameplay. The game frames in the
evidence directory are actual native WebGPU renders with no external grading.

Day retains overcast ambient separation and gritty near surfaces. Dusk carries
warm/red practical pools without a green fog tint. Night keeps natural blue
ambient illumination and readable silhouettes; headlamp sources and receiving
surfaces must agree. Do not use extra bloom, haze or crushed blacks to pass a
missing-geometry or material gate.

The browser journey tool now follows each site's actual receiving road, visits
the photo spur or the documented Return Crossing apron and holds the car stationary until a native Polaroid is saved.
Its screenshot readback alone no longer counts as that photograph. Runtime
input sampling also avoids cloning the entire QA state every physics tick.
