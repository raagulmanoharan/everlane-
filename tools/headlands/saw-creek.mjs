// Derive the Blender alignment from the current playable road. No GIS copy.
import {SAW_CREEK as site} from '../../src/saw-creek.js';
import {World} from '../../src/world.js';
import {createCountyRoute} from '../../src/county-route.js';
import {readAtlas} from '../world/read-atlas.mjs';
import {writeFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
const atlas=readAtlas(),road=atlas.roads.get(site.road),p=atlas.points;
const world=Object.assign(Object.create(World.prototype),{county:atlas,route:createCountyRoute(atlas),seed:atlas.manifest.seedNumber,size:64});
const span=road.engineeredSpans[1],out='artifacts/creek';
const first=Math.round(span.from/(road.length/(road.count-1))),last=site.end;
assert.equal(first,site.start);
assert.equal(last-first,54);
const rows=[];
for(let i=first-6;i<=last+6;i++){
  const k=(road.start+i)*8;
  const [x,y,z,s,dx,dz,flags]=p.subarray(k,k+7);
  assert.equal(!!(flags&4),i>=first&&i<last);
  const ground=[];
  for(const l of [-8,-6,-5,0,5,6,8])ground.push(+world.groundHeightAt(x+dz*l,z-dx*l).toFixed(3));
  rows.push({index:i,s:(i-first)*5,x,y:y+.055,z,dx,dz,ground});
}
const origin=rows.find(row=>row.s===135);
mkdirSync(out,{recursive:true});
writeFileSync(out+'/survey.json',JSON.stringify({origin,rows,width:road.width},null,2));
console.log({origin,first,last,width:road.width});
console.log('Road and approach levels',rows.filter(r=>r.s<=0||r.s>=270||[55,215].includes(r.s)).map(r=>[r.s,+r.y.toFixed(2),...r.ground]));
console.log('Supports',atlas.supportsNear(origin.x,origin.z,230,(x,z)=>world.groundHeightAt(x,z)).map(o=>[(Number(o.id.split(':')[1])-road.start-first)*5+2.5,o.height]));
