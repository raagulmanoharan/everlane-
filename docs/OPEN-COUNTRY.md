# Open country and desktop rendering

Pasture and wild-meadow profiles join the existing countryside biome selection. Two of the five countryside profiles are open grasslands; countryside anchors occur with a 43% probability outside the opening sequence. Each anchor is independently seeded, so this is a distribution rather than a fixed itinerary. C2 region blends preserve smooth transitions. Open cores have no ambient tree scatter, roadside place modules, billboards, utility poles, flyover loops or scattered boulders. Houses and gardens remain in settlement regions.

Field elevation combines two noise scales (180/260 m and 70/110 m) around the safe route elevation, blending into the existing road shoulder. Terrain visuals, grass grounding and vehicle collisions use the same height function. Lakes and route structures retain their existing rules.

Grass has twenty curved, tapered, twisted ribbons per tuft, each with four segments: 160 triangles, equal to the previous simplified tuft. Seeded root offsets, height, lean and orientation vary the silhouette. Regional tallness blends continuously. Wind is calculated in world space and transformed into instance space so rotated tufts bend consistently. Traveling gusts increase with climate wind; roots stay anchored. Open meadows use a higher tuft density; other regions retain their existing instance budgets. Instancing, bounded chunk pooling and distance fades remain in use; fade now spans 42–85 m.

Desktop rendering is the product target: desktop vegetation/postprocessing/cockpit paths, 2048 shadow maps, 256 environment probe, pixel ratio up to 1.5 with native-resolution floor. Dynamic resolution can reduce supersampling under load but no longer deliberately undersamples desktop pixels. No extra texture downloads were added.

Validation: meadow geometry and six region cores across three seeds; 100 km region continuity/cache checks; terrain seams, relief, roadside barriers, utility lines, place suitability, existing neighborhood dressing and buffer pooling. Desktop browser captures and wind-frame comparison are recorded in artifacts/meadow-review.json. Software WebGL is not a GPU performance benchmark.
