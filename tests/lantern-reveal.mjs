import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createDiscoverySilhouettes} from '../src/discovery-silhouettes.js';
import {loadCountyAtlas} from '../src/county-atlas.js';
import {sampleJourney} from '../src/authored-journeys.js';
import {sitePoint} from '../src/authored-sites.js';

async function fixture(coastalPilot){
 const world={scene:new THREE.Scene(),coastalPilot,authoredSiteInstances:new Map(),
  authored:()=>({plan:id=>({id,name:id,x:0,y:0,z:0,angle:0})})};
 const service=createDiscoverySilhouettes(world);
 await service.prepare();service.update({x:550,z:0});
 return {world,service,tower:world.scene.getObjectByName('Distant keeper_pier')};
}
const old=await fixture(false),pilot=await fixture(true);
try{
 assert.deepEqual(pilot.service.state,old.service.state,'the same shell draw and triangle budgets');
 assert.deepEqual(pilot.tower.geometry.attributes.position.array,old.tower.geometry.attributes.position.array,'same existing geometry and placement');
 assert.notEqual(pilot.tower.material,old.tower.material);
 assert(pilot.tower.material.colorNode);
 assert.equal(Boolean(old.tower.material.vertexColors),false);
 const color=pilot.tower.geometry.attributes.color;
 assert.equal(color.count,pilot.tower.geometry.attributes.position.count);
 assert(color.getX(0)>.12,'tower body has a distinct weathered tone');
 assert(Math.max(...color.array)>2,'lamp glass carries a contained HDR cue');
 assert.equal(pilot.tower.visible,true);
 pilot.world.authoredSiteInstances.set('keeper_pier',{});pilot.service.update({x:550,z:0});
 assert.equal(pilot.tower.visible,false,'near tower still takes exclusive ownership');
}finally{old.service.dispose();pilot.service.dispose();}
if(process.env.COUNTY_ORIGIN){
 const atlas=await loadCountyAtlas(path=>fetch(new URL(path,process.env.COUNTY_ORIGIN)));
 const wharf=atlas.sites.find(site=>site.id==='keeper_pier'),tower=sitePoint(wharf,14,79);
 const angle=station=>{
  const q=sampleJourney(wharf,'main',station),p=sitePoint(wharf,q.x,q.z),d=sitePoint(wharf,q.x+q.tx,q.z+q.tz),
  dx=tower.x-p.x,dz=tower.z-p.z;
  return Math.acos(Math.min(1,((d.x-p.x)*dx+(d.z-p.z)*dz)/Math.hypot(dx,dz)))*180/Math.PI;
 };
 assert(angle(.20)<6,'tower ahead naturally without changing steering or camera');
 assert(angle(.38)>55,'later causeway looks away from the tower, not a valid reveal viewpoint');
}
console.log('PASS: same landmark batches/triangles, exclusive LOD, painted distance cue, and natural road alignment.');
