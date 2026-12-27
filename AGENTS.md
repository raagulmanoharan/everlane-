# Elsewhere continuity

For new story work use [V7](docs/elsewhere-narrative/v7/README.md), its [production log](docs/elsewhere-narrative/v7/STATUS.md) and screenplay. It is opt-in. Preserve the legacy default and independent saves. For the legacy game start with [Story Mode V6](docs/elsewhere-narrative/STORY_MODE_V6.md), the [scene register](docs/story/PROGRESS.md) and [running evidence](docs/story/QA_REPORT.md). V6 remains the historical baseline. Preserve compatible systems, historical evidence and stable work IDs. Update the V6 scene register on each change and distinguish implementation, passing tests and verified gameplay.

Update [the chapter register](docs/elsewhere-narrative/progress/remaining.md) alongside changes. Update the chapter check result and any affected rows in the V3 acceptance evidence table. Include code or capture references, measured costs and any untested behavior. Run `python3 tools/narrative/tracker.py --sync` and commit the refreshed open list and readers with the register. Run the same command without `--sync` to verify the committed reader hashes and coverage. The review files belong outside the runtime. Check the actual preview revision separately from the branch tip. Keep temporary preview credentials out of Git.

# Visual asset workflow

The user requires an ImageGen visual reference before creating any new visual asset. Generate the reference first, then recreate the intended forms, materials and lighting in the actual procedural game. Inspect real game captures against the reference and correct visible issues before reporting completion. Clearly distinguish concept images from gameplay screenshots.

Preserve the desktop-focused, deserted, gloomy world. No inhabitants, animals or crowd ambience. Reuse shared geometry/materials and bounded lighting pools; preserve streaming determinism and physical access clearances.

See `docs/art-direction/REFERENCE-FIRST.md` for the latest reference and implementation notes.
