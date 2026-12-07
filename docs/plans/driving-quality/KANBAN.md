# Driving quality kanban

Updated 23 November 2026. Feature branch `perf/clearer-faster-curved-drives`.
Main baseline `c237fe6`; preserved startup commit `c2b1055`.
[Detailed review and evidence](REPORT.md).

Implementation and local validation are complete. Saved in
[draft PR #1](https://github.com/raagulmanoharan/everlane-/pull/1).
The items below remain open; they are not counted as validated hardware performance.

## Open

| ID | Item | Acceptance |
| --- | --- | --- |
| L03 | Hardware startup and sustained performance | Measure first completed frame, frame-time percentiles and recovery after heavy areas on hardware GPUs; no spec-based exclusions or unmeasured “90%” claim. |
| L04 | Spatial regional downloads | Deliver nearby regional pavement/parcel packages while retaining complete collision and junction readiness. Current remaining atlas is still global. |

## Done

| ID | Result |
| --- | --- |
| V02 | Production build and final captures reviewed; evidence committed and review branch pushed in draft PR #1. |
| B01 | Read AGENTS.md, fetch main, preserve existing work, create feature branch and recoverable candidate. |
| D01 | Identify pixelation: prior 540p-equivalent floor and competing adaptation controls. |
| D02 | Protect 900p-equivalent/native-small-screen clarity; reduce scene work first, settle it, then pixels. Restore pixels before detail. Policy tests pass. |
| L01 | Trace startup CPU, downloads and actual completed frame. Repeated empty countryside generation was measurable; GPU/software timings distinguished from downloads. |
| L02 | Cache empty plans; overlap car/driver/HDR loading; warm shared textures during terrain construction; losslessly reduce the map transfer by 10.23 MiB. No lower-resolution textures or incomplete opening. |
| R01 | Measure road curvature within the 160 m driving view; fit stronger class-specific curves; preserve structures and addresses. |
| R02 | Complete atlas seal, 225 road sections selected locally and rollback exercised. Four validation gates and 12 engineering drives pass. |
| V01 | Native camera/UI/photo checks, eight final-start drives, six bend drives and streamed trips both ways pass. Final isolated forest drive has zero coverage gaps or late publications; resource cap respected. Rare long CPU updates remain recorded. |
| S01 | Requalify random starts for bends and resource cost. Reject expensive Pine 479 and West 185/338/342. Select Pine 526 and West 391; keep history IDs and both directions. |

## Existing issues / measurement limits

| ID | Issue | Evidence |
| --- | --- | --- |
| E01 | Keeper Pier support tolerance | 0.0503546559 m vs 0.05 m; reproduced before this branch. |
| E02 | Hardware FPS unavailable in this workspace | Chromium uses software WebGPU. Functional screenshots and CPU workloads are not Windows/Mac FPS parity. |

No new visual assets or dependencies. No migrated photographs, discoveries or
site addresses. The complete 220 m opening, 81-tile steady window, 121-tile
resident cap, wet deserted atmosphere and native controls remain the contract.
No merge or deployment is part of this review branch.
