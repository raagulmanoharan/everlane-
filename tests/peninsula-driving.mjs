import assert from 'node:assert/strict';
import fs from 'node:fs';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {createCountyDriver} from '../tools/world/drive-vehicle.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {scenicDriveStart} from '../src/drive-starts.js';
import {roadCurvature} from '../src/road-guardrails.js';

const county=readAtlas(),m=county.manifest;
const world=Object.assign(Object.create(World.prototype),{
  county,size:64,seed:m.seedNumber,route:createCountyRoute(county),
  surfaceUniforms:{surfaceWetness:{value:.94},surfaceSnow:{value:0}}
});
const drive=createCountyDriver(world);
function samples(road){
  const p=county.points;
  return Array.from({length:road.count},(_,i)=>{
    const k=(i+road.start)*8;
    return {x:p[k],y:p[k+1]+.055,z:p[k+2],width:road.width,deck:!!(p[k+6]&4)};
  });
}
// Approach each new fork on its actual through road and continue on the
// opposite bank afterwards. Do not reposition the car at a merge or bridge.
function approach(node,omit){
  const roads=m.roads.filter(r=>!omit.includes(r.id)&&r.connections.some(c=>c.node===node));
  assert.equal(roads.length,1,node);
  const road=roads[0],a=samples(road);
  if(road.connections[0].node===node)a.reverse();
  return a.slice(-20,-1);
}
function pedals(a){
  let limit=14;
  for(let i=a.length-1;i>=0;i--){
    if(i>0&&i<a.length-1){
      const d=Math.min(i,a.length-i-1,3);
      const k=roadCurvature(a[i-d],a[i],a[i+d]);
      const ds=Math.hypot(a[i].x-a[i+1].x,a[i].z-a[i+1].z);
      limit=Math.min(20,Math.sqrt(3.25/k),Math.sqrt(limit**2+2*2.5*ds));
    }
    a[i].approachSpeed=limit;
  }
  return a;
}
fs.mkdirSync('artifacts/peninsula',{recursive:true});
for(const link of m.peninsula.links){
  const key=link.id.slice('peninsula-'.length);
  if(process.env.ROAD&&process.env.ROAD!==key)continue;
  const start=scenicDriveStart(world,key);
  assert(start&&start.scenic&&start.roadId===link.id);
  const r=county.roads.get(link.id),a=samples(r);
  assert(r.engineeredSpans.length===2);
  const line=[...approach(r.connections[0].node,[r.id,link.entry]),...a,
    ...approach(r.connections[1].node,[r.id,link.exit]).reverse()];
  for(const direction of [1,-1]){
    const report=await drive(key+' '+direction,pedals(direction>0?line:line.slice().reverse()),20);
    assert(report.maxError<2);
    assert.equal(report.maxFlight,0);
    assert.equal(report.recoveries,0);
    fs.writeFileSync('artifacts/peninsula/'+key+'-'+direction+'.json',JSON.stringify(report));
  }
}
