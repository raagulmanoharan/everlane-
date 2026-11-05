# Coastal material and terrain refinement

Baseline: c18ef52 on feature/webgpu-mere-court. Keep the prototype isolated; no production changes, merge or deployment. Reuse the frozen site and existing admitted CC0 scans. `concept-only.png` is ImageGen reference exec-674f1a26-7ca5-41d6-9dc2-6de25f3dea37, not gameplay.

1. Capture seven fixed 1600×900 views before changes: pier, keeper entrance, rocky waterline, forest floor, coastal rise, water and keeper dusk.
2. Replace stretched architecture UV sampling with metre-scale world projection, normal/roughness detail, damp lower walls and restrained runoff/weathering. Preserve signs, windows and light emitters. Correct demonstrated local geometry defects.
3. Give shoreline rocks a smoother irregular silhouette and the admitted rock PBR set; keep original placement and the tide line. Add soil-rooted ground breakup with bounded shared instances.
4. Derive deterministic terrain relief without changing saved source samples; protect existing roads, foundations, island and pier. Re-anchor trees/groundcover to the candidate terrain. Add slope-dependent rock/soil materials and near detail.
5. Retain soft mist but make hill relief visible. Avoid uniform blue wash and invented noise clouds. Keep the existing photographic sky and subdued warm practical lights.
6. Capture the identical camera set, inspect all frames, iterate demonstrated defects and keep comparison evidence. Verify road/foundation protection, deterministic finite heights, shader/assets/build, resource counts and repeated renders. No hardware FPS claim from SwiftShader.
7. Save a phone-readable gallery and push the feature branch.
