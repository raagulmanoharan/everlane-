import Alea from "alea";
import { coastDistance } from "../../src/county-coast.js";
import { junctionApron } from "../../src/junction-apron.js";
import { roadIntersection, roadPolygon } from "../../src/road-paving.js";
import { countyBuildingMassing } from "../../src/county-building-massing.js";
import {countyProfileWeight,countyCrossSectionRise} from "../../src/county-road-profile.js";
import {
  COUNTY_DISTRICTS,
  districtWeight,
} from "../../src/county-districts.js";

// Offline parcels use the actual baked road stations, not an axis-aligned grid.
export function bakeDistricts(manifest, points, options={}) {
  const lots = options.parcels?structuredClone(options.parcels):[],
    occupied = new Map(),
    roadGrid = new Map(),
    apronGrid = new Map(),
    junctions = new Map(manifest.junctions.map((j) => [j.id, j])),
    random = Alea("mere-district-parcels-v1"),
    key = (x, z) => `${Math.floor(x / 64)},${Math.floor(z / 64)}`;
  for (const road of manifest.roads)
    for (let i = road.start; i < road.start + road.count; i++) {
      const p = points[i],
        k = key(p.x, p.z);
      if (!roadGrid.has(k)) roadGrid.set(k, []);
      roadGrid.get(k).push({
        p,
        end: points[Math.min(i + 1, road.start + road.count - 1)],
        width: road.width,
      });
      if (p.flags & 32 && i + 1 < road.start + road.count) {
        const end = points[i + 1],
          j = junctions.get(road.junction),
          edge = (a, side) => [
            a.x + ((a.tz * road.width) / 2) * side,
            a.y + 0.055,
            a.z - ((a.tx * road.width) / 2) * side,
          ],
          polygon = roadPolygon({
            points: junctionApron(
              [edge(p, 1), edge(p, -1), edge(end, 1), edge(end, -1)],
              j,
            ),
          });
        const xs = polygon.map((p) => p[0]),
          zs = polygon.map((p) => p[2]);
        for (
          let x = Math.floor(Math.min(...xs) / 64);
          x <= Math.floor(Math.max(...xs) / 64);
          x++
        )
          for (
            let z = Math.floor(Math.min(...zs) / 64);
            z <= Math.floor(Math.max(...zs) / 64);
            z++
          ) {
            const key = `${x},${z}`;
            if (!apronGrid.has(key)) apronGrid.set(key, []);
            apronGrid.get(key).push(polygon);
          }
      }
    }
  const around = (grid, x, z) => {
    const out = [],
      ix = Math.floor(x / 64),
      iz = Math.floor(z / 64);
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++)
        out.push(...(grid.get(`${ix + dx},${iz + dz}`) || []));
    return out;
  };
  const nodeGrid = new Map();
  for (const n of manifest.junctions) {
    const k = key(n.x, n.z);
    if (!nodeGrid.has(k)) nodeGrid.set(k, []);
    nodeGrid.get(k).push(n);
  }
  for (const d of (options.parcels?[]:COUNTY_DISTRICTS.filter((d) =>
    ["city", "village"].includes(d.kind),
  ))) {
    const city = d.kind === "city",
      spacing = city ? 40 : 24;
    for (const r of manifest.roads) {
      if (["fork", "bend", "ramp"].includes(r.kind) || r.surface === "dirt")
        continue;
      let next = city ? spacing : 20;
      for (let i = r.start + 1; i < r.start + r.count - 1; i++) {
        const p = points[i];
        if (p.s < next) continue;
        next = p.s + spacing;
        if (
          p.deck ||
          districtWeight(d, p.x, p.z) < 0.45 ||
          Math.abs(points[i + 1].y - p.y) / (points[i + 1].s - p.s) > 0.045
        )
          continue;
        if (
          around(nodeGrid, p.x, p.z).some(
            (n) => Math.hypot(n.x - p.x, n.z - p.z) < (r.urban ? 40 : 65),
          )
        )
          continue;
        for (const side of [-1, 1]) {
            if (random() < (city ? 0.035 : 0.12)) continue;
            // A street segment shares a building language and a narrow height
            // band. Individual premises vary within it, rather than alternating
            // unrelated towers on every plot. One frontage row keeps every
            // entrance connected without paths through somebody else's parcel.
            const blockRandom=Alea(d.id,r.parent||r.id,Math.floor(p.s/240),'architecture-v2'),
              blockTone=blockRandom(),
              family=d.style==='port'?(blockTone<.78?'loft':'masonry'):blockTone<.46?'terrace':blockTone<.78?'masonry':'stepped',
              width = city ? 33 + random() * 4.5 : 7 + random() * 6,
              depth = city ? 17 + random() * 7 : 7 + random() * 3;
            const offset =
                r.width / 2 + (city?3.6:5) + depth / 2 + (random() - 0.5) * (city?.6:3),
              nx = p.tz * side,
              nz = -p.tx * side,
              x = p.x + nx * offset,
              z = p.z + nz * offset,
              angle = Math.atan2(nx, nz),
              radius = Math.hypot(width, depth) / 2 + 3;
            if (
              coastDistance(x, z) < 60 ||
              manifest.lakes.some(
                (l) => Math.hypot((x - l.x) / l.rx, (z - l.z) / l.rz) < 1.06,
              )
            )
              continue;
            if (
              around(roadGrid, x, z).some((q) => {
                // Intersect the whole segment with an expanded oriented parcel.
                // Point-only tests miss corners between eight-metre road samples.
                const c = Math.cos(angle),
                  s = Math.sin(angle),
                  local = (p) => [
                    c * (p.x - x) - s * (p.z - z),
                    s * (p.x - x) + c * (p.z - z),
                  ],
                  a = local(q.p),
                  b = local(q.end),
                  // A ground station immediately before a bridge is not a
                  // safe building parcel: its far corners can intersect the
                  // under-deck clearance/abutment cut on the next segment.
                  margin=q.p.deck||q.end.deck?8.2:2,
                  half = [
                    width / 2 + q.width / 2 + margin,
                    depth / 2 + q.width / 2 + margin,
                  ];
                let enter = 0,
                  leave = 1;
                for (let axis = 0; axis < 2; axis++) {
                  const delta = b[axis] - a[axis];
                  if (Math.abs(delta) < 1e-8) {
                    if (Math.abs(a[axis]) > half[axis]) return false;
                    continue;
                  }
                  const lo = (-half[axis] - a[axis]) / delta,
                    hi = (half[axis] - a[axis]) / delta;
                  enter = Math.max(enter, Math.min(lo, hi));
                  leave = Math.min(leave, Math.max(lo, hi));
                  if (enter > leave) return false;
                }
                return true;
              })
            )
              continue;
            const c = Math.cos(angle),
              s = Math.sin(angle),
              parcel = [
                [-1, -1],
                [1, -1],
                [1, 1],
                [-1, 1],
              ].map(([u, v]) => {
                const a = u * (width / 2 + 2),
                  b = v * (depth / 2 + 2);
                return [x + c * a + s * b, p.y, z - s * a + c * b];
              });
            // Oriented parcel footprints retain real alleys on curved streets;
            // bounding circles unnecessarily removed neighbouring frontages.
            if(around(occupied,x,z).some(l=>Math.hypot(l.x-x,l.z-z)<radius+l.radius&&roadIntersection(parcel,l.parcel).length))continue;
            if (
              around(apronGrid, x, z).some(
                (poly) => roadIntersection(parcel, poly).length,
              )
            )
              continue;
            const core = Math.max(
                0,
                1 -
                  Math.hypot(
                    (x - d.x) / (d.rx * 0.7),
                    (z - d.z) / (d.rz * 0.7),
                  ),
              ),
              floors = city
                ? d.style === "port"
                  ? 2 + Math.floor(blockRandom()*2+random()*2)
                  : family==='terrace'
                    ? 3+Math.floor(blockRandom()*2+random()*1.8+core*2)
                    : family==='stepped'
                      ? 6+Math.floor(blockRandom()*3+random()*3+core*12)
                      : 4+Math.floor(blockRandom()*3+random()*2+core*6)
                : 1 + (random() > 0.65 ? 1 : 0),
              height = city ? floors * 2.9 + 0.5 : floors * 2.8,
              variant = Math.floor(random() * 3),
              id = `${d.id}:lot:${lots.length}`;
            const lot = {
              id,
              index: 1000000 + lots.length,
              villageId: d.id,
              countyDistrict: d.id,
              countyRoad: r.id,
              station: p.s,
              settlement: true,
              type: city
                ? "cottage"
                : random() < 0.15
                  ? "shop"
                  : random() < 0.13
                    ? "barn"
                    : "cottage",
              routeZ: p.z,
              roadX: p.x,
              side,
              angle,
              nx,
              nz,
              x,
              y: p.y + 0.12,
              z,
              width,
              depth,
              height,
              floors,
              floorHeight: city ? 2.9 : 2.8,
              rooms: 1,
              offset,
              near: r.width / 2 + 1.5,
              far: offset + depth / 2 + 2,
              lotHalfWidth: width / 2 + 2,
              variant,
              decay: 0.5 + random() * 0.4,
              fogTown: city,
              architectureFamily: city?family:'village',
              streetBlock: `${d.id}:${r.parent||r.id}:${Math.floor(p.s/240)}`,
              signVariant: Math.floor(random() * 18),
              district: d.kind,
              villageForm: "forecourt",
              facadeTone: Math.floor(random() * 5),
              roofRise: 1.4 + random() * 0.7,
              litWindows: false,
              accessHalfWidth: 3,
              colliders: [
                {
                  center: [0, height / 2, 0],
                  halfExtents: [width / 2, height / 2, depth / 2],
                },
              ],
            };
            if(city)lot.colliders=countyBuildingMassing(lot).masses.map(m=>({center:[m.x,m.y,m.z],halfExtents:[m.w/2,m.h/2,m.d/2]}));
            lots.push(lot);
            const k = key(x, z);
            if (!occupied.has(k)) occupied.set(k, []);
            occupied.get(k).push({ x,z,radius,parcel });
          }
      }
    }
  }
  const roadworks = [];
  for (const [index, parent] of [
    "belt--8-3",
    "cross-3-1",
    "belt-8-4",
  ].entries()) {
    const r = manifest.roads
      .filter((r) => r.parent === parent && r.width >= 10 && r.length > 950)
      .sort((a, b) => b.length - a.length)[0];
    if (!r) throw Error("No roadworks host " + parent);
    const length = 420,
      start = (r.length - length) / 2,
      at = (s) => {
        let i = r.start;
        while (i < r.start + r.count - 2 && points[i + 1].s < s) i++;
        const a = points[i],
          b = points[i + 1],
          t = Math.max(0, Math.min(1, (s - a.s) / (b.s - a.s)));
        return {
          x: a.x + (b.x - a.x) * t,
          y: a.y + (b.y - a.y) * t + 0.055,
          z: a.z + (b.z - a.z) * t,
          tx: a.tx,
          tz: a.tz,
          profileWeight:countyProfileWeight(r,a.s)*(1-t)+countyProfileWeight(r,b.s)*t,
        };
      };
    const weight = (s) => {
        const t = Math.max(
          0,
          Math.min(1, Math.min(s / 100, (length - s) / 100)),
        );
        return t * t * (3 - 2 * t);
      },
      barriers = [],
      path = [];
    for (let s = 0; s <= length; s += 4) {
      const p = at(start + s),
        shift = weight(s) * 2.6;
      path.push({
        ...p,
        x: p.x + p.tz * shift,
        z: p.z - p.tx * shift,
        y: p.y+countyCrossSectionRise(r.width,r.surface,shift/(r.width/2),p.profileWeight),
        width: 6.4,
        s,
      });
      const offset = -r.width / 2 + 0.4 + weight(s) * (r.width / 2 - 1.2);
      barriers.push({
        id: `roadworks-${index}:${s}`,
        x: p.x + p.tz * offset,
        y: p.y + countyCrossSectionRise(r.width,r.surface,offset/(r.width/2),p.profileWeight) + 0.44,
        z: p.z - p.tx * offset,
        halfExtents: [0.35, 0.44, 1.75],
        rotationY: Math.atan2(p.tx, p.tz),
        material: "concrete",
        orange: s % 12 === 0,
        work: index,
      });
    }
    const signs = [];
    for (const direction of [1, -1]) {
      const p = at(direction === 1 ? start - 180 : start + length + 180),
        tx = p.tx * direction,
        tz = p.tz * direction;
      signs.push({
        id: `roadworks-${index}:warning:${direction}`,
        x: p.x + tz * (r.width / 2 + 3),
        z: p.z - tx * (r.width / 2 + 3),
        heading: Math.atan2(-tx, -tz),
        routeZ: p.z,
        title: "ROAD WORKS",
        subtitle: "DIVERSION · 30 KM/H",
        footer: "KEEP TO THE MARKED ROUTE",
        arrow: direction === 1 ? "→" : "←",
        road: r.id,
      });
    }
    roadworks.push({
      id: `roadworks-${index}`,
      road: r.id,
      parent,
      start,
      length,
      barriers,
      path,
      signs,
    });
  }
  return { districts: COUNTY_DISTRICTS, districtLots: lots, roadworks };
}
