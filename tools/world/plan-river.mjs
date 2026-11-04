import { coastX } from "../../src/county-coast.js";
// A real reservoir outlet, broadening into a tidal estuary at the western sea.
export function planMereRiver(level) {
  const knots = [
    [coastX(-54000) - 400, -54000],
    [-24700, -54400],
    [-21000, -52600],
    [-16600, -53400],
    [-12500, -50200],
    [-8000, -50900],
    [-3000, -48200],
    [1600, -49100],
    [6500, -47900],
    [11200, -49100],
    [14700, -48000],
    [16300, -47700],
  ];
  const points = [];
  let length = 0;
  for (let i = 0; i < knots.length - 1; i++) {
    const a = knots[Math.max(0, i - 1)],
      b = knots[i],
      c = knots[i + 1],
      d = knots[Math.min(knots.length - 1, i + 2)];
    const count = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 160);
    for (let j = 0; j < count; j++) {
      const t = j / count,
        t2 = t * t,
        t3 = t2 * t;
      const p = [0, 1].map(
        (k) =>
          0.5 *
          (2 * b[k] +
            (-a[k] + c[k]) * t +
            (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 +
            (-a[k] + 3 * b[k] - 3 * c[k] + d[k]) * t3),
      );
      if (points.length)
        length += Math.hypot(p[0] - points.at(-1).x, p[1] - points.at(-1).z);
      points.push({ x: p[0], z: p[1], s: length });
    }
  }
  const last = knots.at(-1);
  length += Math.hypot(last[0] - points.at(-1).x, last[1] - points.at(-1).z);
  points.push({ x: last[0], z: last[1], s: length });
  for (const p of points) {
    const t = p.s / length;
    p.y = level * t;
    p.width =
      240 + 75 * Math.sin(t * 19) ** 2 + 380 * (1 - Math.min(1, t / 0.15));
  }
  return [{ id: "mere-river", name: "Mere River", points }];
}
