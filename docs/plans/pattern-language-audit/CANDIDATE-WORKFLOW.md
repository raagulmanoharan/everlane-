# Isolated candidate workflow

Do not bake into `public/world/mere-v2`. A candidate owns its copied frozen sites,
trunk/regions, layout/clue/OpenDRIVE inputs and all generated atlas buffers.

```sh
npm run world:prepare -- --workspace artifacts/my-candidate
# COUNTY_PYTHON may name the existing scenariogeneration virtualenv interpreter.
npm run world:bake -- --workspace artifacts/my-candidate
npm run world:validate -- --workspace artifacts/my-candidate
node tools/check-candidate-release.mjs artifacts/my-candidate
```

Baking removes a previous validation seal before any output is changed. A seal
is written only after road checksums, buffer loading, frozen destination address
checks and all four named county/road tests pass. It binds every atlas/input file
and the validation source. A changed file, missing seal or changed validation
source prevents selection. These checks do not replace native gameplay journeys,
pilot visual review or human player acceptance.

Local selection, after acceptance:

```sh
node tools/world/candidate-atlas.mjs select --workspace artifacts/my-candidate
node tools/world/candidate-atlas.mjs rollback --workspace artifacts/my-candidate
```

Selection copies the complete verified atlas to a content-addressed immutable
directory under `public/world/releases`, verifies the copy, and atomically writes
`src/county-release.js`. Existing clients retain their old asset URL. Prior
releases remain available. Rollback restores the exact prior pointer and refuses
to overwrite a later unrelated selection. Neither operation deploys anything.
The safety test exercises publication/rollback against a temporary public root
and selection file; it never changes the actual game's release pointer.

Do not remove immutable release directories while old clients or recorded builds
may still refer to them. Commit a selected complete release and its pointer
together only after the relevant gates pass; no selection has yet been made for
the pilot implementation.

Site-only changes use the cloned atlas without a global road rebake:

```sh
node tools/world/candidate-atlas.mjs rebuild-sites --workspace artifacts/county-candidate --sites north_observatory
npm run world:validate -- --workspace artifacts/county-candidate
```

This reads the current authored specification, retains the destination's exact
address/orientation/receiving road, and rebuilds its journey, graded foundations
and affected clue clearance together. It records per-site dependency hashes and
invalidates any old validation seal. Unselected site objects remain identical.
It does not run the legacy placement search. Site roads and foundation grading live in `sites.json`; affected persisted clues
are updated in the manifest at the same time. Unrelated road/terrain buffers stay
byte-identical. Full candidate validation is mandatory before selection; native
journey and visual gates remain separate requirements. Save/discovery IDs are never replaced.
