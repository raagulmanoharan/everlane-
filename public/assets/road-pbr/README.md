# Road material sources

All source assets are **CC0 1.0**: https://polyhaven.com/license

- **Asphalt 02**, Rob Tuytel: https://polyhaven.com/a/asphalt_02
  Matching 2K diffuse, OpenGL normal, roughness and displacement maps.
  Original physical coverage: 3 × 3 metres.
- **Kloofendal Overcast**, Greg Zaal: https://polyhaven.com/a/kloofendal_overcast
  Unclipped 1K Radiance HDR, used for lighting and reflections. The visible sky
  remains procedural.

`manifest.json` records original source URLs, provider MD5, source SHA-256,
packaged SHA-256, sizes and channel interpretation. Original downloads were
verified before packaging. `tools/package-road-material.cjs` performs offline
encoding; there are no downloads or map generation during world streaming.

Colour is sRGB. The normal and packed surface textures are **linear data**.
The surface texture stores height in red and roughness in green. Neither the
asphalt mesh nor the driving physics is displaced by these texture maps.
