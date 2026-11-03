import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {World} from '../src/world.js';
import {sitePoint,localPoint} from '../src/authored-sites.js';
import {sampleJourney,nearestJourney,JOURNEY_VERSION} from '../src/authored-journeys.js';
import {createAuthoredDiscoveryRenderer} from '../src/authored-discovery-renderer.js';
import {journeyFixtureColliders,journeyFixtures} from '../src/journey-fixtures.js';

// Inspect the actual reserved road networks against the real authored solids.
// This is a geometric acceptance test, not a substitute for a physical drive.
const ctx=new Proxy({},{get:(o,k)=>o[k]||(()=>{}),set:(o,k,v)=>(o[k]=v,true)});
globalThis.document={createElement:()=>({getContext:()=>ctx})};
const texture=new THREE.DataTexture(new Uint8Array([128,128,128,255]),1,1);
let renderer;
const failures=[],report={seeds:[],maxGrade:0,maxSurfaceError:0,samples:0,fixtureFootprintSamples:0,independentFixtureSamples:0};
const fail=(condition,message)=>{if(!condition)failures.push(message);};
const distanceToEdge=(x,z,edge)=>{
 let best=Infinity;
 for(let i=1;i<edge.points.length;i++){
  const a=edge.points[i-1],b=edge.points[i],dx=b.x-a.x,dz=b.z-a.z,den=dx*dx+dz*dz;
  const t=den?Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/den)):0;
  best=Math.min(best,Math.hypot(x-a.x-dx*t,z-a.z-dz*t));
 }
 return best;
};
function carHitsBox(point,box,baseY){
 const bottom=box.center[1]-box.halfExtents[1],top=box.center[1]+box.halfExtents[1];
 if(bottom>=baseY+1.75||top<=baseY+.40)return false;
 const angle=box.rotationY||0,c=Math.cos(angle),s=Math.sin(angle);
 const tangent=[point.tx,point.tz],normal=[point.tz,-point.tx],bx=[c,-s],bz=[s,c];
 const delta=[point.x-box.center[0],point.z-box.center[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
 return [tangent,normal,bx,bz].every(axis=>Math.abs(dot(delta,axis))<
  2.35*Math.abs(dot(tangent,axis))+1.02*Math.abs(dot(normal,axis))+
  box.halfExtents[0]*Math.abs(dot(bx,axis))+box.halfExtents[2]*Math.abs(dot(bz,axis))-.025);
}
try{
 const seeds=process.env.JOURNEY_SEEDS?process.env.JOURNEY_SEEDS.split(',').map(Number):[1,42,-379914100];assert(seeds.length&&seeds.every(Number.isFinite));
 for(const seed of seeds){
  const world=Object.assign(Object.create(World.prototype),{seed,size:64,stoneTexture:texture,asphaltTexture:texture,gravelTexture:texture}),sites=[];let plans;
  try{plans=world.authored().all();}catch(error){error.message=`Seed ${seed}: ${error.message}`;throw error;}
  renderer=createAuthoredDiscoveryRenderer(world);
  fail(plans.length===12,`${seed}: expected twelve finite sites`);
  fail(new Set(plans.map(p=>p.journey?.style)).size===12,`${seed}: every journey needs a distinct authored style`);
  const signatures=[];
  for(const p of plans){
   const j=p.journey,label=`${seed}/${p.id}`;
   assert(j,`${label}: missing journey`);assert.equal(j.version,JOURNEY_VERSION);
   assert(j.edges.length>0&&j.junctions.length>0,`${label}: inaccessible graph`);
   assert(j.edges.some(e=>e.id==='main'),`${label}: no principal journey`);
   assert(j.instructions&&j.label,`${label}: route-specific navigation missing`);
   const fixtureBuildings=journeyFixtures(p).buildings;let independentFixtureSamples=0;
   // These service buildings need footprint protection beyond the road reserve.
   // Sample their rotated interiors, including corners, so roadside grass/trees
   // cannot grow through a facade that is otherwise physically collision-safe.
   for(const [buildingIndex,b]of fixtureBuildings.entries()){
    for(const fx of [-.96,-.5,0,.5,.96])for(const fz of [-.96,-.5,0,.5,.96]){
     const lx=fx*b.w/2,lz=fz*b.d/2,x=b.x+b.c*lx+b.s*lz,z=b.z-b.s*lx+b.c*lz,q=sitePoint(p,x,z);
     report.fixtureFootprintSamples++;
     fail(world.authoredExcludes(q.x,q.z),`${label}: vegetation can enter fixture ${buildingIndex} at (${fx},${fz})`);
     fail(world.authored().treeExcludes(q.x,q.z),`${label}: tree reserve misses fixture ${buildingIndex} at (${fx},${fz})`);
     const lane=nearestJourney(p,x,z);
     if(!lane||lane.distance>=lane.width/2+3)independentFixtureSamples++;
    }
    if(p.id==='departure_court'){
     const lane=nearestJourney(p,b.x,b.z),toRoad=lane&&{x:lane.x-b.x,z:lane.z-b.z};
     fail(toRoad&&(-b.s*toRoad.x-b.c*toRoad.z)>0,`${label}: fixture ${buildingIndex} presents its service back to the street`);
    }
   }
   if(['departure_court','blue_hour_lido'].includes(p.id)){
    fail(fixtureBuildings.length>0,`${label}: missing approach service buildings`);
    fail(independentFixtureSamples>0,`${label}: footprint check never leaves the road reserve`);
   }
   report.independentFixtureSamples+=independentFixtureSamples;
   const boxes=[...renderer.collidersFor(p),...journeyFixtureColliders(world,p).map(b=>{const q=localPoint(p,b.x,b.z);return {id:b.id,center:[q.x,b.y-p.y,q.z],halfExtents:b.halfExtents,rotationY:(b.rotationY||0)-p.angle};})],conflicts=new Set(),visitedNodes=new Set([j.edges.find(e=>e.id==='main').from]);
   // Follow explicit compatible-height graph ports. An X/Z crossing alone must
   // not falsely connect a flyover to the carriageway underneath it.
   assert(j.graph?.edges.length&&j.nodes?.length,`${label}: missing road connectivity`);
   for(let pass=0;pass<j.nodes.length;pass++)for(const arc of j.graph.edges){if(visitedNodes.has(arc.from))visitedNodes.add(arc.to);if(arc.bidirectional&&visitedNodes.has(arc.to))visitedNodes.add(arc.from);}
   fail(j.edges.every(e=>visitedNodes.has(e.from)&&visitedNodes.has(e.to)),`${label}: disconnected road graph`);
   for(const edge of j.edges){
    assert(edge.points.length>=2&&edge.width>=4.2,`${label}/${edge.id}: invalid road envelope`);
    assert(edge.points.every(q=>[q.x,q.y,q.z,q.s].every(Number.isFinite)),`${label}: nonfinite route point`);
    if(edge.role==='exit')for(const end of [edge.points[0],edge.points.at(-1)]){
     const atRoad=j.junctions.some(v=>{const q=localPoint(p,v.x,v.z);return Math.hypot(q.x-end.x,q.z-end.z)<.35&&Math.abs(v.y-end.y)<.1;});
     const atOther=j.edges.some(other=>other!==edge&&distanceToEdge(end.x,end.z,other)<.35);
     fail(atRoad||atOther,`${label}/${edge.id}: exit endpoint (${end.x.toFixed(1)},${end.z.toFixed(1)}) does not join a road`);
    }
    for(let k=1;k<edge.points.length;k++){
     const a=edge.points[k-1],b=edge.points[k],run=Math.hypot(b.x-a.x,b.z-a.z),grade=run?Math.abs(b.y-a.y)/run:0;
     report.maxGrade=Math.max(report.maxGrade,grade);
     fail(grade<.085,`${label}/${edge.id}: ${(grade*100).toFixed(2)}% grade at ${b.s.toFixed(1)}m`);
     fail(b.s>=a.s,`${label}/${edge.id}: arc length reversed`);
    }
    const count=Math.ceil(edge.length/3);
    for(let i=0;i<=count;i++){
     const q=sampleJourney(p,edge.id,i/count),worldQ=sitePoint(p,q.x,q.z),nearest=nearestJourney(p,q.x,q.z,{height:q.y});
     report.samples++;
     fail(nearest&&nearest.distance<.1,`${label}/${edge.id}: spatial index misses its own centre at ${q.s.toFixed(1)}m`);
     fail(world.authored().near(worldQ.z,2).some(s=>s.id===p.id),`${label}/${edge.id}: longitudinal lookup misses corridor at ${q.s.toFixed(1)}m`);
     fail(world.authored().detailAllowed(worldQ.x,worldQ.z),`${label}/${edge.id}: detail reserve misses corridor`);
     for(const offset of [-.9,0,.9]){
      const wheel=sitePoint(p,q.x+q.tz*offset,q.z-q.tx*offset);
      fail(!world.waterAt(wheel.x,wheel.z),`${label}/${edge.id}: wet wheel track at ${q.s.toFixed(1)}m`);
      fail(world.authoredExcludes(wheel.x,wheel.z),`${label}/${edge.id}: vegetation exclusion missing at ${q.s.toFixed(1)}m`);
     }
     // The crossing may preserve a separate highway deck above the lower road.
     const belowHighway=p.id==='echo_underpass'&&Math.abs(worldQ.x-world.roadCenter(worldQ.z))<world.roadHalfWidth(worldQ.z)+5&&q.y<world.roadHeight(worldQ.z)-3;
     const surface=world.groundHeightAt(worldQ.x,worldQ.z),error=Math.abs(surface-q.y);
     if(q.structure!=='deck'&&!belowHighway){report.maxSurfaceError=Math.max(report.maxSurfaceError,error);fail(error<.32,`${label}/${edge.id}: road/ground mismatch ${error.toFixed(2)}m at ${q.s.toFixed(1)}m`);}
     const driveSurface=world.driveSurfaceAt(worldQ.x,worldQ.z,q.y+1.2);
     fail(driveSurface&&Math.abs(driveSurface.surfaceY-q.y-.055)<.15,`${label}/${edge.id}: designed driving surface missing or on wrong level at ${q.s.toFixed(1)}m`);
     boxes.forEach((b,k)=>{if(carHitsBox(q,b,q.y-p.y)&&!conflicts.has(k)){conflicts.add(k);fail(false,`${label}/${edge.id}: car meets solid ${b.id||k} at ${q.s.toFixed(1)}m (local ${q.x.toFixed(1)},${q.z.toFixed(1)}), box ${b.center}`);}});
    }
   }
   for(const junction of j.junctions){
    fail(world.buildingAccess(junction.side,junction.routeZ),`${label}: highway rail opening missing at ${junction.routeZ}`);
    for(let dz=-10;dz<=10;dz+=2){const z=junction.routeZ+dz,x=world.roadCenter(z);fail(Math.abs(world.groundHeightAt(x,z)-world.roadHeight(z))<.05,`${label}: highway deck disturbed at ${z}`);}
   }
   if(j.underpass){const u=j.underpass;
    fail(Math.abs(world.groundHeightAt(u.x,u.z)-u.floor)<.15,`${label}: tunnel ground does not meet its lower road`);
    fail(Math.abs(world.roadSurfaceAt(u.x,u.z)-u.y)<.15,`${label}: upper highway deck lost above tunnel`);
    fail(u.y-u.floor>6.8,`${label}: insufficient driving/camera clearance below highway`);
   }
   if(p.id==='echo_underpass')fail(j.junctions.length===2&&Math.abs(j.junctions[0].routeZ-j.junctions[1].routeZ)>80,`${label}: crossing needs two separate highway junctions`);
   fail(j.junctions.length===2&&Math.abs(j.junctions[0].routeZ-j.junctions[1].routeZ)>80,`${label}: campus route needs a distinct highway exit`);
   signatures.push(JSON.stringify(j.edges.map(e=>[e.role,Math.round(e.length/5),e.points.filter((_,i)=>i%5===0).map(q=>[Math.round(q.x),Math.round(q.z)])])));
   sites.push({id:p.id,style:j.style,edges:j.edges.map(e=>({id:e.id,role:e.role,length:Math.round(e.length),width:e.width,surface:e.surface})),junctions:j.junctions.length,conflictingSolids:conflicts.size});
  }
  fail(new Set(signatures).size===12,`${seed}: duplicated route geometry`);report.seeds.push({seed,sites});renderer.dispose();renderer=null;
 }
 report.passed=!failures.length;report.failures=failures;
 fs.mkdirSync('artifacts',{recursive:true});fs.writeFileSync('artifacts/discovery-journeys.json',JSON.stringify(report,null,2));
 console.log(JSON.stringify({passed:report.passed,samples:report.samples,fixtureFootprintSamples:report.fixtureFootprintSamples,independentFixtureSamples:report.independentFixtureSamples,maxGrade:report.maxGrade,maxSurfaceError:report.maxSurfaceError,failures:failures.slice(0,50),failureCount:failures.length},null,2));
 assert.equal(failures.length,0,`${failures.length} route clearance failures; see artifacts/discovery-journeys.json`);
}finally{renderer?.dispose();texture.dispose();}
