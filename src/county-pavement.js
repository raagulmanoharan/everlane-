// Pavement clipping is stored as packed floats, decoded only for resident cells.
// Keeping all polygon objects in the JSON manifest makes a dense city expensive
// to load even when the player is on the other side of the county.
export function decodePavement(data, offset) {
  if (offset === undefined) return null;
  let i = offset;
  const origin = [data[i++], data[i++], data[i++]];
  const polygons = () => {
    const out = [],
      count = data[i++];
    for (let n = 0; n < count; n++) {
      const face = [],
        vertices = data[i++];
      for (let v = 0; v < vertices; v++)
        face.push([
          data[i++] + origin[0],
          data[i++] + origin[1],
          data[i++] + origin[2],
        ]);
      out.push(face);
    }
    return out;
  };
  return {
    faces: polygons(),
    cutters: polygons().map((points) => ({ points })),
  };
}
export function packPavement(records) {
  const offsets = {},
    values = [];
  for (const [id, record] of Object.entries(records)) {
    offsets[id] = values.length;
    const p = record.cutters[0]?.points[0] || record.faces[0]?.[0] || [0, 0, 0],
      origin = p.map((v) => Math.floor(v / 128) * 128);
    values.push(...origin);
    for (const polygons of [
      record.faces,
      record.cutters.map((c) => c.points),
    ]) {
      values.push(polygons.length);
      for (const polygon of polygons) {
        values.push(polygon.length);
        for (const p of polygon) values.push(...p.map((v, k) => v - origin[k]));
      }
    }
  }
  return { offsets, data: new Float32Array(values) };
}
