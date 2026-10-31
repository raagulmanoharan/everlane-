import assert from 'node:assert/strict';
import * as THREE from 'three';
import {AUTHORED_DISCOVERIES} from '../src/authored-discovery-plans.js';
import {createAuthoredDiscoveryRenderer} from '../src/authored-discovery-renderer.js';

// Geometry/ownership audit only. Real browser captures check the printed art,
// fog, material shaders and grounded composition separately.
const context=new Proxy({}, {get:(target,key)=>key in target?target[key]:(()=>{}),set:(target,key,value)=>(target[key]=value,true)});
globalThis.document={createElement:()=>({getContext:()=>context,width:0,height:0})};
const texture=new THREE.DataTexture(new Uint8Array([128,128,128,255]),1,1);
const renderer=createAuthoredDiscoveryRenderer({stoneTexture:texture,asphaltTexture:texture,gravelTexture:texture,surfaceUniforms:{surfaceSnow:{value:0}}});
assert.equal(new Set(AUTHORED_DISCOVERIES.map(p=>p.id)).size,10);
const results=[];
try{
 for(const spec of AUTHORED_DISCOVERIES){
  const plan={...spec,x:100,y:20,z:-1000,angle:Math.PI/2};
  const before=renderer.collidersFor(plan),group=renderer.build(plan),stats=group.userData.authoredDiscovery;
  assert.deepEqual(before,group.userData.authoredColliders,`${spec.id}: physics and visual plans disagree`);
  assert.equal(group.position.x,100);assert.equal(group.rotation.y,Math.PI/2);
  assert.ok(stats.triangles<=45000,`${spec.id}: triangle budget`);
  assert.ok(stats.drawCalls<=25,`${spec.id}: draw budget`);
  group.traverse(object=>{if(object.geometry)for(const value of object.geometry.attributes.position.array)assert.ok(Number.isFinite(value),`${spec.id}: invalid vertex`);});
  for(const box of before){
   assert.ok([...box.center,...box.halfExtents].every(Number.isFinite));
   assert.ok(box.halfExtents.every(value=>value>0));
   const atEntry=Math.abs((-spec.depth/2+3)-box.center[2])<box.halfExtents[2];
   const acrossLane=Math.abs(box.center[0])<box.halfExtents[0]+3.6;
   const carHeight=box.center[1]-box.halfExtents[1]<2&&box.center[1]+box.halfExtents[1]>.7;
   assert.ok(!(atEntry&&acrossLane&&carHeight),`${spec.id}: blocked entrance`);
  }
  if(spec.id==='keeper_pier'){
   const deck=before.find(box=>box.center[0]===0&&box.halfExtents[0]===4.5&&box.halfExtents[2]===29);
   assert.ok(deck);assert.ok(Math.abs(deck.center[1]+deck.halfExtents[1]-.08)<1e-8,'wharf must not have an impassable entry step');
  }
  if(spec.id==='echo_underpass'){
   assert.ok(before.every(box=>!(Math.abs(box.center[0])<box.halfExtents[0]+3.6&&Math.abs(9-box.center[2])<box.halfExtents[2]&&box.center[1]-box.halfExtents[1]<6.8&&box.center[1]+box.halfExtents[1]>.7)),'crossing centre must stay drivable with roof clearance');
  }
  results.push({...stats,colliders:before.length});
  group.userData.ownedGeometries.forEach(geometry=>geometry.dispose());
 }
 assert.equal(renderer.state.cachedColliderPlans,10);
 assert.equal(renderer.state.sharedTextures,2);
 console.log(JSON.stringify({passed:true,sites:results,shared:renderer.state},null,2));
}finally{renderer.dispose();texture.dispose();}
