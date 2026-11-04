// Fixed coastal geography shared by the offline baker and runtime water queries.
export const COUNTY_COAST = Object.freeze({
  id: "greywater-sea",
  name: "Greywater Sea",
  level: 0,
});
export function coastX(z) {
  // Broad bays, secondary headlands and eroded shoreline detail. Remain west
  // of all existing destinations and the historical western regional spine.
  return (
    -29100 +
    Math.sin((z + 1400) / 6300) * 1100 +
    Math.sin(z / 2200 + 0.7) * 620 +
    Math.sin(z / 720 - 1.3) * 180 +
    Math.sin(z / 195) * 32
  );
}
export function coastDistance(x, z) {
  return x - coastX(z);
}
export function coastHeight(x, z, base) {
  const d = coastDistance(x, z),
    smooth = (a, b, v) => {
      const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
      return t * t * (3 - 2 * t);
    };
  if (d < 0) return -3 - Math.min(90, -d * 0.13);
  if (d > 2400) return base;
  const cliff = 18 + 26 * (0.5 + 0.5 * Math.sin(z / 3700 + 0.4)),
    shore =
      cliff * smooth(0, 170, d) +
      Math.sin(z / 210 + x / 170) * 1.8 * smooth(10, 70, d);
  return shore + (base - shore) * smooth(320, 2400, d);
}
export function coastlinePoints(minZ, maxZ, step = 128) {
  const p = [];
  for (let z = maxZ; z >= minZ; z -= step) p.push([coastX(z), z]);
  if (p.at(-1)[1] !== minZ) p.push([coastX(minZ), minZ]);
  return p;
}
