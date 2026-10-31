# Reality audit — final candidate

All six final captures use build `/assets/index-Ba6oXYzr.js`, seed `evergreen`, a 1200 × 600 landscape viewport and the same software WebGL browser session. No page errors or console errors occurred. Metadata and exact weather/camera state are in `reality-audit-after.json`. Software-rendered screenshots do not establish phone frame rate.

## Confirmed visual improvements

- **Cliff, z −2900:** the conspicuous repeated vertical stone grid is substantially reduced. The isolated stone that appeared to hang over the cutting in the first two iterations is absent in the final screenshot. The terrain shape and broad green/rock composition remain unchanged, making the comparison meaningful.
- **Rejected woodland playground, z −57480:** the old isolated playground has been removed and the site is again continuous vegetation. State identifies the replacement module as `wild_field`.
- **Qualified playground, z −17800:** the enclosure reads as a small recreation site, with a low boundary, equipment and a sidewalk nearby. There is no exposed tall foundation slab in this view. A grounded access path, bench and bin are implemented; they are small and partially obscured at this driving distance, so the screenshot does not demonstrate every detail equally well. The planner reports a village region rather than the former remote forest.
- **Diner, z −82440:** the final two-row parking layout has clearer stripes and a clear central approach. The building is set well behind the road and has an identifiable illuminated roadside sign. The wider flat grading core prevents an obvious severe cliff edge under the compound in this sample. Both wet and dry captures were taken.

## Remaining realism gaps

1. **Village spatial identity remains weak.** `audit-after-village.jpg` still shows individual dark buildings separated by large empty frontages along an unusually broad road. A hall/shop/shared forecourt or green does not read as a coherent center. The settlement grammar in `src/settlements.js` still needs public-space relationships, rather than simply more objects.
2. **Diner is still a generic rectangle in a generic rectangle.** Better markings fix legibility, but the uniformly flat asphalt compound and hard grass edge remain visually synthetic. Distinct pedestrian frontage, entry geometry, service area, drainage and irregular wear would contribute more than adding extra parking rows. The low dark perimeter edge is visible; the image alone does not establish that it is floating.
3. **Playground's wider settlement context is not visually established by this camera.** The sidewalk is a useful cue, but no homes, school or lodge appear in the view. Contextual planner association is stronger than before; a reverse approach or broader route sequence is still needed to validate that the player perceives it as part of a place.
4. **Landscape fidelity remains below the supplied reference.** Foliage has conspicuous repeated silhouettes and uneven sparse crowns. Grass reads as upright uniform strips near sidewalks, while distant ground is very smooth. The cliff's repeat pattern is improved, but it still lacks convincing geological strata, talus and vegetation transitions. This pass does not justify calling the world photorealistic or matched to Slow Roads.

## Evidence files

- `public/review/audit-after-village.jpg`
- `public/review/audit-after-cliff.jpg`
- `public/review/audit-after-old-playground.jpg`
- `public/review/audit-after-playground.jpg`
- `public/review/audit-after-diner.jpg`
- `public/review/audit-after-diner-dry.jpg`

These are a bounded visual regression sample, not a full seed, season, mobile-performance or road-network audit. New industrial campuses and nuclear facilities are not shown and have not been validated by this report.
