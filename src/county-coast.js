// Fixed coastal geography shared by the offline baker and runtime water queries.
export const COUNTY_COAST = Object.freeze({
  id: "greywater-sea",
  name: "Greywater Sea",
  level: 0,
});
const COAST_POINTS = [
  [-114000, -33000],
  [-74000, -33200],
  [-65000, -29300],
  [-57000, -26500],
  [-50000, -27400],
  [-43000, -30800],
  [-35000, -34100],
  [-26000, -30900],
  [-18000, -26700],
  [-12000, -28800],
  [-6000, -33100],
  [1000, -35900],
  [6000, -35000],
  [46000, -36000],
];
export function coastX(z) {
  let i = COAST_POINTS.findIndex(
    (p, i) => i < COAST_POINTS.length - 1 && z <= COAST_POINTS[i + 1][0],
  );
  if (i < 0) i = COAST_POINTS.length - 2;
  const a = COAST_POINTS[i],
    b = COAST_POINTS[i + 1],
    h = b[0] - a[0],
    t = Math.max(0, Math.min(1, (z - a[0]) / h));
  const slope = (i) => {
    const a = COAST_POINTS[Math.max(0, i - 1)],
      b = COAST_POINTS[Math.min(COAST_POINTS.length - 1, i + 1)];
    return (b[1] - a[1]) / (b[0] - a[0]);
  };
  const broad =
    (2 * t * t * t - 3 * t * t + 1) * a[1] +
    (t * t * t - 2 * t * t + t) * h * slope(i) +
    (-2 * t * t * t + 3 * t * t) * b[1] +
    (t * t * t - t * t) * h * slope(i + 1);
  // The old inland road bypasses a long point cut by two tidal creeks.
  // Keep the same section as tools/world/rainshadow/peninsula.py.
  let point=0;
  if(z < -7720 && z > -12910){
    const t=(-z-7720)/5190;
    point=Math.sin(Math.PI*t)**2*(1430+92*Math.sin(z/244)+36*Math.cos(z/123));
  }
  return broad + Math.sin(z / 720 - 1.3) * 150 + Math.sin(z / 195) * 28-point;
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
// The sampled relief includes seabed on the inland side of a few cliffs.
// Meet sea level at the surveyed coast and build a low, irregular foreshore
// before river carving, road grading or foundation placement.
export function shoreBank(distance,z,base){
  if(distance>=240)return base;
  const t=Math.min(1,distance/42),bank=distance*(.108+.022*Math.sin(z/19)+.014*Math.sin(z/7));
  const end=Math.max(0,Math.min(1,(distance-135)/105));
  const floor=Math.min(5,bank)*(1-end*end*(3-2*end));
  const shore=bank+(base-bank)*t*t*(3-2*t);
  return Math.max(shore,floor+Math.min(0,base)*end*end*(3-2*end));
}

export function coastlinePoints(minZ, maxZ, step = 128) {
  const p = [];
  for (let z = maxZ; z >= minZ; z -= step) p.push([coastX(z), z]);
  if (p.at(-1)[1] !== minZ) p.push([coastX(minZ), minZ]);
  return p;
}
