# Original-size texture delivery trial

These are format conversions of existing game artwork, with no resizing, new
artwork or palette change. Original files remain at their existing URLs. Source
and encoded SHA-256 values, dimensions, colour space, mip count and offline
error measurements are in `src/render/compressed-textures.json`.

Reproduce with Khronos KTX Software 4.4.2 using
`tools/assets/encode-textures.py`, then `tools/assets/admit-textures.py`. The
encoder is not a runtime dependency. UASTC/ETC1S decode through the pinned Three
r187 Basis transcoder in `../texture-codecs/r187/` (Apache-2.0). Derivatives retain
the source artwork's licensing and attribution; see the original asset folders
and game credits. Basis compression grants no new artwork rights.

`?textures=compressed` enables the candidate. Unsupported compression adapters,
missing files, corrupt hashes, decode errors and decode timeouts use the original
artwork. Original code/material ownership and the full-resolution source assets
remain the rollback. This trial is not a completed hardware qualification.
