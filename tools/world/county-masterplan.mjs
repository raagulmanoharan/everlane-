// Offline geographic plan in metres. Regional settlements constrain the roads.
export const MASTERPLAN = {
  revision: 2,
  spine: [
    [-74000, -2200],
    [-68000, -1200],
    [-59000, 3200],
    [-51000, 4700],
    [-43000, 1200],
    [-36000, -2400],
    [-28000, -1800],
    [-21000, -3900],
    [-14000, -1300],
    [-7500, 1500],
    [180, 0],
    [6000, -900],
  ],
  regionalColumns: {
    "-24": [-24500, -23000, -24800, -23500, -22100, -24600],
    "-8": [-12500, -9700, -11800, -14500, -10100, -6600],
    8: [6800, 11200, 8500, 11500, 14600, 7800],
    24: [24500, 22700, 26900, 25000, 22200, 27600],
  },
  regionalZ: {
    "-24": [-3800, -1800, 2600, 2200, -900, 4800],
    "-8": [-1400, -2500, 1000, 3500, -1600, 1800],
    8: [-600, 2300, -2500, -3200, 800, 2600],
    24: [-2600, 1400, 2400, -1900, -2400, 7700],
  },
  corridors: [
    {
      id: "west",
      name: "A2 · Mere Regional Highway",
      via: ["Greyhaven", "Mere City", "North Fell"],
    },
    {
      id: "east",
      name: "A3 · Pine Reach–Dunwich Highway",
      via: ["Alder", "Pine Reach", "Dunwich"],
    },
    {
      id: "coast",
      name: "C4 · Greywater Coast Road",
      via: ["Bracken", "Greyhaven", "Mere Downs"],
    },
    {
      id: "valley",
      name: "A7 · Old Mere Valley Road",
      via: ["North Fell", "Mere outskirts", "Blackwater", "South Downs"],
    },
  ],
};
// Cubic Hermite alignment, sampled by the baker rather than solved at runtime.
export function plannedCenter(z, order = 0) {
  const knots = MASTERPLAN.spine;
  let i = knots.findIndex(
    (p, i) => i < knots.length - 1 && z <= knots[i + 1][0],
  );
  if (i < 0) i = knots.length - 2;
  const slope = (i) => {
    const a = knots[Math.max(0, i - 1)],
      b = knots[Math.min(knots.length - 1, i + 1)];
    return (b[1] - a[1]) / (b[0] - a[0]);
  };
  const a = knots[i],
    b = knots[i + 1],
    h = b[0] - a[0];
  const t = Math.max(0, Math.min(1, (z - a[0]) / h)),
    m = slope(i) * h,
    n = slope(i + 1) * h;
  if (order === 1)
    return (
      ((6 * t * t - 6 * t) * a[1] +
        (3 * t * t - 4 * t + 1) * m +
        (-6 * t * t + 6 * t) * b[1] +
        (3 * t * t - 2 * t) * n) /
      h
    );
  if (order === 2)
    return (
      ((12 * t - 6) * a[1] +
        (6 * t - 4) * m +
        (-12 * t + 6) * b[1] +
        (6 * t - 2) * n) /
      (h * h)
    );
  return (
    (2 * t * t * t - 3 * t * t + 1) * a[1] +
    (t * t * t - 2 * t * t + t) * m +
    (-2 * t * t * t + 3 * t * t) * b[1] +
    (t * t * t - t * t) * n
  );
}
