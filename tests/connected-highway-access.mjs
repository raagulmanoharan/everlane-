import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import * as THREE from 'three';
import {World} from '../src/world.js';
import {journeyRoadCells,sampleJourney,journeySurfaceCandidates} from '../src/authored-journeys.js';
import {sitePoint} from '../src/authored-sites.js';
import {getBarrierCells,createRoadsidePlanner} from '../src/roadside.js';

// Regression for a real stone wall/parking meter across a tangent exit. A small
// opening at the junction point is insufficient: the whole paved taper must be
// open, while a bridge above the highway must not remove the lower road's rail.
const seed=-379914100,world=Object.assign(Object.create(World.prototype),{seed,size:64}),plans=world.authored().all();
const report={passed:false,seed,sites:[],accessCells:0,openBeyondJunction:0,worldFixtureSamples:0,retainedLowerRails:0},failures=[];
const check=(ok,message)=>{if(!ok)failures.push(message);};
const barrierX=(side,z)=>world.roadCenter(z)+side*(world.roadHalfWidth(z)+1.05);

function quadHeight(cell,x,z){
  for(const ids of [[0,1,2],[1,3,2]]){
    const [a,b,c]=ids.map(i=>cell.points[i]),den=(b[2]-c[2])*(a[0]-c[0])+(c[0]-b[0])*(a[2]-c[2]);if(Math.abs(den)<1e-10)continue;
    const u=((b[2]-c[2])*(x-c[0])+(c[0]-b[0])*(z-c[2]))/den,v=((c[2]-a[2])*(x-c[0])+(a[0]-c[0])*(z-c[2]))/den,w=1-u-v;
    if(Math.min(u,v,w)>-1e-6)return u*a[1]+v*b[1]+w*c[1];
  }
  return null;
}

const paintMasks=new Map();
function edgePaintMask(side,z){
  const oz=Math.floor((z+32)/64)*64;
  if(!paintMasks.has(oz)){
    const calls=[],probe=Object.create(world),paint={name:'paint'};
    Object.assign(probe,{paintMaterial:paint,centerPaintMaterial:{},roadMaterial:{},vergeMaterial:{},
      *buildHighwayProfile(){},
      *buildRibbon(z,x,inner,outer,material,group,raise,skip){if(material===paint&&raise===.075)calls.push({side:Math.sign(inner(oz)),skip});},
    });
    // Consume the actual buildRoad generator only through its road/paint stage.
    // The recorder avoids unrelated buildings, textures or browser rendering.
    const task=World.prototype.buildRoad.call(probe,0,oz,new THREE.Group());task.next();task.return();
    assert.equal(calls.length,2,'both highway edge-paint masks must be produced');paintMasks.set(oz,calls);
  }
  return paintMasks.get(oz).find(c=>c.side===side).skip;
}

function carHits(q,box){
  const bottom=box.y-box.halfExtents[1],top=box.y+box.halfExtents[1];if(bottom>=q.y+1.95||top<=q.y+.4)return false;
  const a=box.rotationY||0,c=Math.cos(a),s=Math.sin(a),forward=[q.tx,q.tz],right=[q.tz,-q.tx],bx=[c,-s],bz=[s,c],delta=[q.x-box.x,q.z-box.z],dot=(u,v)=>u[0]*v[0]+u[1]*v[1];
  return[forward,right,bx,bz].every(axis=>Math.abs(dot(delta,axis))<2.35*Math.abs(dot(forward,axis))+1.02*Math.abs(dot(right,axis))+box.halfExtents[0]*Math.abs(dot(bx,axis))+box.halfExtents[2]*Math.abs(dot(bz,axis))-.025);
}
const fixtureCache=new Map();
function fixturesAt(z){
  const key=Math.floor(z/32);if(fixtureCache.has(key))return fixtureCache.get(key);
  const center=(key+.5)*32,items=[...world.placeCollidersNear(center,40)];
  for(const lot of world.buildingLotsNear(center,96)){
    const c=Math.cos(lot.angle),s=Math.sin(lot.angle);
    for(const box of lot.colliders){const [x,y,z]=box.center;items.push({id:`building:${lot.id||lot.index}`,x:lot.x+x*c+z*s,y:lot.y+y,z:lot.z-x*s+z*c,halfExtents:box.halfExtents,rotationY:lot.angle});}
  }
  fixtureCache.set(key,items);return items;
}

try{
  for(const plan of plans){
    const roads=[];
    for(const edge of plan.journey.edges.filter(e=>e.id==='main'||e.id==='exit')){
      const rows=new Map();
      for(const cell of journeyRoadCells(plan).filter(c=>c.edge===edge.id&&c.structure==='ground'))for(const side of [-1,1]){
        const offsets=cell.points.map(([x,,z])=>side*(x-world.roadCenter(z))-(world.roadHalfWidth(z)+1.05));
        if(Math.min(...offsets)>.1||Math.max(...offsets)<-.1)continue;
        const min=Math.min(...cell.points.map(p=>p[2])),max=Math.max(...cell.points.map(p=>p[2]));
        for(let z0=Math.floor(min/2)*2;z0<max;z0+=2)for(const t of [.01,.5,1,1.5,1.99]){
          const z=z0+t,x=barrierX(side,z),y=quadHeight(cell,x,z);
          if(y===null||Math.abs(y-(world.roadHeight(z)+.055))>.35)continue;
          const key=side+':'+z0;if(!rows.has(key))rows.set(key,{side,z0,z,x});
        }
      }
      check(rows.size>0,`${plan.id}/${edge.id}: no paved highway connection was actually sampled`);
      for(const row of rows.values()){
        const label=`${plan.id}/${edge.id}/${row.side}@${row.z0}`;report.accessCells++;
        check(world.branchAccess(row.side,row.z),`${label}: full paved taper is missing from highway access`);
        check(world.barrierAt(row.side,row.z).kind==='none',`${label}: a road-side wall/rail blocks the taper`);
        check(!getBarrierCells(world,row.z0,row.z0+2).some(c=>!c.branch&&c.side===row.side),`${label}: the rendered/physical barrier cell survives the opening`);
        check(edgePaintMask(row.side,row.z0)(row.z0),`${label}: solid highway edge paint crosses the turn`);
        if(plan.journey.junctions.every(j=>Math.abs(j.z-row.z)>13))report.openBeyondJunction++;
      }
      // The same physical broadphase used by the car includes ordinary town
      // furniture and buildings, beyond the authored site's own collider plan.
      const conflicts=new Set(),stations=new Set();
      for(let s=0;s<=Math.min(160,edge.length);s+=4){stations.add(s);stations.add(edge.length-s);}
      for(const s of stations){
        const q=sampleJourney(plan,edge.id,s/edge.length),v=sitePoint(plan,q.x,q.z);
        if(Math.abs(v.x-world.roadCenter(v.z))>world.roadHalfWidth(v.z)+20)continue;
        const tx=q.tx*plan.c+q.tz*plan.s,tz=-q.tx*plan.s+q.tz*plan.c,items=fixturesAt(v.z);
        for(const lateral of [-2.1,0,2.1]){
          const car={x:v.x+tz*lateral,z:v.z-tx*lateral,y:q.y,tx,tz};report.worldFixtureSamples++;
          for(const box of items)if(carHits(car,box)&&!conflicts.has(box.id)){
            conflicts.add(box.id);check(false,`${plan.id}/${edge.id}: world collider ${box.id} obstructs a traffic lane at ${s.toFixed(1)}m, lateral ${lateral}`);
          }
        }
      }
      roads.push({id:edge.id,accessCells:rows.size,worldColliderConflicts:conflicts.size});
    }
    report.sites.push({id:plan.id,roads});
  }
  check(report.openBeyondJunction>=20,'the regression must exercise full taper lengths beyond the old ±12 m gate');

  // Force ordinary lower guardrails to exist so a missing rail cannot be hidden
  // by a seed that happened to choose open verges. Only the planner's background
  // barrier choice is controlled; the real access predicate and sampled upper
  // bridge geometry are unchanged.
  const saved=world.roadside;
  world.roadside=createRoadsidePlanner(seed,{regionAt:()=>({weights:{countryside:1}}),heightAt:()=>-1000,roadCenter:z=>world.roadCenter(z),roadHeight:z=>world.roadHeight(z),roadHalfWidth:z=>world.roadHalfWidth(z),bridgeAt:()=>null,accessAt:(side,z)=>world.branchAccess(side,z)});
  try{
    const north=plans.find(p=>p.id==='north_observatory'),seen=new Set();
    for(const cell of journeyRoadCells(north,{deckOnly:true}))for(const side of [-1,1]){
      const z=cell.center.z,x=barrierX(side,z),y=quadHeight(cell,x,z);if(y===null||y-world.roadHeight(z)<7)continue;
      const nearGround=plans.some(p=>journeySurfaceCandidates(p,x,z,{worldSpace:true}).some(q=>q.structure==='ground'&&q.distance<q.width/2+2&&Math.abs(q.y-world.roadHeight(z))<.7));
      if(nearGround)continue;
      const z0=Math.floor(z/2)*2,key=side+':'+z0;if(seen.has(key))continue;seen.add(key);
      check(!world.branchAccess(side,z),`deck/${side}@${z}: overhead bridge must not open a lower highway access`);
      check(world.barrierAt(side,z).kind==='guardrail',`deck/${side}@${z}: lower guardrail disappeared under the bridge`);
      check(getBarrierCells(world,z0,z0+2).some(c=>!c.branch&&c.side===side),`deck/${side}@${z}: lower physical/visible rail was removed`);
      check(!edgePaintMask(side,z)(z0),`deck/${side}@${z}: overhead bridge must not cut the lower road's edge paint`);
      report.retainedLowerRails++;
    }
  }finally{world.roadside=saved;}
  check(report.retainedLowerRails>=2,'the regression must prove retained lower rails at the actual elevated crossing');
  report.passed=!failures.length;report.failures=failures;
  console.log(JSON.stringify({...report,sites:report.sites.map(s=>({id:s.id,roads:s.roads.length})),failures:failures.slice(0,30)},null,2));
  assert.equal(failures.length,0,`${failures.length} highway-access failures; see artifacts/connected-highway-access.json`);
}finally{
  mkdirSync('artifacts',{recursive:true});writeFileSync('artifacts/connected-highway-access.json',JSON.stringify(report,null,2));
}
