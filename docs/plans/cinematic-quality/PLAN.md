# Cinematic quality and sustained driving program

7 December 2026. **Approved program; execution in progress.**

See [EXECUTION.md](EXECUTION.md) for implemented changes and fresh evidence.
The full cinematic graphics program is not complete.

Planning branch: `docs/cinematic-quality-program`.
Fresh source baseline: main `783a59e274fd8d86f0452752e889669d6964f8cf`.
The user confirmed that the driving/audio, landmark, tree-memory, curved-road
and Second Bell work covers the requests discussed with Dot.

The objective is a compelling, rain-soaked, deserted driving world: cinematic
composition, convincing materials and vehicle response, a sharp moving image,
and an experience that remains stable after an hour. Max Payne is a reference
for noir lighting, weather, spatial detail and sound, not an instruction to copy
its assets or introduce combat. This program targets AAA-style art direction
within a measured browser budget. It does not promise console ray-tracing parity
or identical fidelity/FPS on every computer.

Execution is tracked in [BACKLOG.json](BACKLOG.json) and [KANBAN.md](KANBAN.md).
[VALIDATION.md](VALIDATION.md) defines evidence and release gates. The original planning
commit changed no runtime code. The execution branch contains the first tested
foundation changes; open prototypes, merge and deployment remain gated.

## 1. Reconcile the work already done

| Work | Verified state on 7 December | Treatment |
| --- | --- | --- |
| PR #1, clarity/startup/road work | Merged; current main is its integration merge | Preserve coordinated quality control, cooperative opening and codec support. Do not count historical candidate byte savings as current live measurements. |
| PR #2, tree geometry memory | Merged; `TREE_PAGE_RESIDENCY` is 320 MiB with a 48 MiB close-detail reserve | Retain same-root visible-card coverage before deferring detail. Budget is tree pages, not total VRAM. |
| PR #3, Night Survey sites | Merged | Preserve sign-facing/access work, railings, lighthouse panes, and site IDs. Revalidate in the final renderer and road release. |
| PR #4, native handling/recordings | Merged | Extend Jolt sedan handling and recorded motor/surface audio; do not reinstall the removed synthesized drivetrain or automatic countersteer. |
| PR #6, curved-road site QA | Open draft; inspected head `20343cb` | Test its complete candidate atlas and all 24 site mouths, then full drives, before promotion. |
| PR #5, Second Bell | Open draft; inspected head `b2aae5d` | Preserve the optional encounter, recorded voice/bell assets and persistence. Validate actual apron/underpass access, audio lifecycle and route before default admission. |

Current `src/county-release.js` selects release `269e4d3d…b26800`, not the sharper
candidate `1f707d68…ffdbba6`. PR #6 proposes QA-only selection of the latter.
Merged road-fitting code is not proof that the candidate roads are active in
ordinary play. No live deployment was inspected during this planning pass.

Main's audio factory selects the original recorded bank unless `audio=matched-car`
or `audio=quiet-cabin` is present. Verify the production entry URL before claiming
which bank ordinary players hear. The open encounter branch now contains
recorded voice playback; its earlier PR summary is not a complete implementation
inventory. Recheck both draft heads before integration because they can change.

The old driving-quality kanban is a dated review record. Its L03 hardware gate
continues as CQ01/CQ27; L04 regional delivery continues as CQ05–CQ09. Its Keeper
Pier tolerance issue continues as a baseline-reproduction item under CQ23.
Keep existing pattern-language pilot/access gates; this program does not declare
them complete based on old images or promote their gated expansion by accident.

## 2. Evidence boundaries and concrete starting points

**Freshly verified from source:** Three 0.187.0 native WebGPU/TSL, Jolt 1.1.1,
AgX, FXAA, physical glass, existing drop/wiper shaders, bounded GPU rain/splashes,
volume fog, cached cloud rendering, recorded driving sound and staged streaming.
README/CONTRIBUTING still contain WebGL2/old audio descriptions; runtime code
and pinned dependencies are authoritative until those documents are corrected.

**Historical evidence:** the November software-GPU captures, CPU streaming
traces, 10.23 MiB candidate transport saving and road fixtures. Useful clues,
not fresh December hardware measurements or proof of today's live image.

**User-reported defects awaiting reproduction:** visible asset admission,
pixelation, deterioration after several minutes, unconvincing windshield/weather,
and the remaining gap to cinematic visual quality. Do not label all of these
as a memory leak, network problem or low GPU capability without a trace.

Specific hypotheses to test:

- `src/glass.js` copies the framebuffer from a callback on each bound glass mesh.
  Count actual copies per view/frame and large photo/resize reallocations. Its
  returned API has no explicit whole-system disposal method: trace ownership
  before declaring a leak. Preserve refractive ordering when sharing a copy.
- `src/postprocessing.js` reports four full-resolution colour targets plus depth,
  36 bytes/pixel for the main chain alone. At 1920×1080 that is approximately
  71.2 MiB before mirrors, fog, shadows, textures and swapchain. Measure each
  pass and safely reuse lifetimes; do not infer total GPU memory from this number.
- A cooperative 3–8 ms world deadline cannot interrupt a single expensive
  generator step. Measure the longest indivisible steps, first buffer uploads,
  material/pipeline creation and renderer traversal separately.
- A 320 MiB tree page cap does not bound decoded images, retained workers,
  region descriptions, shadow targets, photographs or post-processing history.
  The current admission policy also permits an over-budget tree when no matching
  impostor covers it (`uncoveredAdmissions`). Measure this exception; first
  ensure fallback coverage, then enforce bounded admission without deleting trees.
- The 900p-equivalent floor already exists. Audit actual drawing-buffer sizes,
  CSS/DPR, render targets, texture mip choices, FXAA and tier history before
  adding another resolution controller.
- Meshlet foliage remains experimental. Current production uses BatchedMesh;
  paired leaves can increase triangles and preprocessing. Follow the verified
  restrictions in `../webgpu-port/MESHLETS.md` rather than assuming a free gain.

## 3. Visual contract

Use the existing wet-road, architectural-material, glass, forest, fog and
lighting references in `docs/art-direction/REFERENCE-FIRST.md`, plus a new
shot deck for this brief. Before any new visual asset, generate and inspect the
required ImageGen reference. Keep concepts, diagnostics and real gameplay in
separate evidence folders; concept images never occupy an after-image slot.

| Layer | Required look | Reject |
| --- | --- | --- |
| Image and composition | Sharp driver-scale detail, deliberate highlights, dark but readable shadows; high-quality cockpit framing | Pixelation, oversharpened outlines, crushed-black façades, grey veil over everything |
| Atmosphere | Neutral blue-grey air; continuous depth/height falloff; dark forested ridges with fog between layers; slow moving mist | Green fog, a clear bubble around the car, a solid fog wall, pale mountain trees, flashing sky |
| Lighting | Cool ambient fill, warm/red practicals with visible pools on nearby surfaces; connected lamp lenses/cones; softened contact shadows | Emissive dots without illumination, unlimited shadow lights, bloom substituting for real lighting |
| Surfaces | Asphalt aggregate, broken edge and crown; layered damp masonry, metal, timber and rock; worn road markings | Universal gloss, white water patches, tiled dirt stamps, identical noisy textures on every object |
| Vegetation/terrain | Dark full crowns, irregular clusters, volume near the road, rooted overgrowth and believable terrain relief | Sparse stick grass, sudden crowns, bright flat stickers, plants rooted in clean asphalt, smooth empty plains |
| Weather | Fine varied streaks visible in light; real receiving surfaces, puddle ripples and tyre spray; windshield beads and rivulets | Uniform white screen lines, rain inside shelters, abrupt weather switches, looping bead wallpaper |
| Sound/vehicle | Quiet layered cabin, credible motor/load/slip relationships, weight transfer and predictable steering | Harsh constant rain, obvious repeating motor rhythm, loud impacts, animation disconnected from wheel contact |

Preserve the fixed large county, destinations, frozen addresses, discoveries,
local photos, camera/radio/controller behaviour and the wet deserted atmosphere.
Second Bell remains the specifically approved optional narrative slice; it does
not expand this work into general NPCs, population, animals or crowd ambience.

## 4. Preload, stream and compute ownership

The browser remains responsible for simulation, input, rendering and audio.
CDN delivery supplies immutable bytes, not remotely rendered frames. A server
round trip must never decide whether the road under the car exists.

| Payload/work | When | Implementation decision |
| --- | --- | --- |
| Small county navigation/discovery index, road identity and exact safety support | Before play | Retain the validated global road/height core initially. Quantify its size before setting the regional split. If it dominates the target, design a separately gated safety-corridor format; do not silently substitute coarse collision. |
| Jolt, car/cockpit, essential road/foliage/glass materials, basic sky and audio unlock | Before first playable frame | Parallel essential fetches; prepare only material families needed for the actual random start; reuse shared resources. |
| Complete local opening | Before play | Preserve the existing 220 m all-direction coverage and first completed GPU-frame fence. Include reversing and mirrors. |
| Parcel detail, local pavement detail, building shells/interiors and regional vegetation recipes | Ahead of travel | Spatial content-addressed packages with seam halos, bounded concurrency, cancellation and version checks. Existing ordinal gzip parts are not spatial regions. |
| Expensive deterministic static mesh generation | Offline where suitable | Bake reusable building/terrain groups and LODs. Worker decode of transferred typed arrays; use existing Meshopt support when measured beneficial. |
| Tree work and resource staging | Local bounded workers/queues | Reuse worker pool and existing identities. Never add an unbounded worker or unique mesh per decorative item. |
| Fine materials and destination-specific art | Before they become distinguishable | Load a usable representation first, then budgeted high-quality detail before entry to the clear view. No blurry near-road texture first impression. |
| Radio, photo library, controller, encounter audio | On demand/approach | Do not block the ordinary start on optional external services or all distant audio. Preserve user-gesture audio rules. |

Packaging must preserve parcel appearances, road/physics parity, one immutable
release identity, shared links and saves. Test cached core plus stale package,
network timeout, aborted decode and return to a recently evicted region.

## 5. No visible spawning: enforce readiness, not just distance

Introduce an explicit tracked lifecycle per region/resource family:
`requested → fetched → decoded → CPU-prepared → GPU-ready → published → retired`.
Keep stable identities and epoch checks so cancelled work cannot publish later.
Resource readiness includes material, shadow/depth and required auxiliary-view
variants; a resolved download is not a ready draw.

Four representation layers share the same world identity:

1. Permanent/cheap terrain, road safety support, horizon, building and forest
   recognition forms. They provide a coherent view during optional misses.
2. A predictive preparation band outside discernible detail, covering velocity,
   heading, turn choices, reverse, mirrors, crest sightlines and rapid camera look.
3. A transition band where the replacement is already ready. Match silhouette,
   albedo, normals and shadow response; use short spatially stable masked/dithered
   blends only if they do not shimmer. Never fade an entire nearby building in.
4. Complete nearby detail and physical routes, pinned while occupied or required
   by a photo/camera transaction.

Lookahead is based on measured end-to-end preparation p95 × travel speed plus
turn/braking/crest reserve, bounded by memory, not a fixed magic radius. Prepare
both plausible exits before a junction; keep reverse coverage. If the system
cannot meet the deadline, spend less on distant optional detail while preserving
the existing form and drivable surface. Do not enlarge the whole resident world,
teleport, slow the car invisibly or increase fog until it becomes a wall.

Admission prioritises driving surface/support, then silhouettes, then façades/
trees, then small decorations. Publish dependent road, shoulder, foundation and
visible site access coherently. Keep exact owner coverage while replacing road
fallbacks; no duplicate z-fighting decks or grass covering an absent road.

GPU preparation is a separate critical task. Previous `compileAsync` experiments
had target-dependent glass errors and extra startup wait. Do not restore that
code blindly. Build and test a bounded adapter using supported pinned renderer
APIs, correct render-target context and no blocking queue fence during driving.
Account for bytes, actual CPU time and worst single operation, not only job count.

Fog is the last layer of concealment. Maintain a single optical-depth contract
across material haze, volume air, cloud horizon, terrain, vegetation and proxies.
Test visibility at night, in headlights, above the valley and in mirrors: bright
objects can remain visible through fog that hides dark ground. Lighting and fog
quality must not disagree on the visibility used by streaming admission.

## 6. Stop deterioration over time

Capture a 45–60 minute reproduction before changing ownership. Separate:
CPU work/GC; GPU/driver backpressure; queue starvation; allocation retention;
thermal/power behaviour; and adaptive quality ratcheting. Parking recovery is a
diagnostic scenario, not the only benchmark.

- Inventory each geometry, material, texture, render target, decoded audio buffer,
  object URL, event listener, worker job and cache: owner, live bytes, cap and
  retirement trigger. Distinguish CPU estimates from real device memory.
- Use reference ownership for shared assets and bounded LRU for region detail.
  Dispose abandoned/failed work; do not dispose assets still used by another tile.
- Preserve the two-frame GPU submission limit, 121 resident tile cap, steady
  81-tile window, finite lights, existing worker counts and tree page reserve.
  Any new buffer must have a numeric budget before it can be enabled.
- Check buffer pooling fragmentation and high-water retention, not just object
  counts. Repeated photo capture, view changes, resize and volume tier switches
  must return to a plateau after GPU work completes.
- Remove hot-path allocation and move the measured indivisible construction
  steps off-thread/offline. Do not introduce forced GC or periodic world resets.
- One quality controller owns tier/resolution policy with hysteresis and bounded
  probes. Streaming spikes must not permanently ratchet the image down. Restore
  pixels before fine scene detail when sustained headroom returns.

## 7. Sharp materials and abundant vegetation

First make the actual displayed image match the existing quality contract.
Record CSS size, drawing buffer, each effect buffer, DPR and final presentation
filter. Distinguish low-resolution geometry rendering from coarse mip levels,
alpha cutout shimmer, aggressive FXAA and fog washout.

Keep the 900p-equivalent/native-small-screen floor. Reduce optional work first:
mirror/reflection update cost, far shadows, volumetric sampling and fine distant
geometry. Protect near-road surface detail, cockpit clarity and continuous tree
coverage. A lower stable frame-rate tier is preferable to silently turning the
game into a pixelated image; expose a simple quality preference if needed.

Evaluate anti-aliasing in a moving rainy forest, not a static screenshot. Start
with the current FXAA baseline; qualify an available pinned alternative or a
bounded temporal resolve only if velocity, disocclusion, wind, droplets and
camera cuts are correct. No assumption that an FSR/DLSS-quality solution exists
as a drop-in Three.js addon. Reset history for photos, recovery, resize and cuts.

Admit mipmapped KTX2/Basis textures through Three's loader after per-adapter
transcode and visual checks; use suitable high-quality encoding for normals and
alpha leaves. Record GPU-format support and a bounded fallback. Pack compatible
linear roughness/AO/metalness maps; albedo stays sRGB. Do not simply downsample
all source art or load both full uncompressed and compressed copies permanently.

Use a compact material library: wet asphalt, aggregate/repair, road paint,
concrete/plaster, brick, corroded metal, timber, stone, soil, foliage and glass.
Calibrate real-world texture scale, normal intensity and roughness in common
lighting. Combine macro weathering with micro relief; seamless does not mean
visibly repeated. Drainage, joints, run-off and shelter drive stains. Rooted
plants belong in soil, joints and broken edges. Hero silhouette/profile changes
use geometry; distant relief uses filtered normals. Avoid costly displacement
on every surface and full shader noise stacks on every pixel.

Maintain forest mass using shared, species-consistent near/mid/far forms with
matching wet colour and crown volume. Reduce alpha overdraw and shadow cost,
not merely leaf count. Keep sparse hero 3D shrubs/rocks among varied stand-ins.
Use existing coherent wind; no high-frequency shaking. Grass should cover the
ground through overlapping layers without turning every blade into a collider.

Meshlets get a separate A/B decision: compatible opaque rocks/bark first,
selected foliage next. Keep paired-leaf preprocessing offline if viable; measure
extra geometry, upload, traversal and all views. Require a meaningful bottleneck
win (initial gate 10%) with no p95/p99, memory or silhouette regression. Preserve
the ordinary batched path for unsupported materials, glass, water and the driver.
No whole-world switch merely because the addon exists.

## 8. Lighting, air, water and post-processing

Use one colour-management chain with explicit linear inputs and one AgX/display
conversion. Audit HDR exposure, grading and bloom in isolation. Current post
order already exists; do not stack a second cinematic pipeline on top.

Use bounded shared overcast/environment lighting and pooled practical lights.
Static site light transport/AO/probes can be baked only where their saved bytes
and decode cost are favourable; this is optional lighting data, not a return to
the previously abandoned whole-world Cycles bake. Headlights and nearby walls,
rails and trees need consistent shadows/illumination. Reuse shadow work across
mirrors; do not add a shadow map to every lamp. Decide shadow range/texel density
with a moving cockpit comparison, not by increasing map size everywhere.

Keep sky and fog noise spatially continuous and slowly advected, with stable
crossfades and no visible volume bounds. Preserve the cloud-binding and cabin
precision fixes. Mountains and distant trees keep dark intrinsic colour; air
between layers provides depth. Avoid rendering fog twice on translucent objects.

Road water is a material state with plausible darker wet diffuse response,
controlled Fresnel and local roughness. Use bounded selective screen-space
reflection only where it contributes, with sky/probe fallback at screen edges
and disocclusion; do not reflect through hills or make all asphalt a mirror.
Lake/sea shorelines need depth/shore colour and small normal motion, not opaque
white patches. Water recovery and bridge surface ownership must stay unchanged.

Use soft highlight bloom, subtle halation, fine grain and restrained motion blur.
Do not blur the cockpit/HUD, obscure steering, or use blur as a streaming fix.
Driving DOF remains off; photographic DOF stays in the camera. Check readable
shadow detail and stable exposure while passing lamps and under bridges.

## 9. Windshield and rain as a connected system

Retain the current car-space glass, wiper pivots and surface binding. Upgrade
only after profiling: the game already has shader beads, moving drops, clearing
masks and refraction, so a generic full-screen rain overlay would be a regression.

Prototype a bounded surface-space wet-film field (initial candidate 256×128 or
512×256, 15–30 Hz with smooth presentation). Simulate accumulation, gravity along
the inclined pane, speed-dependent airflow, bead merging/rivulet paths and
residual film. This is a 2D approximation; no thousands of rigid-body droplets.
Compare it with a cheaper analytic variant and choose by rendered motion and cost.

Wiper geometry and clearing share the same swept area/time. Leave a thin
imperfect film, subtle edge accumulation and credible re-wetting; no perfectly
clean alternating triangles. Keep both blades aligned to the actual glass.
Refraction affects the outside scene through the pane, never the dashboard/UI.
Reuse one appropriate opaque-scene source per view where ordering permits;
avoid recursive copies and extra full-scene renders. Freeze/restore correctly
around photos, mirrors, camera switches and resize. Chase-view body glass uses
the cheaper physical wet response.

Outdoor rain uses the existing bounded GPU field as a baseline. Evaluate varied
lit streak quads only where one-pixel lines fail at motion. Share storm intensity,
wind, wetness, shelter and surface type across streaks, glass, ripples, spray,
traction and audio. Use a local receiving/shelter field so rain and splashes do
not pass through bridge roofs or covered halls; avoid per-drop CPU raycasts.
Tyre spray comes from wet wheel contacts and speed, with a fixed pool. Crossfade
all precipitation and snow transitions. Thunder/lightning stay sparse, varied
and distance-delayed; preserve the user's preference for quiet, non-harsh sound.

## 10. Sound and driving

Keep Jolt authoritative for suspension, tyre contact, drivetrain and impulses.
Tune the current 1,350 kg sedan as a coherent vehicle rather than adding another
physics engine. Keyboard and phone input share intent, with predictable steer
rate and feedback; do not reinstate unsolicited automatic countersteer.

Use repeatable acceleration/braking/slalom/skidpad/crest/landing fixtures to
calibrate spring travel, damping, anti-roll, tyre slip and wet-grip curves. Retain
S/down reverse, Space handbrake and Dot's service-brake mapping. Drifting should
come from controlled rear slip and weight transfer; no sideways force injection.
Suspension should compress/rebound without endless bounce. Do not increase the
normal speed cap to the River of Hills proving tune. Test curb/rail strikes,
bridge joints, jumps, water and soft-fade recovery. Physics remains fixed-step
with render interpolation, bounded catch-up and consistent time ownership.

Extend the recorded bank already merged. Motor layers follow RPM and load with
smooth crossfades and appropriate cabin/exterior takes; check loop seams and
phasiness at constant throttle. Surface sound follows actual wheel contacts,
slip and wetness. Impacts remain very quiet. Do not duplicate sampled rolling
sound with synthetic layers that were deliberately removed.

For weather, audition licensed/CC0 field recordings against current shaped-noise
rain/wind. Prefer a few long, clean layers with asynchronous starts over short
obvious loops. Cabin rain stays low and band-pass filtered; optional wiper/glass
detail must remain restrained. Subtle empty-space rumble is distinct from rain.
Use bounded voices and shared gain/filter ramps. Share master volume and lifetime
with Second Bell; avoid multiple independent contexts holding buffers forever.
No new crowd/animal ambience. Validate headphones and ordinary laptop speakers,
radio coexistence, pause/tab transitions, decode failure and external outages.

## 11. Road design, locations and meaningful navigation

Validate PR #6 against its exact release before selecting it: full road/support/
junction parity, all 24 entrance/exit mouths and complete ordinary-control drives
in both directions. Existing successful lighthouse drives remain evidence; fix
demonstrated defects, not speculative road replacements. Reproduce the tiny
Keeper support discrepancy on the current atlas before repairing its cause.

Road rhythm should be legible from the driver's sightline: paired and unequal
bends, elevation reveals, curved forest sections, coast overlooks, believable
slip roads and town approaches. Preserve surveyed River of Hills geometry and
realistic design speed/visibility. Sharp theatrical bends on a high-speed road
are not a substitute for character. Use road-class radii, eased curvature,
camber/crown, supported shoulders, runoff/drainage, guardrails and tapered ends.
Forks need physical islands, markings and guided merge lengths; roadworks use
credible dividers/cones. Validate upper/lower bridges without camera blackouts.

First prove four small existing environments as connected vertical slices:

1. **Mere City arrival:** wet street, worn façades, practical-light pools,
   junction, shelter and useful photo stop. Stress cold building admission.
2. **Old-growth forest road:** dense moving canopy, uneven rooted verge,
   dark fog layers, winding pavement. Stress foliage/overdraw/LOD.
3. **Keeper Pier coast:** shore, lighthouse glazing, layered hills and wet
   access/return. Stress water/reflections, exposed sightlines and site support.
4. **Return Crossing underpass:** covered precipitation, height-separated
   surfaces, muted cabin reverb and optional Second Bell. Stress shelter,
   lighting, narrative timing and return-route continuity.

Each has reference imagery, matched native cockpit/chase pairs, a short moving
comparison and a complete rendered arrival/photo/exit journey. Gates 1–3 below
must pass before expanding visual density beyond these pilots. Then cover all
twelve sites and the existing city/village/coast/forest/country/badland/winter
families; North Meridian, Sad Hill and other iconic sites retain their own
spatial character rather than receiving one repeated campus kit.

## 12. Sequencing and decision gates

| Gate | Work | Exit evidence |
| --- | --- | --- |
| G0 — truthful baseline | CQ00–CQ02 | Exact source/release identity, repeatable routes, source inventory and reference shot deck; hardware results explicitly available or unavailable |
| G1 — stable session | CQ03–CQ04 | Long-run resource plateau, corrected demonstrated ownership defects, bounded queues, no progressive quality loss |
| G2 — complete world before visibility | CQ05–CQ10 | Regional format/parity, shorter measured startup, bounded offline/worker/GPU staging, zero missing near-road/support and zero late clear-view admissions on qualification routes |
| G3 — sharp moving image | CQ11–CQ12 | Protected resolution, mip/AA checks, no obvious foliage/marking shimmer, measured texture memory improvement |
| G4 — cinematic pilots | CQ13–CQ21, CQ24 | Four pilots meet material/light/air/water/rain/audio targets in motion within frame budgets; no reference-versus-game substitution |
| G5 — believable complete drives | CQ22–CQ23, CQ25, CQ29 | Handling/access regression pass, curved atlas qualified or explicitly withheld, all-site journeys and optional encounter lifecycle pass |
| G6 — integrated release candidate | CQ26–CQ28 | Cleanup, hardware matrix, 60-minute soak, functional regression, honest report and verified rollback |

Work can be prepared in dependency order without waiting on unrelated research.
Expensive visual features remain individually gated until the foundation passes.
The same shader/material improvement may apply globally, but dense placement or
new landmark treatment is expanded only after the pilots qualify. Library
upgrades are isolated experiments, never bundled with a major road release.

## 13. Targets, scope control and delivery

Proposed release targets are in VALIDATION.md; they are not present measurements.
Aim for sustained 1080p/60 on representative desktop hardware and a clear,
stable lower-cost tier for weaker supported WebGPU devices. Hardware classes
qualify the implementation; the adaptive policy uses observed work, not brand
allowlists. No unsupported universal “90%” performance score.

Each implementation change records: source/release hash, hypothesis, affected
files, before/after resource cost, native imagery/video, route evidence, failures
and rollback. Fix one causal class per reviewable change where possible.

Keep the existing release available until a new complete immutable atlas and
code pair pass. Do not mix assets from different bakes or move saved destinations
to fit a screenshot. Save format migrations require compatibility tests; prefer
none. Licensed scans remain outside Git unless their terms explicitly permit
the intended distribution. Built-in props remain the default asset baseline.

The final review must include a phone-readable report with embedded captures,
kanban state, before/after sliders and video where motion matters. Validate the
actual access path; private GitHub links alone are not a mobile delivery solution.
This planning pass creates documents only. Execution, integration and any later
deployment must report their own evidence rather than inherit this plan's goals
as achieved results.

Planning validation: the 30 task IDs are unique, dependencies are acyclic,
referenced current-source files exist, and local document links resolve. Only
CQ00 is complete; CQ01/CQ02 are ready and the 27 implementation/qualification
items remain queued. No runtime tests or fresh game captures are claimed by this
documentation-only change.
