# Full-game WebGPU port

This is the implementation plan, **not a completed migration**. Production is still WebGL; the existing WebGPU sector is an isolated prototype.

- [Plan, architecture, scope and rollout gates](PLAN.md)
- [35 dependency-ordered tasks](BACKLOG.json)
- [Verified r187 meshlet capabilities and experiment](MESHLETS.md)
- [Visual, driving, storage and hardware acceptance](VALIDATION.md)
- [Cleanup and rollback](CLEANUP.md)
- [Every source file's accountable workstream](WORKSTREAMS.json)
- [Hashed static source, asset and supporting-file inventory](INVENTORY.json)
- [Planning evidence and remaining prerequisites](PROGRESS.md)

Validate static coverage with `node docs/plans/webgpu-port/audit.mjs` from the repository root. No merge or deployment is part of this work.
