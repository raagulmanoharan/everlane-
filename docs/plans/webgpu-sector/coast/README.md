# Mere Lantern Wharf · WebGPU study

Actual browser captures of the isolated lighthouse, water and vegetation experiment. These are diagnostic scene views, not ImageGen output or proof of production performance. [Implementation, validation and limitations](RESULTS.md).

## Shoreline

![Shoreline vegetation and lighthouse](evidence/shore.png)

## Water and lighthouse

![Native WebGPU water reflection](evidence/water.png)

## Dusk

![Lighthouse at dusk](evidence/shore-dusk.png)

## Run locally

From the repository root:

```sh
npm run dev --prefix experiments/webgpu-sector
```

Open the printed URL with `?scene=coast`. Requires a browser and adapter supporting WebGPU. Keys 1–4 select diagnostic views; N switches dusk; drag to inspect. The original court remains the default scene. No merge or deployment is part of this study.
