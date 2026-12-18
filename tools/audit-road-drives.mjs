import fs from "node:fs";
import assert from "node:assert/strict";
import { readAtlas } from "./world/read-atlas.mjs";
import { scenicDriveStart } from "../src/drive-starts.js";
import { World } from "../src/world.js";
import { createCountyRoute } from "../src/county-route.js";
import { createCountyDriver } from "./world/drive-vehicle.mjs";
import { routePoints } from "./world/drive-path.mjs";
const atlas = readAtlas(),
  m = atlas.manifest,
  world = Object.assign(Object.create(World.prototype), {
    county: atlas,
    seed: m.seedNumber,
    route: createCountyRoute(atlas),
    size: 64,
  }),
  drive = createCountyDriver(world),
  results = [];
// Each public entry must start wheels-down, in its own lane, with no
// collision rail between the spawn and the first playable stretch.
for(const id of ['forest-fork','forest-circuit','blackwater','northshore-bridge','headland-fork']){
  const p=scenicDriveStart(world,id);
  assert(p?.scenic&&Number.isFinite(p.x+p.z+p.y+p.yaw),id);
  assert(atlas.candidates(p.x,p.z).some(q=>q.edge===p.roadId && q.structure==='ground' && q.distance<=q.width*.5-1),id);
}

// Include the straight approach and departure. A simulated car starting
// halfway around the corner won't catch a rail blocking the merge.
function continuation(turn, start) {
  const node = turn.connections[start ? 0 : turn.connections.length - 1].node,
    p = routePoints(atlas, world, turn.id),
    a = start ? p[0] : p.at(-1),
    b = start ? p[1] : p.at(-2),
    dx = b.x - a.x,
    dz = b.z - a.z,
    len = Math.hypot(dx, dz);
  const options = m.roads.filter(
    (r) => r.id !== turn.id && r.connections.some((c) => c.node === node),
  );
  for (const r of options.sort(
    (a, b) => (a.kind === "fork") - (b.kind === "fork"),
  )) {
    let path = routePoints(atlas, world, r.id),
      reverse = r.connections[0].node !== node;
    if (reverse) path.reverse();
    const d = path[1],
      dot =
        ((d.x - a.x) * dx + (d.z - a.z) * dz) /
        (Math.hypot(d.x - a.x, d.z - a.z) * len);
    if (dot > -0.99) continue;
    path = path.filter((v) => Math.hypot(v.x - a.x, v.z - a.z) < 130);
    return start ? path.reverse() : path;
  }
  throw Error("No smooth approach for " + turn.id);
}

const routes=[];
for(const turn of m.roads.filter(r=>['network-junction-423','region-node:128'].includes(r.junction)&&r.kind==='fork')){
 const path=[...continuation(turn,true),...routePoints(atlas,world,turn.id),...continuation(turn,false)];
 routes.push([turn.id,path,10]);
}
assert.equal(routes.length,6,'all four turning lanes and both branches of the forest fork');
for (const [id,a,b,speed] of [['cross-0-3',245,405,16],['regional-88',20,201,14],['detour-3--1',165,267,10],['regional-92',10,209,10]]) {
 routes.push([id,routePoints(atlas,world,id).slice(a,b),speed]);
}
for (const [,first,second] of m.levelCrossings) for (const [id,a,b] of [first,second]) {
 const r=atlas.roads.get(id);
 routes.push([id,routePoints(atlas,world,id).filter((_,i)=>Math.abs(atlas.points[(r.start+i)*8+3]-(a+b)/2)<(b-a)*.5+128),11]);
}
assert.equal(routes.length,16,'six complete crossing approaches');
for(const [id,path,speed] of routes)for(const reverse of [false,true]){
 const name=id+(reverse?' return':' outward');
 const {trace,...r}=await drive(name,reverse?[...path].reverse():path,speed);
 assert(r.completed && r.recoveries===0,name);
 results.push(r);
}
fs.mkdirSync('artifacts/regression',{recursive:true});
fs.writeFileSync('artifacts/regression/road-continuity-drives.json',JSON.stringify(results,null,2));
assert.equal(results.length,32);
console.log({drives:results.length,km:results.reduce((n,r)=>n+r.length,0)/1000,
  maxError:Math.max(...results.map(r=>r.maxError)),recoveries:results.reduce((n,r)=>n+r.recoveries,0)});
