import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {World} from '../src/world.js';
import * as THREE from 'three';
import {AUTHORED_DISCOVERIES} from '../src/authored-discovery-plans.js';
import {createAuthoredDiscoveryRenderer} from '../src/authored-discovery-renderer.js';

const details=JSON.parse(readFileSync(new URL('../docs/art-direction/site-design/measurements.json',import.meta.url)));

// Geometry/ownership audit only. Real browser captures check the printed art,
// fog, material shaders and grounded composition separately.
const context=new Proxy({}, {get:(target,key)=>key in target?target[key]:(()=>{}),set:(target,key,value)=>(target[key]=value,true)});
globalThis.document={createElement:()=>({getContext:()=>context,width:0,height:0})};
const texture=new THREE.DataTexture(new Uint8Array([128,128,128,255]),1,1);
const world=Object.assign(Object.create(World.prototype),{seed:42,size:64,stoneTexture:texture,asphaltTexture:texture,gravelTexture:texture,surfaceUniforms:{surfaceSnow:{value:0}}});
const renderer=createAuthoredDiscoveryRenderer(world);
assert.equal(new Set(AUTHORED_DISCOVERIES.map(p=>p.id)).size,12);
const results=[];
try{
 for(const spec of AUTHORED_DISCOVERIES){
  const plan={...spec,x:100,y:20,z:-1000,angle:Math.PI/2};
  const before=renderer.collidersFor(plan),group=renderer.build(plan),stats=group.userData.authoredDiscovery;
  const templateBuilds=renderer.state.builds,revisit=renderer.build(plan);
  const sources=group.userData.lightSources;assert(spec.id==='sad_hill'?sources.length===0:sources.length>=2,`${spec.id}: authored fixtures need illumination sources`);
  assert(sources.every(l=>[l.x,l.y,l.z].every(Number.isFinite)),`${spec.id}: finite fixture positions`);
  assert.equal(sources.filter(l=>l.kind==='beacon').length,spec.id==='keeper_pier'?1:0,'only the lighthouse has a rotating beacon');
  assert.deepEqual(revisit.userData.lightSources,sources,'shared template instances preserve local source plans');
  assert.equal(renderer.state.builds,templateBuilds,'revisiting must reuse template buffers');
  assert.deepEqual(group.userData.ownedGeometries,[],'chunk must not dispose shared template geometry');
  assert.equal(group.children.find(x=>x.isMesh)?.geometry,revisit.children.find(x=>x.isMesh)?.geometry,'site clones must share geometry');
  assert.deepEqual(before,group.userData.authoredColliders,`${spec.id}: physics and visual plans disagree`);
  assert.equal(group.position.x,100);assert.equal(group.rotation.y,Math.PI/2);
  assert.ok(stats.triangles+details[spec.id].triangles<=spec.budget.triangles,`${spec.id}: triangle budget`);
  assert.ok(stats.drawCalls+1<=spec.budget.drawCalls,`${spec.id}: draw budget`);
  assert.ok(before.length<=spec.budget.colliders,`${spec.id}: collision solid budget`);
  if(spec.campus?.hall){
   const h=spec.campus.hall;
   // Test the real shell collider plan: a normal car must pass both portals and
   // the whole hall without following stairs or entering any equipment bank.
   for(let z=h.front-3;z<=h.back+3;z+=1){
    for(const b of before){
     if(b.center[1]-b.halfExtents[1]>=3||b.center[1]+b.halfExtents[1]<=.4)continue;
     const c=Math.cos(b.rotationY||0),s=Math.sin(b.rotationY||0),dx=h.laneX-b.center[0],dz=z-b.center[2];
     const lx=c*dx-s*dz,lz=s*dx+c*dz;
     assert(!(Math.abs(lx)<b.halfExtents[0]+1.2&&Math.abs(lz)<b.halfExtents[2]+2.5),`${spec.id}: hall driving corridor blocked at z=${z}`);
    }
   }
  }
  group.traverse(object=>{if(object.geometry)for(const value of object.geometry.attributes.position.array)assert.ok(Number.isFinite(value),`${spec.id}: invalid vertex`);});
  for(const box of before){
   assert.ok([...box.center,...box.halfExtents].every(Number.isFinite));
   assert.ok(box.halfExtents.every(value=>value>0));
   // The entrance follows this site's actual campus route, not the obsolete
   // assumption that every destination enters down x=0 at its front boundary.
   const [entryX,entryZ]=spec.campus.through[0],c=Math.cos(box.rotationY||0),s=Math.sin(box.rotationY||0),dx=entryX-box.center[0],dz=entryZ-box.center[2];
   const atEntry=Math.abs(s*dx+c*dz)<box.halfExtents[2]+1.2;
   const acrossLane=Math.abs(c*dx-s*dz)<box.halfExtents[0]+1.2;
   const carHeight=box.center[1]-box.halfExtents[1]<2&&box.center[1]+box.halfExtents[1]>.7;
   assert.ok(!(atEntry&&acrossLane&&carHeight),`${spec.id}: blocked entrance`);
  }
  if(spec.waterLayout){
   for(const p of spec.waterLayout.piers){
    const deck=before.find(box=>box.center[0]===p.x&&box.center[2]===p.z&&box.halfExtents[0]===p.width/2&&box.halfExtents[2]===p.depth/2);
    assert.ok(deck,`${spec.id}: missing physical pier`);assert.ok(Math.abs(deck.center[1]+deck.halfExtents[1]-p.top)<1e-8,'pier top must agree with world water exemption');
   }
   assert.ok(before.some(box=>box.center[2]===spec.waterLayout.vehicleStopZ&&box.halfExtents[0]>3.6&&box.center[1]+box.halfExtents[1]>.7),`${spec.id}: vehicle stop must protect pedestrian pier`);
  }
  if(spec.id==='echo_underpass'){
   assert.ok(before.every(box=>!(Math.abs(box.center[0])<box.halfExtents[0]+3.6&&Math.abs(12-box.center[2])<box.halfExtents[2]&&box.center[1]-box.halfExtents[1]<6.8&&box.center[1]+box.halfExtents[1]>.7)),'crossing centre must stay drivable with roof clearance');
  }
  assert.equal(stats.role,'destination');
  assert.ok(!group.children.some(o=>o.userData?.authoredDiscovery?.role==='billboard'),'destination must not contain its highway advertisement');
  const clue={siteId:spec.id,id:spec.id+':billboard',kind:spec.kind,x:-200,y:3,z:-1500,angle:0,footHeights:[-.65,.75]};
  const board=renderer.buildBillboard(clue),boardBoxes=renderer.billboardCollidersFor(clue);
  assert.equal(board.userData.authoredDiscovery.role,'billboard');
  const printFaces=board.children.filter(o=>o.material?.userData.surveyPrint);assert.equal(printFaces.length,2,'both approaches need a readable print');
  const normals=printFaces.map(o=>o.geometry.attributes.normal.getZ(0));assert(normals.includes(-1)&&normals.includes(1));
  for(const mesh of board.children){if(!mesh.geometry||mesh.material?.userData.surveyPrint)continue;const v=mesh.geometry.attributes.position;
   for(let i=0;i<v.count;i++)if(v.getZ(i)>.64&&v.getY(i)>6&&v.getY(i)<6.6&&Math.abs(Math.abs(v.getX(i))-spec.billboard.width*.32)<.3)assert.fail('rear supports intrude into the printed content');
  }assert.deepEqual(boardBoxes,board.userData.authoredColliders);
  assert.ok(boardBoxes.some(b=>Math.abs(b.center[0])<.01&&Math.abs(b.center[2]-.2)<.01),'billboard local centre is independent of destination footprint');
  for(const [i,x]of [-spec.billboard.width*.32,spec.billboard.width*.32].entries()){
   const leg=boardBoxes.find(b=>Math.abs(b.center[0]-x)<1e-8&&b.halfExtents[0]<.3);
   assert.ok(leg);assert(leg.center[2]-leg.halfExtents[2]>-.23,'supports stay behind the printed face');assert.ok(Math.abs(leg.center[1]-leg.halfExtents[1]-clue.footHeights[i])<1e-8,'billboard leg must meet actual ground');
   assert.ok(Math.abs(leg.center[1]+leg.halfExtents[1]-6.6)<1e-8,'billboard header stays level on a slope');
  }
  assert.ok(group.userData.authoredPlants.length>0,'authored planting is planned');
  results.push({...stats,colliders:before.length,plants:group.userData.authoredPlants.length,billboard:board.userData.authoredDiscovery});
  board.userData.ownedGeometries.forEach(geometry=>geometry.dispose());
  group.userData.ownedGeometries.forEach(geometry=>geometry.dispose());
 }
 assert.equal(renderer.state.cachedColliderPlans,24);
 assert.equal(renderer.state.cachedTemplates,24);
 assert.ok(renderer.state.geometryBytes<32*1024*1024,'authored geometry templates must stay below32 MiB');
 assert.equal(renderer.state.sharedTextures,28,'two atlases, one tribute inscription, two directional faces per site and one shared water ripple texture, reused on revisit');
 console.log(JSON.stringify({passed:true,sites:results,shared:renderer.state},null,2));
}finally{renderer.dispose();texture.dispose();}
