import assert from 'node:assert/strict';
import fs from 'node:fs';
import {World} from '../src/world.js';
import {createPhysics} from '../src/physics.js';
import catalog from '../src/landmark-catalog.js';
import {getBarrierCells} from '../src/roadside.js';

function world(name){let seed=2166136261;for(const c of name)seed=Math.imul(seed^c.charCodeAt(0),16777619);return Object.assign(Object.create(World.prototype),{seed:seed|0});}
const w=world('evergreen'),seen=new Map(),targets={};let error=0;
for(let z=0;z>-65000;z-=350)for(const lot of w.buildingLotsNear(z,180))if(lot.landmark&&!seen.has(lot.id)){
 seen.set(lot.id,lot);const l=lot.landmark;
 targets[l.layout]??=lot;
 if(l.campus)targets[l.kind]??=lot;
 assert(l.plantings.some(p=>p.zone==='foundation'),'all landmarks soften exposed foundations');
 assert(l.plantings.filter(p=>p.zone==='foundation').every(p=>Math.abs(p.x)>5.2||p.z>lot.depth/2+2),'doors stay clear');
 if(!l.campus)continue;
 assert(lot.offset>=108&&l.trees.length>=10&&l.trees.length<=24);
 assert(l.grounds.surfaces.some(s=>s.role==='parking')&&l.grounds.surfaces.some(s=>s.role==='drive'));
 assert(l.grounds.debris.every(p=>Math.abs(p.x)>10),'wreckage stays in service corners');
 assert(l.campus.archClearance>5&&l.campus.driveWidth>=7);
 assert(l.plantings.length<400&&l.grounds.patches.length<160,'bounded per-site detail');
 const c=Math.cos(lot.angle),s=Math.sin(lot.angle),point=(u,v)=>({x:lot.x+c*u+s*v,z:lot.z-s*u+c*v});
 for(let v=lot.near-lot.offset;v<-lot.depth/2-5;v+=3){
  const p=point(0,v);error=Math.max(error,Math.abs(w.groundHeightAt(p.x,p.z)-(lot.y-.12)));
  assert(lot.colliders.every(b=>!(Math.abs(b.center[0])<b.halfExtents[0]+1.2&&Math.abs(v-b.center[2])<b.halfExtents[2]+2&&b.center[1]-b.halfExtents[1]<2.5)),'drive corridor clear of physical gate/fixtures');
  assert(l.plantings.every(p=>Math.abs(p.x)>5.2||Math.abs(p.z-v)>4),'vegetation leaves drive clear');
 }
 assert(!getBarrierCells(w,lot.routeZ-2,lot.routeZ+2).some(b=>b.side===lot.side),'highway opens at entrance');
 assert(w.buildingLotsNear(lot.z,1).some(l=>l.id===lot.id),'building remains discoverable off road');
}
assert(targets.campus&&targets.frontage&&targets.records,'both frontage and campus layouts exist');
assert(error<.08,'avenue stays grounded on the rendered terrain grid');
// Drive from the approach, through the arch and down the avenue using actual Rapier physics.
const lot=targets.records,c=Math.cos(lot.angle),s=Math.sin(lot.angle),v=lot.landmark.campus.gateZ-5,start={x:lot.x+s*v,z:lot.z+c*v};
const physics=await createPhysics(w,start.x,start.z),yaw=lot.angle+Math.PI;
physics.body.setRotation({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)},true);
for(let i=0;i<120;i++)physics.step(1/60,new Set());
const local=p=>(p.x-lot.x)*s+(p.z-lot.z)*c,from=local(physics.body.translation());let travel=0,max=-Infinity;
for(let i=0;i<900;i++){physics.step(1/60,new Set(['gas']));const p=physics.body.translation();max=Math.max(max,local(p));travel=Math.max(travel,local(p)-from);assert(p.y>w.heightAt(p.x,p.z)-.5,'car cannot fall through campus');}
const end=physics.body.translation();physics.dispose();
assert(travel>60&&max>-lot.depth/2-12,'vehicle reaches the building court');
const facade=Math.min(...catalog.models[lot.landmark.kind].solids.filter(b=>Math.abs(b.center[0])<b.halfExtents[0]+1).map(b=>b.center[2]-b.halfExtents[2]));
assert(max<facade-.7,`building collision still stops the vehicle: ${max} vs ${facade}`);
// Revisit after planner cache eviction, preserving every tree and fixture placement.
assert.deepEqual(w.buildingLotsNear(lot.routeZ,1).find(l=>l.id===lot.id),lot);
fs.writeFileSync('artifacts/campus-targets.json',JSON.stringify(targets,null,2));
const result={passed:true,sites:seen.size,campuses:[...seen.values()].filter(l=>l.landmark.campus).length,foundationGridError:error,driveTravel:travel,finalPosition:end,plantCount:lot.landmark.plantings.length,trees:lot.landmark.trees.length};
fs.writeFileSync('artifacts/campus-tests.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
