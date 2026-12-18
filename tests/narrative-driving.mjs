import assert from 'node:assert/strict';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {createCountyDriver} from '../tools/world/drive-vehicle.mjs';
import {createTurnouts,roadStation} from '../src/narrative/turnouts.js';

const county=readAtlas(),world=Object.assign(Object.create(World.prototype),{
  county,seed:county.manifest.seedNumber,route:createCountyRoute(county),size:64
});
const bays=createTurnouts(world,true),drive=createCountyDriver(world);
for(const id of bays.sites.keys()){
  const {road,index,direction}=bays.entry(id),{width,count}=county.roads.get(road);
  const path=[];
  for(let j=-8;j<=8;j++){
    const i=index+direction*j;
    if(i<1||i>=count-1)continue;
    const d=Math.abs(roadStation(county,road,i).s-roadStation(county,road,index).s);
    const t=Math.min(1,d/40);
    const offset=width*.5+.46-2.16*t*t*(3-2*t);
    path.push({...roadStation(county,road,i,direction,offset),width});
  }
  const result=await drive('Lay-by / '+id,path,5,{passengerKg:70});
  assert.equal(result.recoveries,0);
  assert.equal(result.maxFlight,0);
  assert.equal(result.finalContacts,4);
  assert.ok(result.maxError<.9,id);
}
bays.dispose();
