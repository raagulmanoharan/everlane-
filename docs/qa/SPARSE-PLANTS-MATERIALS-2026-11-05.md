# Sparse plants and weathered structures

[Download the interactive before/after report](sparse-plants-materials-review-2026-11-05.zip) · [Report verification](sparse-plants-materials-report-verification-2026-11-05.json)

On GitHub, choose **Download raw file**, unzip, then open
`everwild-plants-materials-review/index.html`. Sign into the GitHub account with
repository access if the link shows a 404.

The implementation is saved at
[source commit `181f85e`](https://github.com/raagulmanoharan/everlane-/commit/181f85ec627d6cd1d0d8a9a4cdcc5ac72206b0f0)
on `fidelity/audit-acceptance-2026-11-04`. **Main and the live app are unchanged.**
All eight focused acceptance criteria pass, with the limits below.

The repeated bright branch cards and continuous foundation shrub rows are gone.
Three small plant forms now have individual cupped leaves, connected stems and
irregular stones. Growth is sparse and seeded. Small pavement colonies occupy
actual earth-filled openings; larger native EZ Tree shrubs and curved ferns
must fit completely outside paving, roads, entrances and water. Wall-root soil
follows the visible terrain. Leaf undersides receive existing environment light
without an emissive glow or a global exposure change.

Brick and plaster detail now wraps seamlessly. Concrete and plaster vary their
sampling phase, while larger damp/runoff fields span facade bays. Albedo, normal,
bump and roughness stay aligned. Vertical concrete no longer inherits the
sidewalk seam pattern that created repeated stripes on bridge faces. Physical
construction joints, wetness, snow and the dark road material remain readable.

The report contains **four exact before/after sliders and four accepted close
views**, all unchanged game PNGs. They cover city wall/pavement, overcast city,
night city and the underpass. Two close views show the same plant from roughly
85° apart; the others show another leaf form and a wall vine. A fifth automatic
close camera was obstructed by a building, so it is excluded from presentation
and retained as a clearly labelled original diagnostic download. The independent
reviewer personally inspected all 13 before/after/control images.

The [generated reference](../art-direction/references/sparse-plants-materials-reference.png)
guided the asset work; it is concept art, not gameplay. Earlier iterations were
rejected for floating roots, flat pavement-edge grass, overly black leaves and
regular soil pockets. The final report uses R7 captures only. Both final batches
completed with no shader/page errors and zero recorded pose/projection errors.

The production build matches the saved source across **1,059 files**. Fourteen
focused checks pass: the plant check was rerun for R7, and 13 unchanged-scope
checks are explicitly retained from R6. They cover full model footprints,
root/soil contact, deterministic paving openings, material/shader composition,
lighting, grass edges and actual car wheel contact/open driveway crossing.

The 1,400 m path sample drops from **191 to 38 small clumps**, capped at 20 per
streamed tile. The unchanged geometry's 145-building measurement has 30 colonies
and averages **209 added facade triangles versus 684 before**, a 69.4% reduction
in that added geometry. Small plant/soil/stone pockets use 550–682 triangles.

There are no new game textures, lights, render passes or per-frame generation.
The material changes still add GPU work: concrete map reads rise from 6 to 12,
plaster from 4 to 8, and leaf fragments sample the existing prefiltered environment
once more. Hardware frame rate was not measured; the captures use SwiftShader.

Close-up leaves, stems, stones and earth remain simplified procedural meshes.
Grass beside paving still has coarse compressed tufts. Repeated architectural
layouts and older whole-world vegetation, mountain and streaming findings remain
outside this focused acceptance. This is not a whole-world realism closeout.

The ZIP is **14,210,717 bytes (13.55 MiB)**. SHA-256:
`afda71514192d5408e436a80928e56b5d5d09510fb6997fed92475e6da1fa5ad`.
