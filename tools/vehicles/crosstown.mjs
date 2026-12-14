// Reuse the same road survey and collider registry as the browser. FBX contains
// only the proving ground. No car, licensed engine content or town art is copied.
import assert from 'node:assert/strict';
import {writeFileSync,mkdirSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {readAtlas} from '../world/read-atlas.mjs';
import {avenueAt,avenuePose} from '../../src/crosstown.js';
import {crosstownStreet} from '../../src/crosstown-street.js';
import {countyCrossSectionRise,countyProfileWeight} from '../../src/county-road-profile.js';

const county=readAtlas(),spawn=avenuePose(county),start=avenueAt(county,0);
const dir=Math.atan2(start.tz,start.tx),c=Math.cos(dir),s=Math.sin(dir);
// Local X follows the starting lane, Y is left and Z is up in Blender.
const local=(x,y,z)=>[(x-spawn.x)*c+(z-spawn.z)*s,(x-spawn.x)*s-(z-spawn.z)*c,y-spawn.y];
const stations=[],probe=[];
const columns=[-12,-7.7,-7.45,-7.32,-7.084,-3.915,-3.85,-3.785,-.07,0,.07,3.785,3.85,3.915,7.084,7.32,7.45,7.7,12];
for(let t=0;t<=1000;t++){
  const p=avenueAt(county,t);
  const road=county.roads.get(p.road);
  assert.equal(road.width,15.4);
  const weight=countyProfileWeight(road,p.station);
  const worldPoint=d=>[p.x+d*p.tz,p.y+.055+countyCrossSectionRise(road.width,road.surface,d/7.7,weight),p.z-d*p.tx];
  const points=columns.map(d=>local(...worldPoint(d)));
  stations.push(points);
  if(t>0 && t<1000 && t%5===0)for(const d of [-5.775,-1.925,1.925,5.775]){
    const [x,y,z]=worldPoint(d);
    const q=county.candidates(x,z).find(v=>v.edge===p.road);
    assert(q && Math.abs(q.surfaceY-y)<.012,'lane height at '+t);
    probe.push(local(x,q.surfaceY,z));
  }
}
// Extend past both timing marks for the front/rear axle and chase lens.
for(const [i,sign] of [[0,-1],[1000,1]]){
  const row=stations.at(sign<0?0:-1),p=avenueAt(county,i);
  const pad=row.map(([x,y,z])=>[x+sign*8*(c*p.tx+s*p.tz),y+sign*8*(s*p.tx-c*p.tz),z]);
  if(sign<0)stations.unshift(pad);else stations.push(pad);
}
const objects=[];
for(const box of crosstownStreet(county).solids){
  const kind=box.id.split(':')[1];
  if(!['tree','pole','wall','blade','Basket','Shelter'].includes(kind))continue;
  const center=local(box.x,box.y,box.z);
  if(center[0]>=0&&center[0]<=1000)objects.push({center,half:box.halfExtents,angle:box.rotationY+dir,kind});
}
const crest=Math.max(...stations.map(row=>row[9][2]));
assert(crest>8.4&&crest<8.8&&objects.length>110);
const output=resolve(process.argv[2]||'artifacts/vehicles');
mkdirSync(output,{recursive:true});
const source=resolve(output,'survey.json');
writeFileSync(source,JSON.stringify({columns,stations,objects,probe},(_,v)=>typeof v==='number'?+v.toFixed(6):v));
const script=fileURLToPath(new URL('./course.py',import.meta.url));
execFileSync(process.env.BLENDER||'blender',['-b','--factory-startup','--threads','2','--python-exit-code','1','-P',script,'--',source],{stdio:'inherit',cwd:dirname(script)});
