# Checkpoints and scope

Every numbered task was planned, entered production, implemented and exercised. Reviewed here means independent agents saw game footage or samples. No external player has signed off. Corrected means at least one correction pass was completed. Issues on the right are still open. The engineering gate and the creative gate are separate.

| Task | Owner | Revision | Scope and proof | Outstanding limitation |
|---|---|---|---|---|
| 00 | Director, performance | [6660b4c](https://github.com/raagulmanoharan/everlane-/commit/6660b4c67eedb804df6c3b87ea7bed07d76f5e6a) | Survey and opt-in baseline · [Audit](../BASELINE.md) | Three matched Mac starts per mode remain due. |
| 01 | Narrative systems | [271ec6a](https://github.com/raagulmanoharan/everlane-/commit/271ec6acc249ea097303cd858d2cadc697bff947) | Director, score, save isolation, trace · [Seven choices](seven-pairs.md) | Real-world sightings and return routes are only sampled. |
| 02 | Sound and environment | [1adaf75](https://github.com/raagulmanoharan/everlane-/commit/1adaf75dba846aa08061c5f82a355509918d697e) | Opening, district, ferry · [Opening](clips/take2.mp4) | The ferry is a small shape in moving rain. |
| 03 | Character, rig and integration | [8318492](https://github.com/raagulmanoharan/everlane-/commit/83184925a82de0a34962eb762b92ee9b4289d486) | Stop, handover, seated performances · [Fitting](contacts.md) | Brief tin overlap, ageing, full body weight and finger contact. |
| 04 | Cinematics and narrative | [8f2866c](https://github.com/raagulmanoharan/everlane-/commit/8f2866c3f055fcf70aafa396c3bc4f0424a451a6) | Physical projection and independent radio · [Reel](fincheck-lamp.jpg) | The faulty lamp needed a spoken clue for the last observer. |
| 05 | Narrative, sound | [edb444b](https://github.com/raagulmanoharan/everlane-/commit/edb444b1109bdc99da9bc9d8d9db0ab1675879cc) | Seven recollections, age, letter and heater · [Pairs](seven-pairs.md) | The optional line of sight between locations was infeasible. |
| 06 | Cinematics and sound | [d624455](https://github.com/raagulmanoharan/everlane-/commit/d6244556caf3f5a3625f066f07fe893c835ea5ad) | Family tape, two tunnels, window and return · [Window](screen-light.jpg) | Final set reads more graphically than the live county. |
| 07 | Integration and QA | [40b36c2](https://github.com/raagulmanoharan/everlane-/commit/40b36c2a3358198c1cf7237d7ee18df8466351e7) | Full-game assembly and regression fixes · [First accounts](review-ledger.md) | Release held for human routes, sound and target hardware. |
| Sound | Sound | [6c17bef](https://github.com/raagulmanoharan/everlane-/commit/6c17bef7996362300c9405cecc7d0487cd3101fd) | 200 mastered performances · [Listening](listening.md) | Regional and age consistency are provisional. |
| QA | Review | [8dff7aa](https://github.com/raagulmanoharan/everlane-/commit/8dff7aa207d44ad65bceb2acdc8b72773b1e022e) | Original captures and observations · [Measurements](performance.md) | Sparse frames and audio skips in the capture. |
| 07b | Integration | [b4bc167](https://github.com/raagulmanoharan/everlane-/commit/b4bc16768b79e9e37b385e26603d3a5f4cf3849b) | Speaker ownership and isolated decoder · [200 starts](decoder.json) | First pass at checking the mouth pose. |
| 07c | Animation and integration | [895af0f](https://github.com/raagulmanoharan/everlane-/commit/895af0fbf226d02e4353c8c95669572263bf23ea) | Protection against stalls, moving glass and wrists · [Time trace](ending-retake.json) | Full runs were launched before this fix. |
| 07d | QA | [ebb7032](https://github.com/raagulmanoharan/everlane-/commit/ebb7032dcce12b5acfc9102c1b47c6fa75525108) | Door retest, steady camera, recording origin · [One minute](last-minute.json) | Agent review and game time samples. |
| 07e | Integration, sound and rigging | [5bcd0d7](https://github.com/raagulmanoharan/everlane-/commit/5bcd0d7de5cbf05ef539b0a656f3109000002b00) | Portal, grip, late caption and listening tracks · [In-car capture](in-car.json) | Both complete clock recordings predate this final game revision. |
| 07f | Engineering and QA | [3b3e15a](https://github.com/raagulmanoharan/everlane-/commit/3b3e15a1279fd32e100592ec48829569461d5168) | WebGL compatibility retry and two observed hours · [Long sessions](real-time.md) | No native WebGPU adapter on this host. |
| 07g | Character and integration | [eb96ffc073abb9c72591810d8aa81a4ac85a557d](https://github.com/raagulmanoharan/everlane-/commit/eb96ffc073abb9c72591810d8aa81a4ac85a557d) | Weight transfer through the door · [Position samples](step-fit.csv) | The two characters retain the same underlying animation. |

## Changed files by milestone

Includes reports and tracker readers as well as game code. Later revisions can supersede these paths. Use the revision link for the exact diff.

<details><summary>00 · Survey and opt-in baseline · 14 files</summary>

```text
AGENTS.md
docs/elsewhere-narrative/README.md
docs/elsewhere-narrative/progress/OPEN.md
docs/elsewhere-narrative/progress/remaining.md
docs/elsewhere-narrative/progress/v3.md
docs/elsewhere-narrative/v7/ACCEPTANCE.md
docs/elsewhere-narrative/v7/BASELINE.md
docs/elsewhere-narrative/v7/CHAPTERS.md
docs/elsewhere-narrative/v7/Elsewhere_The_Minute_You_Keep.pdf
docs/elsewhere-narrative/v7/FIRST_DRIVE.md
docs/elsewhere-narrative/v7/README.md
docs/elsewhere-narrative/v7/SCRIPT.md
docs/elsewhere-narrative/v7/STATUS.md
docs/story/PROGRESS.md
```

</details>

<details><summary>01 · Director, score, save isolation, trace · 65 files</summary>

```text
docs/elsewhere-narrative/progress/OPEN.md
docs/elsewhere-narrative/progress/remaining.md
docs/elsewhere-narrative/progress/v3.md
docs/elsewhere-narrative/v7/STATUS.md
docs/elsewhere-narrative/v7/evidence/one-a.jpg
docs/elsewhere-narrative/v7/evidence/one-c.jpg
docs/elsewhere-narrative/v7/evidence/one-e.jpg
docs/elsewhere-narrative/v7/evidence/one-f.jpg
docs/elsewhere-narrative/v7/evidence/survey-bay.jpg
docs/elsewhere-narrative/v7/evidence/survey-field.jpg
docs/elsewhere-narrative/v7/evidence/survey-gate.jpg
docs/elsewhere-narrative/v7/reference.png
docs/story/PROGRESS.md
public/audio/story-v7/A0-01.mp3
public/audio/story-v7/A0-02.mp3
public/audio/story-v7/A0-03.mp3
public/audio/story-v7/A0-04.mp3
public/audio/story-v7/A0-05.mp3
public/audio/story-v7/A0-06.mp3
public/audio/story-v7/A0-07.mp3
public/audio/story-v7/A0-08.mp3
public/audio/story-v7/A1-01.mp3
public/audio/story-v7/A1-02.mp3
public/audio/story-v7/A1-03.mp3
public/audio/story-v7/A1-04.mp3
public/audio/story-v7/A1-05.mp3
public/audio/story-v7/A1-06.mp3
public/audio/story-v7/A2-garden-01.mp3
public/audio/story-v7/A2-hill-01.mp3
public/audio/story-v7/A2-port-01.mp3
public/audio/story-v7/A2-station-01.mp3
public/audio/story-v7/A2-station-02.mp3
public/audio/story-v7/A2-station-03.mp3
public/audio/story-v7/A2-town-01.mp3
public/audio/story-v7/A2-west-01.mp3
public/audio/story-v7/A2-west-02.mp3
public/audio/story-v7/A2-west-03.mp3
public/audio/story-v7/A2-west-04.mp3
public/audio/story-v7/A4-01.mp3
public/audio/story-v7/A4-02.mp3
public/audio/story-v7/A4-03.mp3
public/audio/story-v7/A4-04.mp3
public/audio/story-v7/A4-05.mp3
public/audio/story-v7/A4-06.mp3
public/audio/story-v7/A4-07.mp3
src/main.js
src/narrative/flags.js
src/narrative/index.js
src/narrative/knowledge.js
src/narrative/modes.js
src/narrative/places.js
src/narrative/sound.js
src/narrative/v7-road.js
src/narrative/v7/dialogue.js
src/narrative/v7/director.js
src/narrative/v7/hour.css
src/narrative/v7/runtime.js
src/narrative/v7/score.js
tests/story-v7-road.mjs
tests/story-v7.mjs
tools/narrative/v7-lines.py
tools/narrative/voice/v7-cast.json
tools/narrative/voice/v7-check.py
tools/narrative/voice/v7.py
tools/run-checks.mjs
```

</details>

<details><summary>02 · Opening, district, ferry · 20 files</summary>

```text
docs/elsewhere-narrative/progress/OPEN.md
docs/elsewhere-narrative/progress/remaining.md
docs/elsewhere-narrative/progress/v3.md
docs/elsewhere-narrative/v7/STATUS.md
docs/elsewhere-narrative/v7/evidence/two-a.jpg
docs/elsewhere-narrative/v7/evidence/two-b.jpg
docs/elsewhere-narrative/v7/evidence/two-c.jpg
docs/elsewhere-narrative/v7/evidence/two-e.jpg
docs/elsewhere-narrative/v7/evidence/two-f.jpg
docs/story/PROGRESS.md
src/keeper-landing.js
src/main.js
src/narrative/sound.js
src/narrative/v7/ferry.js
src/narrative/v7/hour.css
src/narrative/v7/runtime.js
src/narrative/v7/score.js
tests/narrative-sound.mjs
tests/story-v7-absence.mjs
tools/run-checks.mjs
```

</details>

<details><summary>03 · Stop, handover, seated performances · 100 files</summary>

```text
docs/elsewhere-narrative/progress/OPEN.md
docs/elsewhere-narrative/progress/remaining.md
docs/elsewhere-narrative/progress/v3.md
docs/elsewhere-narrative/v7/STATUS.md
docs/elsewhere-narrative/v7/evidence/fit-Aoutside.jpg
docs/elsewhere-narrative/v7/evidence/fit-Apass.jpg
docs/elsewhere-narrative/v7/evidence/fit-Aside.jpg
docs/elsewhere-narrative/v7/evidence/fit-Cface.jpg
docs/elsewhere-narrative/v7/evidence/fit-Cseat.jpg
docs/elsewhere-narrative/v7/evidence/fit-Cside.jpg
docs/elsewhere-narrative/v7/evidence/fit-a.jpg
docs/elsewhere-narrative/v7/evidence/fit-b.jpg
docs/elsewhere-narrative/v7/evidence/fit-c.jpg
docs/elsewhere-narrative/v7/evidence/fit-d.jpg
docs/elsewhere-narrative/v7/evidence/graded-phone.jpg
docs/elsewhere-narrative/v7/evidence/palette.jpg
docs/elsewhere-narrative/v7/evidence/studies.jpg
docs/elsewhere-narrative/v7/evidence/three-b.jpg
docs/elsewhere-narrative/v7/evidence/three-c.jpg
docs/elsewhere-narrative/v7/evidence/three-d.jpg
docs/elsewhere-narrative/v7/evidence/three-e.jpg
docs/elsewhere-narrative/v7/evidence/three-f.jpg
docs/elsewhere-narrative/v7/evidence/three-g.jpg
docs/elsewhere-narrative/v7/evidence/three-h.jpg
docs/elsewhere-narrative/v7/evidence/three-look.jpg
docs/elsewhere-narrative/v7/evidence/three-more.jpg
docs/story/PROGRESS.md
public/audio/story-v7/Arthur-full-01.mp3
public/audio/story-v7/Arthur-full-02.mp3
public/audio/story-v7/Arthur-full-03.mp3
public/audio/story-v7/Arthur-full-04.mp3
public/audio/story-v7/Arthur-full-05.mp3
public/audio/story-v7/Arthur-full-06.mp3
public/audio/story-v7/Arthur-full-07.mp3
public/audio/story-v7/Arthur-full-08.mp3
public/audio/story-v7/Arthur-full-09.mp3
public/audio/story-v7/Arthur-full-10.mp3
public/audio/story-v7/Arthur-full-11.mp3
public/audio/story-v7/Arthur-full-12.mp3
public/audio/story-v7/Arthur-full-13.mp3
public/audio/story-v7/Arthur-full-14.mp3
public/audio/story-v7/Arthur-full-15.mp3
public/audio/story-v7/Arthur-full-16.mp3
public/audio/story-v7/Arthur-full-17.mp3
public/audio/story-v7/Arthur-radio-01.mp3
public/audio/story-v7/Arthur-radio-02.mp3
public/audio/story-v7/Arthur-radio-03.mp3
public/audio/story-v7/Arthur-radio-04.mp3
public/audio/story-v7/B2-Arthur-01.mp3
public/audio/story-v7/B2-Arthur-02.mp3
public/audio/story-v7/B2-Arthur-03.mp3
public/audio/story-v7/B2-Arthur-04.mp3
public/audio/story-v7/B2-Clara-01.mp3
public/audio/story-v7/B2-Clara-02.mp3
public/audio/story-v7/B2-Clara-03.mp3
public/audio/story-v7/B2-Clara-04.mp3
public/audio/story-v7/B4-01.mp3
public/audio/story-v7/B4-02.mp3
public/audio/story-v7/B4-03.mp3
public/audio/story-v7/B4-04.mp3
public/audio/story-v7/B4-05.mp3
public/audio/story-v7/B4-06.mp3
public/audio/story-v7/B4-07.mp3
public/audio/story-v7/B4-08.mp3
public/audio/story-v7/Clara-full-01.mp3
public/audio/story-v7/Clara-full-02.mp3
public/audio/story-v7/Clara-full-03.mp3
public/audio/story-v7/Clara-full-04.mp3
public/audio/story-v7/Clara-full-05.mp3
public/audio/story-v7/Clara-full-06.mp3
public/audio/story-v7/Clara-full-07.mp3
public/audio/story-v7/Clara-full-08.mp3
public/audio/story-v7/Clara-full-09.mp3
public/audio/story-v7/Clara-full-10.mp3
public/audio/story-v7/Clara-full-11.mp3
public/audio/story-v7/Clara-full-12.mp3
public/audio/story-v7/Clara-full-13.mp3
public/audio/story-v7/Clara-full-14.mp3
public/audio/story-v7/Clara-full-15.mp3
public/audio/story-v7/Clara-full-16.mp3
public/audio/story-v7/Clara-full-17.mp3
public/audio/story-v7/Clara-full-18.mp3
public/audio/story-v7/Clara-radio-01.mp3
public/audio/story-v7/Clara-radio-02.mp3
public/audio/story-v7/Clara-radio-03.mp3
public/credits.html
src/narrative/boarding-shot.js
src/narrative/character.js
src/narrative/passenger-cabin.js
src/narrative/passenger-encounter.js
src/narrative/passenger.js
src/narrative/places.js
src/narrative/v7/dialogue.js
src/narrative/v7/grade.js
src/narrative/v7/riders.js
src/narrative/v7/runtime.js
src/narrative/v7/wardrobe.js
tests/narrative-passenger.mjs
tools/narrative/voice/v7-cast.json
tools/narrative/voice/v7.py
```

</details>

<details><summary>04 · Physical projection and independent radio · 8 files</summary>

```text
docs/elsewhere-narrative/v7/STATUS.md
src/authored-discovery-scenes.js
src/narrative/v7/director.js
src/narrative/v7/dish.js
src/narrative/v7/picture.js
src/narrative/v7/runtime.js
tests/story-v7-field.mjs
tools/run-checks.mjs
```

</details>

<details><summary>05 · Seven recollections, age, letter and heater · 8 files</summary>

```text
docs/elsewhere-narrative/v7/STATUS.md
docs/elsewhere-narrative/v7/evidence/seven-pairs.md
src/narrative/v6-weather.js
src/narrative/v7-road.js
src/narrative/v7/director.js
src/narrative/v7/runtime.js
tests/story-v7-extra.mjs
tools/run-checks.mjs
```

</details>

<details><summary>06 · Family tape, two tunnels, window and return · 76 files</summary>

```text
docs/elsewhere-narrative/progress/OPEN.md
docs/elsewhere-narrative/progress/remaining.md
docs/elsewhere-narrative/progress/v3.md
docs/elsewhere-narrative/v7/STATUS.md
docs/elsewhere-narrative/v7/evidence/four-answer.jpg
docs/elsewhere-narrative/v7/evidence/four-back.jpg
docs/elsewhere-narrative/v7/evidence/four-c1.jpg
docs/elsewhere-narrative/v7/evidence/four-d2334.jpg
docs/elsewhere-narrative/v7/evidence/four-d2432.jpg
docs/elsewhere-narrative/v7/evidence/four-d2447.jpg
docs/elsewhere-narrative/v7/evidence/four-d2644.jpg
docs/elsewhere-narrative/v7/evidence/four-d2685.jpg
docs/elsewhere-narrative/v7/evidence/four-d2782.jpg
docs/elsewhere-narrative/v7/evidence/four-d2943.jpg
docs/elsewhere-narrative/v7/evidence/four-d2958.jpg
docs/elsewhere-narrative/v7/evidence/four-d2976.jpg
docs/elsewhere-narrative/v7/evidence/four-d2997.jpg
docs/elsewhere-narrative/v7/evidence/four-d3061.jpg
docs/elsewhere-narrative/v7/evidence/four-d3066.jpg
docs/elsewhere-narrative/v7/evidence/four-d3073.jpg
docs/elsewhere-narrative/v7/evidence/four-d3078.jpg
docs/elsewhere-narrative/v7/evidence/four-field.jpg
docs/elsewhere-narrative/v7/evidence/four-inland.jpg
docs/elsewhere-narrative/v7/evidence/four-jo.jpg
docs/elsewhere-narrative/v7/evidence/four-kit.jpg
docs/elsewhere-narrative/v7/evidence/four-kit2.jpg
docs/elsewhere-narrative/v7/evidence/four-kit3.jpg
docs/elsewhere-narrative/v7/evidence/four-light.jpg
docs/elsewhere-narrative/v7/evidence/four-miss.jpg
docs/elsewhere-narrative/v7/evidence/four-office.jpg
docs/elsewhere-narrative/v7/evidence/four-room.jpg
docs/elsewhere-narrative/v7/evidence/four-west2432.jpg
docs/elsewhere-narrative/v7/evidence/four-west2645.jpg
docs/elsewhere-narrative/v7/evidence/inside.jpg
docs/elsewhere-narrative/v7/evidence/lamp-first.jpg
docs/elsewhere-narrative/v7/evidence/six-3452.jpg
docs/elsewhere-narrative/v7/evidence/six-3456.jpg
docs/elsewhere-narrative/v7/evidence/six-3471.jpg
docs/elsewhere-narrative/v7/evidence/six-3483.jpg
docs/elsewhere-narrative/v7/evidence/six-3498.jpg
docs/elsewhere-narrative/v7/evidence/six-3505.jpg
docs/elsewhere-narrative/v7/evidence/six-3514.jpg
docs/elsewhere-narrative/v7/evidence/six-3529.jpg
docs/elsewhere-narrative/v7/evidence/six-3540.jpg
docs/elsewhere-narrative/v7/evidence/six-3548.jpg
docs/elsewhere-narrative/v7/evidence/six-3556.jpg
docs/elsewhere-narrative/v7/evidence/six-3561.jpg
docs/elsewhere-narrative/v7/evidence/six-3564.jpg
docs/elsewhere-narrative/v7/evidence/six-3570.jpg
docs/elsewhere-narrative/v7/evidence/six-3584.jpg
docs/elsewhere-narrative/v7/evidence/six-3594.jpg
docs/elsewhere-narrative/v7/evidence/six-3597.jpg
docs/elsewhere-narrative/v7/evidence/six-3599.jpg
docs/elsewhere-narrative/v7/evidence/six-3600.jpg
docs/elsewhere-narrative/v7/evidence/six-again.jpg
docs/elsewhere-narrative/v7/evidence/six-back.jpg
docs/elsewhere-narrative/v7/evidence/six-bay.jpg
docs/elsewhere-narrative/v7/evidence/six-cinema.jpg
docs/elsewhere-narrative/v7/evidence/six-creditEnd.jpg
docs/elsewhere-narrative/v7/evidence/six-dad.jpg
docs/elsewhere-narrative/v7/evidence/six-visit.jpg
docs/story/PROGRESS.md
src/main.js
src/narrative/passenger.js
src/narrative/sound.js
src/narrative/v7/director.js
src/narrative/v7/hour.css
src/narrative/v7/minute.js
src/narrative/v7/picture.js
src/narrative/v7/riders.js
src/narrative/v7/runtime.js
src/narrative/v7/shore.js
src/night-lighting.js
tests/story-v7-field.mjs
tests/story-v7-recognition.mjs
tools/run-checks.mjs
```

</details>

<details><summary>07 · Full-game assembly and regression fixes · 29 files</summary>

```text
docs/elsewhere-narrative/progress/OPEN.md
docs/elsewhere-narrative/progress/remaining.md
docs/elsewhere-narrative/progress/v3.md
docs/elsewhere-narrative/v7/STATUS.md
docs/elsewhere-narrative/v7/evidence/cast-final.txt
docs/elsewhere-narrative/v7/evidence/finalshot-cold.json
docs/elsewhere-narrative/v7/evidence/finalshot-drive.jpg
docs/elsewhere-narrative/v7/evidence/finalshot-drive.json
docs/elsewhere-narrative/v7/evidence/finalshot-first.jpg
docs/elsewhere-narrative/v7/evidence/finalshot-light.jpg
docs/elsewhere-narrative/v7/evidence/finalshot-light.json
docs/elsewhere-narrative/v7/evidence/finalshot-out.jpg
docs/elsewhere-narrative/v7/evidence/finalshot-rolled.jpg
docs/elsewhere-narrative/v7/evidence/finalshot-tunnel.jpg
docs/elsewhere-narrative/v7/evidence/finalshot-voice.jpg
docs/elsewhere-narrative/v7/evidence/reply-audition.md
docs/story/PROGRESS.md
public/audio/story-v7/E5-02.mp3
src/authored-sites.js
src/narrative/v7/dialogue.js
src/narrative/v7/hour.css
src/narrative/v7/minute.js
src/narrative/v7/runtime.js
src/narrative/v7/shore.js
src/road-woods.js
src/site-arrivals.js
tests/story-v7-layout.mjs
tools/narrative/voice/v7-cast.json
tools/narrative/voice/v7.py
```

</details>

<details><summary>Sound · 200 mastered performances · 121 files</summary>

```text
docs/elsewhere-narrative/progress/OPEN.md
docs/elsewhere-narrative/progress/remaining.md
docs/elsewhere-narrative/progress/v3.md
docs/elsewhere-narrative/v7/STATUS.md
docs/story/PROGRESS.md
public/audio/story-v7/B4-03.mp3
public/audio/story-v7/B4-07.mp3
public/audio/story-v7/C1-01.mp3
public/audio/story-v7/C1-02.mp3
public/audio/story-v7/C1-03.mp3
public/audio/story-v7/C1-04.mp3
public/audio/story-v7/C1-05.mp3
public/audio/story-v7/C1-06.mp3
public/audio/story-v7/C1-07.mp3
public/audio/story-v7/C1-08.mp3
public/audio/story-v7/C1-09.mp3
public/audio/story-v7/C1-10.mp3
public/audio/story-v7/C1-11.mp3
public/audio/story-v7/C1-12.mp3
public/audio/story-v7/C1-13.mp3
public/audio/story-v7/C2-01.mp3
public/audio/story-v7/C2-02.mp3
public/audio/story-v7/C2-03.mp3
public/audio/story-v7/C2-04.mp3
public/audio/story-v7/C2-05.mp3
public/audio/story-v7/C2-06.mp3
public/audio/story-v7/C2-07.mp3
public/audio/story-v7/C2-08.mp3
public/audio/story-v7/C2-09.mp3
public/audio/story-v7/C3-field-01.mp3
public/audio/story-v7/C3-radio-01.mp3
public/audio/story-v7/C3-radio-02.mp3
public/audio/story-v7/C3-radio-03.mp3
public/audio/story-v7/C3-radio-04.mp3
public/audio/story-v7/C4-01.mp3
public/audio/story-v7/C4-02.mp3
public/audio/story-v7/C4-03.mp3
public/audio/story-v7/C4-04.mp3
public/audio/story-v7/C4-05.mp3
public/audio/story-v7/C4-06.mp3
public/audio/story-v7/D1-01.mp3
public/audio/story-v7/D1-02.mp3
public/audio/story-v7/D1-03.mp3
public/audio/story-v7/D1-04.mp3
public/audio/story-v7/D1-05.mp3
public/audio/story-v7/D1-06.mp3
public/audio/story-v7/D1-07.mp3
public/audio/story-v7/D1-08.mp3
public/audio/story-v7/D2-01.mp3
public/audio/story-v7/D2-02.mp3
public/audio/story-v7/D2-03.mp3
public/audio/story-v7/D2-drive-01.mp3
public/audio/story-v7/D2-gate-01.mp3
public/audio/story-v7/D2-rain-01.mp3
public/audio/story-v7/D2-return-01.mp3
public/audio/story-v7/D2-stop-01.mp3
public/audio/story-v7/D2-tunnel-01.mp3
public/audio/story-v7/D2-west-01.mp3
public/audio/story-v7/D4-drive-01.mp3
public/audio/story-v7/D4-gate-01.mp3
public/audio/story-v7/D4-rain-01.mp3
public/audio/story-v7/D4-return-01.mp3
public/audio/story-v7/D4-stop-01.mp3
public/audio/story-v7/D4-tunnel-01.mp3
public/audio/story-v7/D4-west-01.mp3
public/audio/story-v7/D5-01.mp3
public/audio/story-v7/D5-02.mp3
public/audio/story-v7/D5-03.mp3
public/audio/story-v7/D5-04.mp3
public/audio/story-v7/D5-05.mp3
public/audio/story-v7/D5-06.mp3
public/audio/story-v7/D6-01.mp3
public/audio/story-v7/D6-02.mp3
public/audio/story-v7/D6-03.mp3
public/audio/story-v7/D6-04.mp3
public/audio/story-v7/D6-05.mp3
public/audio/story-v7/D6-06.mp3
public/audio/story-v7/D6-07.mp3
public/audio/story-v7/D6-08.mp3
public/audio/story-v7/D7-01.mp3
public/audio/story-v7/D7-02.mp3
public/audio/story-v7/D7-03.mp3
public/audio/story-v7/D7-04.mp3
public/audio/story-v7/E1-01.mp3
public/audio/story-v7/E1-02.mp3
public/audio/story-v7/E1-03.mp3
public/audio/story-v7/E1-04.mp3
public/audio/story-v7/E1-05.mp3
public/audio/story-v7/E1-06.mp3
public/audio/story-v7/E1-07.mp3
public/audio/story-v7/E1-08.mp3
public/audio/story-v7/E1-09.mp3
public/audio/story-v7/E1-10.mp3
public/audio/story-v7/E1-11.mp3
public/audio/story-v7/E1-12.mp3
public/audio/story-v7/E1-13.mp3
public/audio/story-v7/E1-14.mp3
public/audio/story-v7/E1-15.mp3
public/audio/story-v7/E1-16.mp3
public/audio/story-v7/E2-01.mp3
public/audio/story-v7/E2-02.mp3
public/audio/story-v7/E2-03.mp3
public/audio/story-v7/E2-04.mp3
public/audio/story-v7/E3-01.mp3
public/audio/story-v7/E3-02.mp3
public/audio/story-v7/E3-03.mp3
public/audio/story-v7/E3-04.mp3
public/audio/story-v7/E3-05.mp3
public/audio/story-v7/E3-06.mp3
public/audio/story-v7/E3-07.mp3
public/audio/story-v7/E3-08.mp3
public/audio/story-v7/E4-01.mp3
public/audio/story-v7/E4-02.mp3
public/audio/story-v7/E4-03.mp3
public/audio/story-v7/E5-01.mp3
public/audio/story-v7/E5-02.mp3
public/audio/story-v7/E5-03.mp3
src/narrative/v7/dialogue.js
tools/narrative/voice/V7.md
tools/narrative/voice/v7-cast.json
tools/narrative/voice/v7.py
```

</details>

<details><summary>QA · Original captures and observations · 41 files</summary>

```text
docs/elsewhere-narrative/v7/STATUS.md
docs/elsewhere-narrative/v7/evidence/audit.json
docs/elsewhere-narrative/v7/evidence/cast-inspection.md
docs/elsewhere-narrative/v7/evidence/clips/boarding.mp4
docs/elsewhere-narrative/v7/evidence/clips/ending.mp4
docs/elsewhere-narrative/v7/evidence/clips/opening.mp4
docs/elsewhere-narrative/v7/evidence/clips/reel.mp4
docs/elsewhere-narrative/v7/evidence/clips/take2.mp4
docs/elsewhere-narrative/v7/evidence/elsewhere-1-chase.jpg
docs/elsewhere-narrative/v7/evidence/elsewhere-1-cockpit.jpg
docs/elsewhere-narrative/v7/evidence/elsewhere-1-map.jpg
docs/elsewhere-narrative/v7/evidence/elsewhere-1-recovery.jpg
docs/elsewhere-narrative/v7/evidence/elsewhere-1-restored.jpg
docs/elsewhere-narrative/v7/evidence/ending-frames.json
docs/elsewhere-narrative/v7/evidence/fit.json
docs/elsewhere-narrative/v7/evidence/grade-check.json
docs/elsewhere-narrative/v7/evidence/listening.md
docs/elsewhere-narrative/v7/evidence/performance.md
docs/elsewhere-narrative/v7/evidence/phone-final.json
docs/elsewhere-narrative/v7/evidence/probe.json
docs/elsewhere-narrative/v7/evidence/seven-after.jpg
docs/elsewhere-narrative/v7/evidence/seven-beam.jpg
docs/elsewhere-narrative/v7/evidence/seven-before.jpg
docs/elsewhere-narrative/v7/evidence/seven-cinema.jpg
docs/elsewhere-narrative/v7/evidence/seven-credit.jpg
docs/elsewhere-narrative/v7/evidence/seven-dad.jpg
docs/elsewhere-narrative/v7/evidence/seven-eli.jpg
docs/elsewhere-narrative/v7/evidence/seven-eyes.jpg
docs/elsewhere-narrative/v7/evidence/seven-last.jpg
docs/elsewhere-narrative/v7/evidence/seven-mirror.jpg
docs/elsewhere-narrative/v7/evidence/seven-morning.jpg
docs/elsewhere-narrative/v7/evidence/seven-moved.jpg
docs/elsewhere-narrative/v7/evidence/seven-off.jpg
docs/elsewhere-narrative/v7/evidence/seven-p.jpg
docs/elsewhere-narrative/v7/evidence/seven-pre.jpg
docs/elsewhere-narrative/v7/evidence/seven-q.jpg
docs/elsewhere-narrative/v7/evidence/seven-reply.jpg
docs/elsewhere-narrative/v7/evidence/seven-road.jpg
docs/elsewhere-narrative/v7/evidence/seven-tunnel.jpg
docs/elsewhere-narrative/v7/evidence/seven-vanish.jpg
docs/elsewhere-narrative/v7/evidence/timings.json
```

</details>

<details><summary>07b · Speaker ownership and isolated decoder · 17 files</summary>

```text
docs/elsewhere-narrative/progress/OPEN.md
docs/elsewhere-narrative/progress/remaining.md
docs/elsewhere-narrative/progress/v3.md
docs/elsewhere-narrative/v7/STATUS.md
docs/elsewhere-narrative/v7/evidence/decoder.json
docs/elsewhere-narrative/v7/evidence/endings.json
docs/elsewhere-narrative/v7/evidence/quick-before.json
docs/story/PROGRESS.md
src/narrative/v7/riders.js
src/narrative/v7/runtime.js
src/narrative/v7/score.js
tests/road-end-treatments.mjs
tests/story-v7-audio-browser.mjs
tests/story-v7.mjs
tools/narrative/v7-observe.cjs
tools/narrative/v7-observed.mjs
tools/narrative/v7-recording.py
```

</details>

<details><summary>07c · Protection against stalls, moving glass and wrists · 50 files</summary>

```text
docs/elsewhere-narrative/progress/OPEN.md
docs/elsewhere-narrative/progress/remaining.md
docs/elsewhere-narrative/progress/v3.md
docs/elsewhere-narrative/v7/STATUS.md
docs/elsewhere-narrative/v7/evidence/contacts.md
docs/elsewhere-narrative/v7/evidence/fincheck-back.jpg
docs/elsewhere-narrative/v7/evidence/fincheck-cars.jpg
docs/elsewhere-narrative/v7/evidence/fincheck-lamp.jpg
docs/elsewhere-narrative/v7/evidence/fincheck-pass.jpg
docs/elsewhere-narrative/v7/evidence/fincheck-wave.jpg
docs/elsewhere-narrative/v7/evidence/narrows-arrival-driving.txt
docs/elsewhere-narrative/v7/evidence/narrows-arrival-geometry.txt
docs/elsewhere-narrative/v7/evidence/narrows-county-atlas.txt
docs/elsewhere-narrative/v7/evidence/narrows-fit.txt
docs/elsewhere-narrative/v7/evidence/narrows-tests.txt
docs/elsewhere-narrative/v7/evidence/pier-final-approach-discovery.txt
docs/elsewhere-narrative/v7/evidence/pier-final-headlands.txt
docs/elsewhere-narrative/v7/evidence/pier-final-landmark-fidelity.txt
docs/elsewhere-narrative/v7/evidence/review-ledger.md
docs/elsewhere-narrative/v7/evidence/screen-Abelt.jpg
docs/elsewhere-narrative/v7/evidence/screen-Adoor.jpg
docs/elsewhere-narrative/v7/evidence/screen-Adown.jpg
docs/elsewhere-narrative/v7/evidence/screen-Aseat.jpg
docs/elsewhere-narrative/v7/evidence/screen-Asettle.jpg
docs/elsewhere-narrative/v7/evidence/screen-Cbelt.jpg
docs/elsewhere-narrative/v7/evidence/screen-Cdoor.jpg
docs/elsewhere-narrative/v7/evidence/screen-Cdown.jpg
docs/elsewhere-narrative/v7/evidence/screen-Cseat.jpg
docs/elsewhere-narrative/v7/evidence/screen-Csettle.jpg
docs/elsewhere-narrative/v7/evidence/screen-light.jpg
docs/elsewhere-narrative/v7/evidence/screen-out.jpg
docs/elsewhere-narrative/v7/evidence/screen-pre.jpg
docs/elsewhere-narrative/v7/evidence/screen-sail.jpg
docs/elsewhere-narrative/v7/evidence/screen-tunnel.jpg
docs/elsewhere-narrative/v7/evidence/screen-voice.jpg
docs/elsewhere-narrative/v7/evidence/stall-check.txt
docs/story/PROGRESS.md
src/homecoming-door.js
src/keeper-landing.js
src/narrative/passenger-encounter.js
src/narrative/v7-road.js
src/narrative/v7/director.js
src/narrative/v7/ferry.js
src/narrative/v7/picture.js
src/narrative/v7/runtime.js
src/narrative/v7/shore.js
src/narrative/v7/wardrobe.js
tests/story-v7-road.mjs
tests/story-v7.mjs
tests/weather-glass-lifecycle.mjs
```

</details>

<details><summary>07d · Door retest, steady camera, recording origin · 17 files</summary>

```text
docs/elsewhere-narrative/progress/OPEN.md
docs/elsewhere-narrative/progress/remaining.md
docs/elsewhere-narrative/progress/v3.md
docs/elsewhere-narrative/v7/STATUS.md
docs/elsewhere-narrative/v7/evidence/checkpoints.md
docs/elsewhere-narrative/v7/evidence/ending-retake.json
docs/elsewhere-narrative/v7/evidence/last-minute.json
docs/elsewhere-narrative/v7/evidence/review-ledger.md
docs/elsewhere-narrative/v7/evidence/tunnel-before.jpg
docs/elsewhere-narrative/v7/evidence/witness-Cbelt.jpg
docs/elsewhere-narrative/v7/evidence/witness-Cclick.jpg
docs/elsewhere-narrative/v7/evidence/witness-Cdown.jpg
docs/elsewhere-narrative/v7/evidence/witness-Cface.jpg
docs/elsewhere-narrative/v7/evidence/witness-m0220.jpg
docs/elsewhere-narrative/v7/evidence/witness-m0224.jpg
docs/story/PROGRESS.md
tools/narrative/v7-recording.py
```

</details>

<details><summary>07e · Portal, grip, late caption and listening tracks · 28 files</summary>

```text
docs/elsewhere-narrative/progress/OPEN.md
docs/elsewhere-narrative/progress/remaining.md
docs/elsewhere-narrative/progress/v3.md
docs/elsewhere-narrative/v7/STATUS.md
docs/elsewhere-narrative/v7/evidence/acting-Ah06.jpg
docs/elsewhere-narrative/v7/evidence/acting-Ah34.jpg
docs/elsewhere-narrative/v7/evidence/acting-Ch08.jpg
docs/elsewhere-narrative/v7/evidence/acting-Ch33.jpg
docs/elsewhere-narrative/v7/evidence/dialogue-stems.txt
docs/elsewhere-narrative/v7/evidence/gesture-retest.txt
docs/elsewhere-narrative/v7/evidence/grip-change.md
docs/elsewhere-narrative/v7/evidence/grip-samples.txt
docs/elsewhere-narrative/v7/evidence/in-car.json
docs/elsewhere-narrative/v7/evidence/parked-hour.json
docs/elsewhere-narrative/v7/evidence/probably.jpg
docs/elsewhere-narrative/v7/evidence/quick-retest.json
docs/elsewhere-narrative/v7/evidence/review-ledger.md
docs/elsewhere-narrative/v7/evidence/tunnel-after.jpg
docs/story/PROGRESS.md
src/narrative/passenger-encounter.js
src/narrative/v7/riders.js
src/narrative/v7/shore.js
src/narrative/v7/wardrobe.js
tests/story-v7-grip.mjs
tests/story-v7-recognition.mjs
tests/story-v7.mjs
tools/narrative/v7-listen.mjs
tools/run-checks.mjs
```

</details>

<details><summary>07f · WebGL compatibility retry and two observed hours · 19 files</summary>

```text
docs/elsewhere-narrative/progress/OPEN.md
docs/elsewhere-narrative/progress/remaining.md
docs/elsewhere-narrative/progress/v3.md
docs/elsewhere-narrative/v7/STATUS.md
docs/elsewhere-narrative/v7/evidence/checkpoints.md
docs/elsewhere-narrative/v7/evidence/menu-1.jpg
docs/elsewhere-narrative/v7/evidence/moving-hour.json
docs/elsewhere-narrative/v7/evidence/observations.json
docs/elsewhere-narrative/v7/evidence/real-time.md
docs/elsewhere-narrative/v7/evidence/release-checks.txt
docs/elsewhere-narrative/v7/evidence/resume.jpg
docs/elsewhere-narrative/v7/evidence/review-ledger.md
docs/elsewhere-narrative/v7/evidence/start-restore.txt
docs/elsewhere-narrative/v7/evidence/webgpu-before.jpg
docs/story/PROGRESS.md
src/entry-device.js
src/main.js
src/render/runtime.js
tests/entry-device.mjs
```

</details>

<details><summary>07g · Weight transfer through the door · 12 files</summary>

```text
docs/elsewhere-narrative/progress/OPEN.md
docs/elsewhere-narrative/progress/remaining.md
docs/elsewhere-narrative/progress/v3.md
docs/elsewhere-narrative/v7/STATUS.md
docs/elsewhere-narrative/v7/evidence/review-ledger.md
docs/elsewhere-narrative/v7/evidence/sill-A19.jpg
docs/elsewhere-narrative/v7/evidence/sill-A26.jpg
docs/elsewhere-narrative/v7/evidence/sill-C19.jpg
docs/elsewhere-narrative/v7/evidence/sill-C26.jpg
docs/elsewhere-narrative/v7/evidence/step-fit.csv
docs/story/PROGRESS.md
src/narrative/passenger-encounter.js
```

</details>
