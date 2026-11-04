// Geography is a release asset. A URL seed may no longer change the map.
export const COUNTY = Object.freeze({
  id: "mere-county",
  version: 1,
  name: "Mere County",
  seed: "evergreen",
  bounds: Object.freeze({
    minX: -44800,
    maxX: 32000,
    minZ: -74000,
    maxZ: 6000,
  }),
  trunk: Object.freeze({ minZ: -69760, maxZ: 1760, step: 4 }),
  terrainStep: 128,
  roadStep: 8,
  assetRoot: "/world/mere-v1",
});
export function insideCounty(x, z, margin = 0) {
  const b = COUNTY.bounds;
  return (
    Number.isFinite(x) &&
    Number.isFinite(z) &&
    x >= b.minX + margin &&
    x <= b.maxX - margin &&
    z >= b.minZ + margin &&
    z <= b.maxZ - margin
  );
}
