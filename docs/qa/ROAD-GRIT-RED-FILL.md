# Gritty roads and broad red research bays

The user asked for gritty asphalt and less polished reflections, plus a few areas where broad red fill makes the entire scene read red. Existing warm lamps and the natural cool night sky remain elsewhere. No blue practical light is added.

The [four-panel reference](../../public/review/road-grit-red-fill-reference.png), original `exec-de954f02-bc83-4cc3-810d-17f5d7b474fb.png`, was generated and inspected before this revision. It is concept art, not gameplay. Actual evidence is in the [new comparison gallery](../../public/review/road-grit-red-fill.html) and [PDF](../reviews/road-grit-red-fill-before-after.pdf); earlier campus reviews remain historical records.

## Road material response

The baseline already contains asphalt/gravel albedo, crack maps and substrate relief. The defect was the wet layer: Three.js initializes its clearcoat normal separately from the perturbed substrate, leaving a smooth reflecting coat above the visible grain.

`src/surfaces.js` now gives that coat the aggregate normal, varies coat roughness/coverage and retains small irregular puddles. Filtered fine and intermediate grain affects road color, roughness and shallow relief across the lane. The existing gravel sample supplies height; asphalt albedo is not reused as bump. The same road material supplies highway and connected destination roads.

`src/pavement-materials.js` makes the existing hall/apron asphalt maps contain correlated aggregate that survives mip filtering. Crack relief layers onto the aggregate normal; the wet coat follows both. World-metre UVs, mipmaps, anisotropy and pixel-footprint filtering retain distance stability. Double-sided concrete keeps the stock face-direction behavior. Snow covers the final color/roughness and removes the wet coat.

There are still four main-road shader texture reads and two shared four-map pavement sets at 512 px. No texture, sampler, geometry, collision surface or rendering pass is added for grit. Wetness and snow remain live shared uniforms. Visible relief is shading detail, not an uneven physics mesh.

## Two deliberately red areas

North Meridian's instrumentation sector and Hollow Relay's process bay gain opposing wall-mounted red panel fittings. Each pair reuses the two existing frontage/bounce spotlights as broad diffuse area proxies, with horizontal cones reaching walls, floor and roof. Their constant-falloff diffuse contribution has no direct specular or clearcoat lobe; filling the room red need not create another bright mirror image on the road. This is scene lighting, not a postprocessing tint.

The final panel radiance is 32 per proxy. An initial 1.6 setting activated correctly but was too weak after material albedo, BRDF and cone attenuation; actual night captures rejected it. A finer intermediate grain scale also replaced a coarse reflection pattern that read as small ripples. Those rejected views remain local diagnostics and are excluded from publication.

Zone descriptions rotate and elevate with the campus. Four-metre lateral fades end at the closed walls; longer along-room fades allow a gradual entrance transition. Selected-zone intensity updates every frame between fixture-ranking refreshes. Disabled lighting or retired site metadata removes the fill. Only these two covered sectors request it; ordinary road views do not activate red fill.

The panel geometry adds 192 triangles to each relevant site, without new colliders, materials or textures. North stays within its existing limit at 84,618 triangles including its two admitted records-model counts, and 62 colliders. The fixed local-light pools remain twelve lights: four practical spots, two frontage/bounce/fill spots, four point spills and two beacons. Local shadow maps, environment-probe bakes and rendering passes are unchanged. Hardware FPS parity is not established.

## Validation and actual views

The 35-check quick suite, renderer ownership/budgets, snow, terrain/fog and production build pass. Material checks cover live uniforms, deterministic shared maps, clearcoat/substrate normal coupling, snow ordering, resource disposal and unchanged texture/fetch budgets. Eleven diagnostic WebGL shader variants compiled successfully during development. Final gameplay reports also reject shader/render errors.

Area tests cover both transformed room bounds and elevation, the two reused diffuse-only lights, lateral/vertical limits, movement between fixture-ranking ticks, disable/eviction and deterministic source identity. Existing lighting/cache tests and annex-inclusive campus budgets pass. Vehicle routes and collision descriptors remain unchanged.

Four overcast-day and four foggy-night comparison pairs use actual 1280 × 720 Chromium/SwiftShader output at seed `evergreen`: the checkpoint road, a highway surface inspection, and the two red bays. The highway closeup alone uses a clearly labelled QA camera at 1.1 m, with the production renderer, chase FOV and native headlamps. Other views use normal cockpit/chase cameras. The red-sector car poses are North `(-92,22)` and Relay `(-94,15)`, both looking along local negative Z with a small upward head tilt.

Baseline game source is commit `497b462`, complete `src/` SHA-256 `ec21bd67569dc00932a96cd56f799bb95b54584c067bce9887ea9137774f7318`. The final candidate digest is `87c0bd1a458398b7704cf900d5d0c5fbb06393e48f6b1e65010c0dfa63c1320d`. Source-equivalent reused gate frames retain their original provenance; fresh baseline poses came from an isolated checkout. Candidate reports record parent HEAD, complete source digest, per-frame camera/weather/recovery state, actual light colors/intensities/decay and per-image visual-review hashes. The digest includes new untracked modules at capture time. Screenshot pixels are unchanged.

Reproduce captures and publish only the inspected exact source:

```sh
CAPTURE_LABEL=after node tools/capture-road-grit-red-fill.cjs
CAPTURE_LABEL=after-night node tools/capture-road-grit-red-fill.cjs
python tools/make-road-grit-red-fill-review.py --reviewed-after-sha <exact-src-sha256>
```

`CAPTURE_PROJECT` selects a clean baseline checkout. `CAPTURE_FRAMES` selects bounded recaptures. Publication requires matching requested poses, camera/FOV/weather, complete error-free captures, unchanged source, approved image hashes and passing source-bound validation. It also verifies that exactly two actual diffuse-only red fill sources are active in each bay and none at the road-only views. Software captures do not establish hardware FPS or physical continuous-driving evidence.
