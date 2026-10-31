# Game-focused distribution

The default `npm run build` retains the existing review galleries in `dist/`.
`npm run build:game` writes a separate `dist-game/`, retaining all public files
outside the review directory and the review images/pages linked from the in-game
credits and reference study. The grass gallery constructs image URLs in its
script, so its `grass-*` files are retained as well. Other review galleries,
including the full gameplay review linked in the repository README, are omitted
from this optional distribution. Use the full build when publishing those pages.

On the same checkout, `du -sb` reported 144,970,585 bytes for the full build and
93,234,684 bytes for the game build, a reduction of 51,735,901 bytes (35.7%).
The generated game bundles were identical in that comparison. Normal gameplay
does not fetch the omitted review pages, so this reduces deployment storage and
transfer of the build, not the measured gameplay download or FPS.

After building, `node tests/game-build.mjs` checks that non-review public files
are present byte-for-byte and credits-linked review files are available. A
browser smoke test remains useful for checking actual gameplay and asset loading.
