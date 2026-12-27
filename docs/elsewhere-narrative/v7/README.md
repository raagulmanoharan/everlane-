# Elsewhere V7 · The Minute You Keep

[Script](SCRIPT.md) · [Reading PDF](Elsewhere_The_Minute_You_Keep.pdf) · [Chapter tasks](CHAPTERS.md) · [Work log template](STATUS.md) · [Review lead](ACCEPTANCE.md) · [Unbriefed player copy](FIRST_DRIVE.md)

**The player chooses every road. The story keeps time.** A player who sits in the rain for an hour should understand why the office light comes on. A player who takes a detour should hear something that could only have come from their drive.

## Start here

This directory holds the creative target for the new V7 work. It is a planning handoff. V6 is the existing playable reference. Keep its work IDs, tests, assets and evidence intact. Do not mix its older family story, shutter, window or ignition ending into V7. The screenplay controls dialogue, staging and timing. The tasks describe how to build and verify it. Any changes to lines or player control should be made explicitly in the script and recorded.

Use the current game worktree. The last game revision inspected for this plan was [629f529](https://github.com/raagulmanoharan/everlane-/commit/629f529e29e80f6273a6c54e8c90bce2c72a1a52) on `feat/west-reach-homecoming`. Check for successors, unpushed work and applicable AGENTS instructions before touching files. The docs branch has an old game. Do not merge it into the game, switch a dirty checkout to it, or start over from main.

To read this package from the game checkout without touching its files, use the commands below. If working through the GitHub connector, fetch these paths from the docs ref and record the resolved SHA instead.

```sh
git status --short --branch
git fetch origin refs/heads/docs/elsewhere-narrative
brief=$(git rev-parse FETCH_HEAD)
git show "$brief:docs/elsewhere-narrative/v7/CHAPTERS.md"
git show "$brief:docs/elsewhere-narrative/v7/SCRIPT.md"
```

In task 00 copy just this V7 directory into the working game's documentation if absent. Compare rather than overwrite any newer V7 work. Pin the source SHA in the log. Keep reference files outside the runtime. Update the local continuity instructions and story index to distinguish the new V7 implementation target from the V6 baseline. Maintain existing register and tracker obligations. Never rewrite a historical pass as V7 evidence.

## How to run the team

One lead owns integration, the clock and the shared host files. Work in chapter order. Only assign independent portions of the current chapter concurrently. If running solo, keep the same boundaries and ask a fresh reviewer for blind passes. A reviewer who knows the plot is a technical reviewer.

| Owner | Reads and owns | Handoff |
|---|---|---|
| Integration | Current branch instructions, local changes, STATUS, chapter contract, host, modes, clock, persistence | Build SHA, enabled mode, event contract, save fixtures, replay, rollback |
| Writing and sound | Relevant script pages, cue IDs, line timings, voices, captions, mix and rights | Cue manifest with source text, channel, role label, audio duration, gap, fallback and recording status |
| County and camera | County atlas, approaches, actual view cones and weather, map, final road | Verified sightlines, miss paths, in-car clips, device costs, unavailable effects |
| Character and vehicle | Rider, seating, load, glass, mirrors, door and input behaviour | Both tiers, full and failed pickups, proof of clean release. No changes to handling to disguise blocking |
| Test and performance | Acceptance sheet, route fixtures, clean and resumed runs | Repro steps, event logs and same-device comparisons, plus unresolved failures |
| Independent review | Only the isolated first-drive sheet and an anonymised playable build or capture | Unaided account and timestamps before any explanation |

Agree on write ownership before starting. Only the lead edits the shared host or register. A scene consumes one read-only frame sample and emits cue, audio, visual and save requests. No competing game loop, second director ticking in parallel or extra county renderer. Agree on IDs and payloads first. Keep random decoration independent of the story.

## Context to pass to every builder

- Exact game SHA, branch, dirty paths to preserve, task ID, brief SHA, last passing evidence and unresolved risk. Pull current code before relying on file names below.
- Read root and nested AGENTS, `docs/story/{PROGRESS,QA_REPORT,STORY_COVERAGE,ROUTE,ASSET_REGISTER}.md` as relevant. Historical V6 evidence distinguishes implemented, tested, driven and seen. Keep those distinctions. Check the current V6 notes on a missed coast, speech legibility in motion, rider contacts and device loss.
- Give the owner their cue range, its entry and exit state, adjacent cues, alternate takes, performance baseline, allowed files, fixtures and acceptance check. The script appendix is part of the spec. The master contains spoilers.
- Before a new visual asset, follow the repo's ImageGen reference-first process. Compare game captures with the reference. Verify asset and voice rights, credits and both device tiers. No crowds, incidental residents, dialogue choices, quest UI, route gates, scare cues or new score. The explicitly scripted people appear only inside their encounters or memories.
- Protect the ordinary off-white sedan, Jolt behaviour, ignition/idle, wipers, camera choice, spatial sound while parked, progressive map, photography, phone inputs and Free Roam. Leave the world atlas and shared physics alone unless a reproducible issue requires a separately reviewed fix.

## Decisions for the new implementation

1. Use an isolated opt-in V7 path during development. One story runs at a time. An old save stays resumable in its original format. V7 starts fresh on explicit selection. Preserve the legacy default until a separate release decision.
2. The real story clock advances during parking, engine-off listening and accepted lifts. Menus, full-screen map, photo mode, loads, recovery transitions, background and explicit pause suspend time and dialogue together. A moving map overlay need not suspend either. Preserve existing safety and audio policies. Verify both keyboard and touch resume.
3. Scripted recollections can occur on the radio. Missing a shot, site, asset, line of sight or rider never strands the player. Required lines have timed text. The office light and last minute require a verified shot.
4. V7 has two roadside passengers, one optional seated recollection of younger Elias and no roadside Elias pickup. Jo, the clerk and the researchers can be voices. Distinguish interview audio from live replies and the new driver memory. Never capture the player's microphone.
5. A completed run returns to the same safe road and retained story map, with the chosen camera and controls restored. Keep the player's independent Free Roam checkpoint intact.

## Running one task at a time

Start with the [main-session prompt](../Elsewhere-Main-Session.txt). Then use the short instruction at the top of [CHAPTERS](CHAPTERS.md) with the next ID. Do not count the original script timing checks as engine tests. Do not publish a build, merge to a release branch or incur external spend as part of this handoff.
