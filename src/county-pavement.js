// Pavement clipping is stored as packed floats, decoded only for resident cells.
// Keeping all polygon objects in the JSON manifest makes a dense city expensive
// to load even when the player is on the other side of the county.
const SHARED_CUTTERS = -987654;
export function decodePavement(data, offset, dictionary = 0) {
  if (offset === undefined) return null;
  const read = data.read ?? (index => data[index]);
  let i = offset;
  const origin = [read(i++), read(i++), read(i++)];
  const polygons = () => {
    const out = [],
      count = read(i++);
    for (let n = 0; n < count; n++) {
      const face = [],
        vertices = read(i++);
      for (let v = 0; v < vertices; v++)
        face.push([
          read(i++) + origin[0],
          read(i++) + origin[1],
          read(i++) + origin[2],
        ]);
      out.push(face);
    }
    return out;
  };
  const faces = polygons();
  if (read(dictionary) !== SHARED_CUTTERS)
    return { faces, cutters: polygons().map((points) => ({ points })) };
  const cutters = [],
    count = read(i++);
  for (let n = 0; n < count; n++) {
    const start = dictionary + 2 + read(i++) * 15,
      x = read(start), y = read(start+1), z = read(start+2),
      points = [];
    for (let v = 0; v < 4; v++) {
      const p = start + 3 + v * 3;
      points.push([read(p) + x, read(p + 1) + y, read(p + 2) + z]);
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
