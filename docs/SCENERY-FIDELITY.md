# Scenery fidelity iteration

The user's goal is a believable continuous drive with the material coherence of Slow Roads and the quiet, lived-in emptiness of liminal places. This pass began with actual Slow Roads 2.4.2 captures across green, autumn, winter and overcast conditions. See `SLOW-ROADS-VISUAL-AUDIT.md`; these are reference screenshots, not copied game assets. A separate ImageGen four-season concept at `/workspace/generated_images/exec-d598c144-69ea-4c04-8cd0-b5751b76cb97.png` is an art-direction target, not gameplay evidence.

## Visible problems and corrections

The original renderer abruptly replaced crossed whole-tree image planes with only the nearest six full trees on touch devices. Grass also disappeared at a hard distance. Those changes were visible during driving and camera turns. The new renderer uses instanced three-dimensional geometry throughout its visible tree corridor, anchored to seeded tree identities. Full and reduced geometry overlap through complementary dithering, with a separate broad distance fade. Details are prepared outside that reveal distance; camera orientation does not choose tree placement or generation.

The initial integrated candidate compiled without errors but was rejected visually. Its reduced oak/pine canopies were too sparse and its soil shoulder formed a broad straight stripe. Evidence remains in `artifacts/scenery-iteration-1/`. The revised tree package preserves both crossed leaf orientations when reducing clusters, retains the pine library preset's actual needle structure, and accounts for alpha loss in distant mipmaps. Crown motion uses a shared world wind vector; trunks stay rooted. Oaks thin seasonally while pines retain their structure.

The old ground image was predominantly moss and earth. Ground now uses the CC0 Grass 004 photographic surface, with fine THREE.Terrain grass clusters for raised blades. A narrow gravel fringe blends into the same grass samples on both sides of the road mesh boundary. Forest-floor texture follows actual canopy coverage; seasonal litter does not colour every field. Asphalt has restrained aggregate variation, worn paint and darker tyre tracks through winter slush.

A second integrated candidate was also rejected: its textured grass cards were too saturated and read as repeated planted clumps. The final grass returns to real tapered strand geometry, with more blades per tuft, readable strand width, a smaller height and a ground-matched root-to-tip palette. `artifacts/scenery-iteration-2/` preserves that comparison. The accepted third smoke build is `index-BaDABj7b.js`. Its grass remains shorter and quieter than the lush reference; matching the reference's full density and polish is still an art-direction goal, not a claim established by this pass.

Village cores gain worn paving and small curbs with driveways left open. Stone boundaries have irregular coping and grounded bases; steel barriers have folded beams, supporting posts, bolts, reflectors and terminal details. Shared seasonal uniforms put snow on upward-facing surfaces and darken wet stone. Empty shelters, closed buildings and open approaches provide the place-specific context; random clutter is not used as a substitute for it.

## Continuity and limits

The normal terrain reserve is 81 chunks. A retention band allows old edge chunks to remain while replacements are prepared, with a 121-chunk cap. Initial textures, tree assets and terrain are ready before the loading screen clears. The initial streaming regression covered 12.98 km, 8,176 retained-tree comparisons and an exact return, with 89 peak chunks and new trees appearing in the prepared reserve at least 246.4 m away. The tree reveal ends at 235 m. See `SCENERY-STREAMING.md` and `artifacts/scenery-streaming-results.json`.

Offscreen geometry is prepared and retained within a bounded reserve; drawing the entire infinite world is neither required nor possible. Distant geometry still uses levels of detail and a smooth fade. Static screenshots alone cannot establish motion continuity or physical-phone performance. The browser suite separately checks identity through camera turns and travel, isolated wind motion, seasonal states, resource bounds, shader errors and the desktop shadow/AO path.

## Reproduction and evidence

- `tools/living-trees/generate.mjs`: EZ-Tree asset generation and reduced geometry.
- `tests/vegetation-assets.mjs`: asset structure/coverage validation.
- `tests/scenery-streaming.mjs`: deterministic preparation, retention and revisit checks.
- `tests/scenery-fidelity.cjs`: integrated browser and seasonal capture scenarios.
- `tests/scenery-wind-pixels.py`: isolated motion pixel evidence.
- `public/reference-study.html`: attributed reference captures beside the current game screenshots.

The ground and tree packages preserve their source hashes and licenses in `public/assets/SCENERY-SURFACES-LICENSE.txt` and `LIVING-TREES-LICENSE.txt`. The uploaded car and both camera modes remain in use.
