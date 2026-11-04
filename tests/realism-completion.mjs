import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createRainSplashes,rainSurfaceAt,SPLASH_BUDGET} from '../src/rain-splashes.js';
import {createContactShadow} from '../src/contact-shadow.js';
import {createGpuTiming} from '../src/gpu-timing.js';

const surface={seed:17,groundHeightAt:(x,z)=>10+x*.03+z*.01};
assert.equal(rainSurfaceAt({...surface,waterAt:()=>true},0,0,11),null);
assert.equal(rainSurfaceAt({...surface,waterAt:()=>true,driveSurfaceAt:()=>({surfaceY:25})},0,0,26),25,'water under a bridge must not replace its deck');
assert.equal(rainSurfaceAt({...surface,buildingInfluence:()=>1},0,0,11),null);
assert.equal(rainSurfaceAt({...surface,authoredExcludes:()=>true,driveSurfaceAt:()=>({surfaceY:10})},0,0,11),10,'a road plant-exclusion footprint is not shelter');
assert.equal(rainSurfaceAt({...surface,driveSurfaceAt:()=>({surfaceY:10}),county:{candidates:()=>[{surfaceY:10},{surfaceY:22}]}},0,0,11),null,'upper road deck shelters the lower road');
assert.equal(rainSurfaceAt({...surface,driveSurfaceAt:()=>({surfaceY:22}),county:{candidates:()=>[{surfaceY:10},{surfaceY:22}]}},0,0,23),22,'upper road deck receives rain');
const covered={plan:{x:0,y:10,z:0,c:1,s:0},group:{children:[{userData:{authoredColliders:[{center:[0,4,0],halfExtents:[5,.2,5]}]}}]}};
assert.equal(rainSurfaceAt({...surface,authoredSiteInstances:new Map([['canopy',covered]])},0,0,11),null,'resident canopy geometry shelters campus ground');
assert.equal(rainSurfaceAt({...surface,authoredSiteInstances:new Map([['canopy',covered]])},7,0,11),10.21,'open campus pavement still receives rain');
assert.equal(rainSurfaceAt({...surface,driveSurfaceAt:()=>({id:'highway',surfaceY:10}),authored:()=>({underpassAt:()=>({})})},0,0,11),null);
const splash=createRainSplashes(surface),anchor=new THREE.Vector3(0,10.4,0);
try{
 const position=splash.geometry.attributes.position,motion=splash.geometry.attributes.splashMotion;
 for(let i=0;i<30;i++){splash.update(i/60,anchor,1);assert(splash.state.surfaceQueries<=SPLASH_BUDGET.samplesPerUpdate);}
 assert.equal(splash.state.activeCells,144);const initial=position.array.slice(),version=position.version;
 for(let i=0;i<60;i++)splash.update(i/60,anchor,1);
 assert.equal(position.version,version,'stationary rain must animate without CPU buffer updates');
 assert.equal(splash.state.surfaceQueries,0);
 for(let i=0;i<position.count;i++){assert(Math.abs(position.getY(i)-surface.groundHeightAt(position.getX(i),position.getZ(i))-.012)<.00001);assert.equal(motion.getZ(i),1);}
 splash.update(2,new THREE.Vector3(400,12,600),0);assert.equal(splash.state.drawCalls,0);assert.equal(position.version,version,'dry weather performs no height sampling');
 for(let i=0;i<30;i++)splash.update(3+i/60,new THREE.Vector3(400,12,600),1);
 for(let i=0;i<30;i++)splash.update(4+i/60,anchor,1);
 assert.deepEqual(position.array,initial,'returning to a place reproduces the same impacts');
 assert.equal(position.count,576,'long travel cannot grow the splash allocation');
}finally{splash.dispose();}

// Fitting to wheel contacts works on a tilted deck, without querying the ground
// below it, and removes the contact cue while all four tyres are airborne.
let ribbonY=null,surfaceQueries=0;
const scene=new THREE.Scene(),shadow=createContactShadow(scene,{heightAt(){throw Error('ground query under deck');},driveSurfaceAt(){surfaceQueries++;return ribbonY===null?null:{surfaceY:ribbonY};}});
const points=[[-.8,-1.5],[.8,-1.5],[-.8,1.4],[.8,1.4]].map(([x,z])=>({x,y:20+x*.05+z*.08,z}));
try{
 shadow.update(new THREE.Vector3(0,20.4,0),new THREE.Quaternion(),true,{wheelIsInContact:()=>true,wheelContactPoint:i=>points[i]});
 const p=shadow.mesh.geometry.attributes.position;
 for(let i=0;i<p.count;i++)assert(Math.abs(p.getY(i)-(20+p.getX(i)*.05+p.getZ(i)*.08+.012))<.00001);
 assert.equal(shadow.state.contactCount,4);
 ribbonY=20.06;surfaceQueries=0;shadow.update(new THREE.Vector3(0,20.4,0),new THREE.Quaternion(),true,{wheelIsInContact:()=>true,wheelContactPoint:i=>points[i]});
 assert.equal(surfaceQueries,1,'one road ribbon correction, not per-vertex terrain queries');
 for(let i=0;i<p.count;i++)assert(Math.abs(p.getY(i)-(20.06+p.getX(i)*.05+p.getZ(i)*.08+.012))<.00001,'road ribbon must not bury the shadow beneath asphalt');
 shadow.update(new THREE.Vector3(),new THREE.Quaternion(),true,{wheelIsInContact:()=>false});assert.equal(shadow.mesh.visible,false);
}finally{shadow.dispose();}
assert.equal(scene.children.length,0);
// A slow or unavailable GPU must not grow the asynchronous query queue. A
// disjoint clock invalidates measurements; disabling releases every query.
let available=false,disjoint=false,live=new Set(),open=null;
const gl={QUERY_RESULT_AVAILABLE:1,QUERY_RESULT:2,getExtension:()=>({TIME_ELAPSED_EXT:3,GPU_DISJOINT_EXT:4}),getParameter:()=>disjoint,
 createQuery:()=>{const q={};live.add(q);return q;},deleteQuery:q=>live.delete(q),beginQuery:(target,q)=>{assert.equal(open,null);open=q;},endQuery:()=>{assert(open);open=null;},getQueryParameter:(q,p)=>p===1?available:4200000};
const timer=createGpuTiming(gl,{interval:1,capacity:5,maxPending:3});
for(let i=0;i<20;i++){timer.begin();timer.end();}assert.equal(live.size,3);
available=true;for(let i=0;i<20;i++){timer.begin();timer.end();}assert.equal(timer.state.samples,5);assert.equal(timer.state.p95Ms,4.2);
disjoint=true;timer.begin();timer.end();assert.equal(timer.state.samples,0);assert.equal(live.size,0);
disjoint=false;timer.begin();timer.dispose();assert.equal(open,null);assert.equal(live.size,0);
const unsupported=createGpuTiming({getExtension:()=>null});unsupported.begin();unsupported.end();assert.equal(unsupported.state.available,false);unsupported.dispose();
console.log('Realism completion: bounded ground impacts, dry/covered/water exclusions, repeatability, stationary GPU animation, tilted bridge contact and airborne/disposal checks passed.');
