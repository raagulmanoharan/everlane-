import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import * as THREE from 'three';
import {World} from '../src/world.js';
import {createAuthoredDiscoveryRenderer} from '../src/authored-discovery-renderer.js';
import {roadCells,roadSurfaceCandidates,localRoadPoint} from '../src/destination-road-network.js';
import {roadIntersection,roadPolygon,polygonArea} from '../src/road-paving.js';
import {journeyFixtures} from '../src/journey-fixtures.js';
import {journeyWayfinding} from '../src/journey-wayfinding.js';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {createCountyRoute} from '../src/county-route.js';

const context=new Proxy({}, {get:(o,k)=>o[k]||(()=>{}),set:(o,k,v)=>(o[k]=v,true)});
globalThis.document={createElement:()=>({getContext:()=>context})};
const texture=new THREE.DataTexture(new Uint8Array([128,128,128,255]),1,1),results=[];
const county=process.argv.includes('--atlas')?readAtlas():null;
for(const seed of county?[county.manifest.seedNumber]:[42,1,-379914100]){
 const world=Object.assign(Object.create(World.prototype),{seed,size:64,stoneTexture:texture,asphaltTexture:texture,gravelTexture:texture,surfaceUniforms:{surfaceSnow:{value:0}}});
 if(county)Object.assign(world,{county,route:createCountyRoute(county)});
 const renderer=createAuthoredDiscoveryRenderer(world);
 try{for(const plan of world.authored().all()){
  const scene=renderer.build(plan),cells=roadCells(plan),pads=scene.userData.pavedAreas||[],signs=journeyWayfinding(world,plan),label=`${seed}/${plan.id}`;
  const gate=scene.userData.campusAccess?.entry;
  const open=['old_growth','cemetery'].includes(plan.placement.context);
  assert.equal(!!gate,!open,`${label}: only built precincts have inspection canopies`);
  if(gate)for(const cell of cells){
   const q=localRoadPoint(plan,cell.center.x,cell.center.z),dx=q.x-gate.x,dz=q.z-gate.z;
   if(Math.abs(dx*gate.tx+dz*gate.tz)<gate.length/2&&Math.abs(dx*gate.tz-dz*gate.tx)<1)
    assert(!cell.rails.some(Boolean),`${label}: gate rails duplicate the roadside barrier`);
  }
  for(const pad of pads)for(const face of pad.faces)for(const cell of cells){
   if(Math.abs(cell.center.y-face[0][1])>.25)continue;
   const hit=roadIntersection(face,roadPolygon(cell));assert(!hit.length||Math.abs(polygonArea(hit))<.002,`${label}: parking/hall asphalt overlaps the road`);
  }
  for(let i=0;i<pads.length;i++)for(let j=0;j<i;j++)for(const a of pads[i].faces)for(const b of pads[j].faces){
   const hit=roadIntersection(a,b);assert(!hit.length||Math.abs(polygonArea(hit))<.002,`${label}: overlapping apron tops`);
  }
  // Actual older fixture beams would sit behind the shared road-edge railing.
  for(const box of journeyFixtures(plan).boxes)if(box.material==='metal'&&box.w<.3&&box.d>3&&box.h<.4&&box.y>.6&&box.y<1.2){
   const q=roadSurfaceCandidates(plan,box.x,box.z)[0];assert(!q||q.distance>q.width/2+3,`${label}: duplicate legacy roadside rail`);
  }
  assert.equal(new Set(signs.map(s=>s.id)).size,signs.length,`${label}: duplicate signs`);
  assert(signs.length<=24,`${label}: sign budget`);
  assert.equal(signs.filter(s=>s.role==='entrance').length,3);
  assert.equal(signs.filter(s=>s.role==='return-mouth').length,1);
  assert.equal(signs.filter(s=>s.role==='way-out').length,2);
  for(const sign of signs){
   assert(sign.faces.length===2&&sign.faces.every(f=>f.title&&f.subtitle&&f.arrow));
   if(sign.role==='return-mouth')assert(sign.faces.every(f=>f.title==='RETURN ACCESS'&&f.subtitle.startsWith('MAIN ENTRANCE ')),`${label}: exit advertised as entrance`);
   if(sign.role==='optional')assert(sign.faces[0].subtitle.includes('DEAD END'));
   if(Number.isFinite(sign.s)){
    const q=localRoadPoint(plan,sign.x,sign.z);assert(!roadSurfaceCandidates(plan,q.x,q.z).some(r=>r.distance<r.width/2+.95),`${label}/${sign.id}: sign post occupies a road`);
   }
  }
  if(plan.id==='keeper_pier'){
   const campus=plan.journey.edges.find(e=>e.id==='campus'),main=plan.journey.edges.find(e=>e.id==='main');
   const shared=main.connections.filter(a=>campus.connections.some(b=>b.node===a.node));assert.equal(shared.length,1,'harbour approach must meet the quay exactly once');
  }
  scene.traverse(o=>{if(o.isMesh)assert(o.geometry.attributes.position.array.every(Number.isFinite),`${label}: invalid final mesh`);});
  results.push({seed,id:plan.id,pavedAreas:pads.length,signs:signs.length,passed:true});
 }}finally{renderer.dispose();}
}
texture.dispose();mkdirSync('artifacts',{recursive:true});writeFileSync(`artifacts/destination-scene-roads${county?'-atlas':''}.json`,JSON.stringify({passed:true,results},null,2));
console.log(JSON.stringify({passed:true,sites:results.length,apronAndRoadOverlaps:0,duplicateLegacyRails:0,entranceAndExitSigns:true}));
