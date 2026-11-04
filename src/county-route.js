import { createLandscape } from "./landscape.js";
export function createCountyRoute(atlas) {
  const center = (z) => atlas.trunkAt(z).x,
    height = (z) => atlas.trunkAt(z).y,
    derivative = (z) => (center(z + 4) - center(z - 4)) / 8;
  const curvature = (z) =>
    Math.abs(center(z + 4) - 2 * center(z) + center(z - 4)) /
    16 /
    (1 + derivative(z) ** 2) ** 1.5;
  return {
    center,
    height,
    derivative,
    curvature,
    landscape: createLandscape(String(atlas.manifest.seedNumber)),
    heightDerivative: (z) => (height(z + 4) - height(z - 4)) / 8,
    grade: (z) =>
      (height(z + 4) - height(z - 4)) / 8 / Math.hypot(1, derivative(z)),
    bridgeAt: (z) =>
      atlas.manifest.bridges.find((b) => z >= b.start && z <= b.end) || null,
    crossSection: (z) => ({
      halfWidth: atlas.trunkAt(z).halfWidth,
      kind: "county-highway",
    }),
    characterAt: () => ({ kind: "authored", district: "mere-county" }),
    get cacheSize() {
      return 0;
    },
    get sampleCacheSize() {
      return 0;
    },
    clearCache() {},
  };
}
