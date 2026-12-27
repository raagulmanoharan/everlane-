# Elsewhere · Narrative and exploration

[Open work by chapter](progress/OPEN.md) · [Chapter register](progress/remaining.md) · [V3 exploration brief](Elsewhere-Implementation-Plan-V3.md) · [Map comparisons](progress/map-studies/README.md) · [Implementation and evidence](progress/v3.md)

**Implementation target** · [The Minute You Keep](v7/README.md) · [Production](v7/STATUS.md)

**Playable baseline** · [Story Mode V6](STORY_MODE_V6.md) supersedes the earlier plans. Start with the [V6 scene register](../story/PROGRESS.md) and [QA evidence](../story/QA_REPORT.md). The five boards and timing studies below are visual references only. The earlier registers preserve the history of compatible systems.

## The opening and the photographer

[Full implementation brief](Elsewhere-Main-Session.txt) · [20-frame storyboard](Elsewhere-Opening-and-Photographer.pdf) · [Opening preview](Elsewhere-Opening.mp4) · [Photographer preview](Elsewhere-Photographer.mp4)

An older woman remembers the rain, then a car, then the person who drove it. In the first passenger encounter a photographer admits that he can only picture his wife in photographs. Let the player make the connection.

These are concept frames and silent, captioned timing studies. The game renders the opening in its existing world. The photographer’s ride is ordinary gameplay. The cuts below illustrate possible camera positions and acting details. The player decides when to look.

## Original handoff

Keep this for the original scope. Continue from the current chapter register.

```text
Implement the Elsewhere narrative in raagulmanoharan/everlane-.
Read docs/elsewhere-narrative/README.md and Elsewhere-Main-Session.txt
on docs/elsewhere-narrative. Review all five boards and both timing studies.
Use the latest game work as your base. Preserve newer commits and local edits.
Use /plan and coordinated agents with separate file ownership.
Baseline the build, track progress and proceed through implementation.
First verify the 32-second in-engine opening, coastal window memory,
optional photographer pickup, ride, unseen exit and persistent consequence.
Then continue through the remaining encounters, deterioration and reversal.
Report gameplay captures, test evidence, performance deltas and open issues.
```

## Integration notes

- This reference branch starts from [the inspected game revision](https://github.com/raagulmanoharan/everlane-/commit/f9e19440122999539be79e31696e0e82349a3fb2) on `fix/live-navigation`. Bring only this folder into the current game work if needed. Preserve newer work on the implementation branch.
- The new opening replaces the 1978 archive and night patrol introduction in the narrative experience. Inspect `src/patrol-opening.js`, `src/patrol-script.js`, `src/patrol-archive.js`, `src/game-ui.js`, `src/drive-audio.js` and `src/main.js` in the current build before integrating. Reuse skip, save, audio and ignition paths where practical. Never play both openings.
- The five scripted hitchhikers are the only exceptions to the deserted-world direction. Keep the rest of the county quiet. Follow the project's reference-first asset workflow. Compare real game captures with these boards and create references for additional art before modelling.
- Keep this entire folder outside the game asset pipeline. Neither the storyboard nor the reference videos should ship in the playable bundle. Keep alternate narrative paths behind flags and benchmark them against normal driving.
- [Opening timing source](Opening.ass) and [ride timing source](Photographer.ass) contain the timed subtitle text. The second file records one example. In-game, use the behavioural conditions in the brief. If GitHub cannot preview a large file, use its download action.

## A · First launch

[32-second captioned study](Elsewhere-Opening.mp4)

![A01 to A04. Darkness, rain, the dashboard and the almost white bonnet.](boards/board-01.jpg)

![A05 to A08. The road returns, ignition, first sweep and handoff.](boards/board-02.jpg)

## B · A lift along the coast

[1 minute 44 second captioned study](Elsewhere-Photographer.mp4)

![B01 to B04. The figure in the turnout, his gesture, the request and pickup.](boards/board-03.jpg)

![B05 to B08. The changing light, quiet road, camera and private laugh.](boards/board-04.jpg)

![B09 to B12. The question, the bend and the empty passenger seat.](boards/board-05.jpg)

The final glance is optional. If the player keeps watching him, he stays seated until a credible departure is possible.
