# The Minute You Keep · Team handoff

Planning copy. No V7 code, gameplay result or reviewer approval is implied here. On the active game branch, update this file after each task alongside the existing registers. Keep the source package on the docs branch as a reference.

**Next task** · 00. [Start here](README.md) · [Task contracts](CHAPTERS.md) · [Acceptance](ACCEPTANCE.md)

| Task | Deliverable | Dependency | State | Owner, evidence and blocker |
|---|---|---|---|---|
| 00 | Baseline drive, integration inventory, shot feasibility | Existing game | Open | Unassigned |
| 01 | Opt-in full-hour rehearsal, save and trace fixtures | 00 | Waiting | |
| 02 | Absence, 00–12 | 01 | Waiting | |
| 03 | Familiarity, 12–25 | 02 | Waiting | |
| 04 | Reconstruction, 25–38 | 03 | Waiting | |
| 05 | The extra minute, 38–52 | 04 | Waiting | |
| 06 | Recognition, 52–60 and return | 05 | Waiting | |
| 07 | Full run, route matrix, performance and blind review | 06 | Waiting | |

## Copy this section for each handoff

- **Task / owner / date** ·
- **Brief SHA / game base / current commit / actual preview SHA / dirty paths preserved** ·
- **Changed files, why, cue IDs and rollback** ·
- **Implemented** · Name the reachable behaviour and the exact way to start it.
- **Tested** · Commands, fixture IDs, results, known baseline failures and limitations.
- **Driven and seen** · Link unedited game captures by timestamp, input, camera, sound mode, build and hardware. Separate harness, simulation, real driving and concepts.
- **Measured** · Baseline and candidate metrics on matching devices. Identify unmeasured cases.
- **Blind evidence** · Independent notes before debrief, exact quotes, route, severity, owner and retest. Label agent, human or pending.
- **Integration** · State entering and leaving the next cue, selected branches, unresolved dependencies, provisional assets and decision log.
- **Verdict** · Ready for next task / provisional / blocked. Why? Do not silently skip a blocker.
- **Paste next** · One instruction naming the next task or the single repair needed first.

## Change discipline

Use one integration owner. Keep stable cue IDs and historical records. Record any departure from the script, its reason, impacted variants and new evidence. No task is release authority. Exclude private credentials, identities of testers and personal information.
