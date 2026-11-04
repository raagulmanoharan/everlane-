import { COUNTY, insideCounty } from "./county-config.js";
import { createWorldBoundary } from "./world-boundary.js";
export function createCountyBoundary(world) {
  const atlas = world.county,
    b = COUNTY.bounds;
  const original = createWorldBoundary(world.seed, {
    roadCenter: (z) => world.roadCenter(z),
    baseHeight: (x, z) => world.landscape().rawHeight(x, z),
    uplift: (z) => world.landscape().uplift(z),
  });
  return {
    ...original,
    heightAt: (x, z) =>
      Math.abs(x - world.roadCenter(z)) < 1000
        ? original.heightAt(x, z)
        : atlas.terrainAt(x, z),
    outside: (x, z) => !insideCounty(x, z, 96),
    detailAllowed: (x, z) => insideCounty(x, z),
    limit: (z, side) =>
      Math.abs((side < 0 ? b.minX : b.maxX) - world.roadCenter(z)),
    coastAt: () => null,
    basinAt: () => null,
    waterLevelAt: (x, z) => atlas.waterLevelAt(x, z),
    lakesNear: (z, radius = 36000) =>
      atlas.manifest.lakes.filter((l) => Math.abs(l.z - z) < radius + l.rz),
  };
}
