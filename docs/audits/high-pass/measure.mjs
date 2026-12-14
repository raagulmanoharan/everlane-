// Run from the project root with the committed county release. Read-only.
import { readAtlas } from '../../../tools/world/read-atlas.mjs';
import { DRIVE_STARTS, driveStartPose } from '../../../src/drive-starts.js';
import { createRoutePlanner } from '../../../src/county-route-planner.js';
import { PASSES } from '../../../src/upland-passes.js';
import { COUNTY } from '../../../src/county-config.js';

const atlas = readAtlas();
const { manifest: m, points: p } = atlas;
const round = v => Math.round(v * 100) / 100;
const percent = (n, d) => d ? round(100 * n / d) : null;
const paths = m.roads.map(r => {
  const bounds = [Infinity, Infinity, -Infinity, -Infinity];
  for (let k = r.start * 8; k < (r.start + r.count) * 8; k += 8) {
    bounds[0] = Math.min(bounds[0], p[k]);
    bounds[1] = Math.min(bounds[1], p[k+2]);
    bounds[2] = Math.max(bounds[2], p[k]);
    bounds[3] = Math.max(bounds[3], p[k+2]);
  }
  return {r, bounds};
});
const plan = createRoutePlanner(atlas, paths);

function segments(first, count) {
  let flat = 0, distance = 0, minY = Infinity, maxY = -Infinity;
  for (let i = first; i < first + count; i++) {
    const k = i * 8;
    minY = Math.min(minY, p[k+1]);
    maxY = Math.max(maxY, p[k+1]);
    if (i === first) continue;
    const d = Math.hypot(p[k] - p[k-8], p[k+2] - p[k-6]);
    distance += d;
    if (Math.abs(p[k+1] - p[k-7]) < 0.001 * d) flat += d;
  }
  return {flat, distance, minY, maxY};
}
function roadStats(roads) {
  let flat = 0, distance = 0, standard = 0;
  for (const r of roads) {
    const s = segments(r.start, r.count);
    distance += s.distance;
    flat += s.flat;
    if (r.width === 7.2 || r.width === 10.2) standard += s.distance;
  }
  return {pieces: roads.length, km: round(distance / 1000),
    belowPointOnePercentGradeByLength: percent(flat, distance),
    width7_2or10_2metresByLength: percent(standard, distance)};
}
const surface = r => !r.junction && !r.elevatedDistrict && ['avenue','street'].includes(r.kind);
const cities = {};
for (const name of ['mere-city', 'dunwich', 'greyhaven']) {
  const roads = m.roads.filter(r => r.settlement === name);
  const turns = roads.filter(r => r.junction);
  const core = roads.filter(r => surface(r) && r.id.startsWith(name + ':'));
  const junctions = m.junctions.filter(j => j.id.startsWith(name + ':block:'));
  const elevations = new Map();
  for (const j of junctions) {
    const y = round(j.y);
    elevations.set(y, (elevations.get(y) || 0) + 1);
  }
  const [modeHeight, modeCount] = [...elevations].sort((a,b) => b[1]-a[1])[0] || [];
  const lots = m.districtLots.filter(l => l.countyDistrict === name);
  cities[name] = {allRoadPieces: roads.length, junctionPieces: turns.length,
    allSurfaceStreets: roadStats(roads.filter(surface)),
    ...(junctions.length ? {
      coreStreets: roadStats(core), coreBlockJunctionCount: junctions.length,
      mostCommonHeightMetresToCm: modeHeight, junctionsAtThatHeight: modeCount,
      namesSharedByBothAxes: [...new Set(core.filter(r => r.id.includes(':east:')).map(r => r.name))]
        .filter(name => core.some(r => r.id.includes(':north:') && r.name === name))
    } : {}),
    lots: lots.length,
    buildingHeightRangeMetres: [round(Math.min(...lots.map(l => l.height))), round(Math.max(...lots.map(l => l.height)))]};
}
const crossing = m.junctions.find(j => j.id === 'mere-city:block:11:8');
const junction = {
  id: crossing.id,
  approachSetbacksMetres: m.nodes.filter(n => n.id.startsWith(crossing.id + '/arm-'))
    .map(n => round(Math.hypot(n.x-crossing.x, n.z-crossing.z))),
  turnPieces: m.roads.filter(r => r.junction === crossing.id)
    .map(r => ({kind:r.kind, width:r.width, length:round(r.length)}))
};
const bends = PASSES.map(({road, index}) => {
  const first = atlas.roads.get(road).start + index;
  const {distance} = segments(first, 27);
  const stationDelta = p[(first + 26) * 8 + 3] - p[first * 8 + 3];
  return {road, index, stationMetres: round(stationDelta), centrelineXZMetres: round(distance),
    differenceMetres: round(distance - stationDelta)};
});
const starts = DRIVE_STARTS.flatMap(s => [1,-1].map(direction => driveStartPose(atlas, s, direction)));
const failures = [];
let checked = 0;
for (const start of starts) {
  for (const district of m.districts) {
    checked++;
    if (!plan(start, district)) failures.push([start.id, start.direction, district.id]);
  }
}
const {minX,maxX,minZ,maxZ} = COUNTY.bounds;
const scale = Math.min(850/(maxX-minX),930/(maxZ-minZ));
const town = {x:322.062502276208,y:29.538708833781232,z:-1380.3766307712126};
const pins = [[90,500],[460,500]].map(([u,v]) => {
  const target = {x:(maxX+minX)/2+(u-460)/scale, z:(maxZ+minZ)/2-(v-500)/scale};
  const route = plan(town, target);
  return {u,v, target, name:route.name, routeMetres:round(route.metres),
    snapMetres:round(Math.hypot(target.x-route.x,target.z-route.z))};
});
const urban = m.roads.filter(r => r.urban && surface(r));
const rural = m.roads.filter(r => !r.urban && !r.junction && ['county','arterial','coast','highway'].includes(r.kind));
console.log(JSON.stringify({
  assetRoot: COUNTY.assetRoot,
  roadPointHash:m.sha256, mapRoadPaths:paths.length, graphEdges:m.graph.length,
  namedMereCountyRoad:paths.filter(({r}) => r.name === 'Mere County Road').length,
  urban:roadStats(urban), regional:roadStats(rural), cities, junction, bends,
  starts:starts.length, districts:m.districts.length, routeChecks:checked, failures, pins,
  metresPerCountyCanvasPixel:round(1/scale), pixelsPer200mReliefCellAtMaxZoom:round(200*scale*24)
}, null, 2));
