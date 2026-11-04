// Pavement clipping is stored as packed floats, decoded only for resident cells.
// Keeping all polygon objects in the JSON manifest makes a dense city expensive
// to load even when the player is on the other side of the county.
const SHARED_CUTTERS = -987654;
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
  const faces = polygons();
  if (data[0] !== SHARED_CUTTERS)
    return { faces, cutters: polygons().map((points) => ({ points })) };
  const cutters = [],
    count = data[i++];
  for (let n = 0; n < count; n++) {
    const start = 2 + data[i++] * 15,
      o = data.subarray(start, start + 3),
      points = [];
    for (let v = 0; v < 4; v++) {
      const p = start + 3 + v * 3;
      points.push([data[p] + o[0], data[p + 1] + o[1], data[p + 2] + o[2]]);
    }
    cutters.push({ points });
  }
  return { faces, cutters };
}
export function packPavement(records) {
  const offsets = {},
    dictionary = new Map(),
    shared = [],
    values = [];
  const cutterId = ({ points }) => {
    const key = points.flat().join(",");
    if (dictionary.has(key)) return dictionary.get(key);
    if (points.length !== 4)
      throw Error("Road cutter must use the four-point cell format");
    const id = dictionary.size,
      origin = points[0].map((v) => Math.floor(v / 128) * 128);
    dictionary.set(key, id);
    shared.push(...origin);
    for (const p of points) shared.push(...p.map((v, k) => v - origin[k]));
    return id;
  };
  for (const [id, record] of Object.entries(records)) {
    offsets[id] = values.length;
    const p = record.cutters[0]?.points[0] || record.faces[0]?.[0] || [0, 0, 0],
      origin = p.map((v) => Math.floor(v / 128) * 128);
    values.push(...origin);
    for (const polygons of [record.faces]) {
      values.push(polygons.length);
      for (const polygon of polygons) {
        values.push(polygon.length);
        for (const p of polygon) values.push(...p.map((v, k) => v - origin[k]));
      }
    }
    values.push(record.cutters.length);
    for (const cutter of record.cutters) values.push(cutterId(cutter));
  }
  const prefix = shared.length + 2,
    data = new Float32Array(prefix + values.length);
  data[0] = SHARED_CUTTERS;
  data[1] = dictionary.size;
  data.set(shared, 2);
  data.set(values, prefix);
  for (const id of Object.keys(offsets)) offsets[id] += prefix;
  return { offsets, data };
}
