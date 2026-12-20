# Elsewhere continuity

For story, map, save and exploration changes, start with [open work by chapter](docs/elsewhere-narrative/progress/OPEN.md) and the [evidence log](docs/elsewhere-narrative/progress/v3.md). The original brief and the [V3 exploration update](docs/elsewhere-narrative/Elsewhere-Implementation-Plan-V3.md) apply together. Preserve stable work IDs, completed evidence and the distinction between an implementation, a passing test and verified acceptance.

Update [the chapter register](docs/elsewhere-narrative/progress/remaining.md) alongside changes. Update the chapter check result and any affected rows in the V3 acceptance evidence table. Include code or capture references, measured costs and any untested behavior. Run `python3 tools/narrative/tracker.py --sync` and commit the refreshed open list and readers with the register. Run the same command without `--sync` to verify the committed reader hashes and coverage. The review files belong outside the runtime. Check the actual preview revision separately from the branch tip. Keep temporary preview credentials out of Git.

# Visual asset workflow

The user requires an ImageGen visual reference before creating any new visual asset. Generate the reference first, then recreate the intended forms, materials and lighting in the actual procedural game. Inspect real game captures against the reference and correct visible issues before reporting completion. Clearly distinguish concept images from gameplay screenshots.

Preserve the desktop-focused, deserted, gloomy world. No inhabitants, animals or crowd ambience. Reuse shared geometry/materials and bounded lighting pools; preserve streaming determinism and physical access clearances.

See `docs/art-direction/REFERENCE-FIRST.md` for the latest reference and implementation notes.
