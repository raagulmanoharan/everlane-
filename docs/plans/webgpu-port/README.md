# Full-game WebGPU port

The complete game now boots on the native WebGPU candidate branch. **The migration has not passed its release gates.** Production is unchanged. Visual, journey, persistence, meshlet and hardware qualification remain tracked separately.

- [Moving meshlet foliage, actual views and the incomplete rendered-journey gate](REVIEW-04.md)
- [Foliage comparisons and fresh review gallery](evidence/review-04/index.html)
- [Previous material iteration, save compatibility and gates](REVIEW-03.md)
- [Latest local material before/after sliders](evidence/review-03/index.html)
- [Matched WebGL/WebGPU coastal/city lighting review](REVIEW-02.md)
- [Local WebGL/WebGPU comparison sliders](evidence/review-02/index.html)
- [First native cockpit/chase comparison and critique](REVIEW-01.md)
- [Open the before/after sliders](evidence/review-01/index.html)

- [Plan, architecture, scope and rollout gates](PLAN.md)
- [35 dependency-ordered tasks](BACKLOG.json)
- [Verified r187 meshlet capabilities and experiment](MESHLETS.md)
- [Visual, driving, storage and hardware acceptance](VALIDATION.md)
- [Cleanup and rollback](CLEANUP.md)
- [Every source file's accountable workstream](WORKSTREAMS.json)
- [Hashed static source, asset and supporting-file inventory](INVENTORY.json)
- [Current implementation evidence and remaining gates](PROGRESS.md)

Validate static coverage with `node docs/plans/webgpu-port/audit.mjs` from the repository root. No merge or deployment is part of this work.
