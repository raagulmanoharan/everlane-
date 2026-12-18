import {pavementTriangles, roadHeightOn, roadIntersection, roadPolygon} from './road-paving.js';

// Keep town plazas, grade separations and mixed-surface ramps on their
// authored paving. Only level rural turning fans have land to reclaim.
export function ruralJunctions(manifest) {
  const junctions = new Map();
  if (!manifest.peninsula) return junctions;
  for (const j of manifest.junctions) {
    if (!j.urban && !j.raised && j.radius >= 110) junctions.set(j.id, j);
  }
  const forks = new Set();
  for (const r of manifest.roads) {
    if (r.kind !== 'fork' || !r.junction) continue;
    if (r.urban || r.crosstown || r.accessTransition || r.surface !== 'asphalt') junctions.delete(r.junction);
    forks.add(r.junction);
  }
  for (const id of junctions.keys()) if (!forks.has(id)) junctions.delete(id);
  return junctions;
}

// The baked atlas stores clipped faces and the polygons which owned their
// missing pieces. Restore only cuts made by the old triangular fans. Through
// roads keep priority, including across independently streamed tile seams.
const key = (x,z) => Math.round(x)*200000+Math.round(z);
export function fanCutFilter(junctions) {
  const origins = new Set(Array.from(junctions.values(), j => key(j.x,j.z)));
  return ({points:p}) => {
    for (let i=0; i<2; i++) {
      const a=p[i], b=p[i+2];
      if (a[0]===b[0] && a[2]===b[2] && origins.has(key(a[0],a[2]))) return false;
    }
    return true;
  };
}

// Clip the new turn ribbon against the ordinary lanes and preceding turns.
// Query overlapping segments only. Never recursively decode another cell.
export function paveTurn(cell, nearby, getLane) {
  const poly = roadPolygon(cell), cuts = [];
  for (const index of nearby) {
    const other = getLane(index);
    if (!other) continue;
    const overlap = roadIntersection(poly, roadPolygon(other));
    if (!overlap.length || overlap.some(p => {
      const y=roadHeightOn(other,p);
      return y===null || Math.abs(p[1]-y)>.20;
    })) continue;
    cuts.push(other);
  }
  if (cuts.length) {
    cell.pavementCuts = cuts;
    cell.pavement = pavementTriangles(cell);
  }
}
