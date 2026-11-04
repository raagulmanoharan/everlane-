// Fill the inside of an at-grade turning radius. A road junction is one paved
// surface with rounded outer kerbs, not separate ribbons around triangular holes.
export function junctionApron(points, origin) {
  const p = points.map((v) => [...v]),
    cx = p.reduce((s, v) => s + v[0], 0) / 4,
    cz = p.reduce((s, v) => s + v[2], 0) / 4;
  const side =
    (p[0][0] - p[1][0]) * (origin.x - cx) +
      (p[0][2] - p[1][2]) * (origin.z - cz) >
    0
      ? 0
      : 1;
  p[side] = [origin.x, origin.y + 0.055, origin.z];
  p[side + 2] = [...p[side]];
  return p;
}
export function containsRoadPolygon(points, x, z, margin = 0) {
  const order = [0, 1, 3, 2];
  let positive = false,
    negative = false;
  for (let i = 0; i < 4; i++) {
    const a = points[order[i]],
      b = points[order[(i + 1) % 4]],
      dx = b[0] - a[0],
      dz = b[2] - a[2],
      cross = dx * (z - a[2]) - dz * (x - a[0]),
      tolerance = margin * Math.hypot(dx, dz) + 1e-5;
    if (cross > tolerance) positive = true;
    if (cross < -tolerance) negative = true;
  }
  return !(positive && negative);
}
