import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import {createAuthoredDiscoveryRenderer} from '../src/authored-discovery-renderer.js';
import {AUTHORED_DISCOVERIES} from '../src/authored-discovery-plans.js';
const ctx=new Proxy({},{get:(t,k)=>t[k]??(()=>{})});
globalThis.document={createElement:()=>({width:1024,height:1024,getContext:()=>ctx})};
const plans=AUTHORED_DISCOVERIES.map(s=>({...s,x:0,y:0,z:0,receivingRoad:{regionName:'fixture',name:'fixture'}}));
const world={authored:()=>({plan:id=>plans.find(s=>s.id===id),all:()=>plans}),seed:42};
const renderer=createAuthoredDiscoveryRenderer(world);
try{
 const root=renderer.build(plans.find(s=>s.id==='departure_court'));root.updateMatrixWorld(true);
 const ray=new THREE.Raycaster();
 for(const x of [-54,-27,0,27,54]){
  for(const [feature,dx,y,expectedZ] of [['door',0,1,43.635],['handle',.46,1.18,43.565],['glazing',0,1.82,43.620]]){
   ray.set(new THREE.Vector3(x+dx,y,41),new THREE.Vector3(0,0,1));
   const h=ray.intersectObject(root,true)[0];
   assert(h&&Math.abs(h.point.z-expectedZ)<.013,`Entry bay ${x}: ${feature} is covered by the facade`);
  }
 }
 console.log('PASS: doors, handles and glazing all visible through actual geometry at all five entry bays (15 rays).');
}finally{renderer.dispose();}
