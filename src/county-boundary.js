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
    heightAt: (x, z) => {
      const distance=Math.abs(x-world.roadCenter(z));
      if(distance<=640)return original.heightAt(x,z);
      if(distance>=1000)return atlas.terrainAt(x,z);
      const t=(distance-640)/360,blend=t*t*(3-2*t);
      return original.heightAt(x,z)*(1-blend)+atlas.terrainAt(x,z)*blend;
    },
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
