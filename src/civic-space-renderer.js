import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {civicWorld} from './civic-spaces.js';
import {polygonArea} from './road-paving.js';
import {registerPracticalLights} from './night-lighting.js';

// Existing kit, one deterministic chunk owner per small space; no per-frame
// geometry, no private textures, lights or unbounded caches.
export function* buildCivicSpaces(world,group,ox,oz){
 for(const p of world.county?.manifest.civicSpaces||[]){
  if(Math.floor((p.x+32)/64)!==Math.round(ox/64)||Math.floor((p.z+32)/64)!==Math.round(oz/64))continue;
  const kit=world.buildingKit,batches=new Map();
  const add=(g,m)=>{if(!m){g.dispose();return;}if(!batches.has(m))batches.set(m,[]);batches.get(m).push(g);};
  const box=(x,y,z,w,h,d,m)=>{const q=civicWorld(p,x,z),g=new THREE.BoxGeometry(w,h,d);g.rotateY(p.angle);g.translate(q.x-ox,world.groundHeightAt(q.x,q.z)+y,q.z-oz);add(g,m);};
  const pave=(poly,m)=>{
   const ordered=polygonArea(poly)>0?[...poly].reverse():poly,pos=ordered.flatMap(([x,,z])=>[x-ox,world.groundHeightAt(x,z)+.035,z-oz]),uv=ordered.flatMap(([x,,z])=>[x/3.8,z/3.8]),indices=[];
   for(let i=1;i<ordered.length-1;i++)indices.push(0,i,i+1);
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();add(g,m);
  };
  // Intersections and overlaps are partitioned offline in the candidate bake.
  for(const item of p.pavement){yield;pave(item.polygon,item.surface==='asphalt'?world.pavements.asphalt:world.pavements.concrete);}
  // A low open shelter joins public doors. Normal-size posts are outside
  // every vehicle corridor; collider dimensions come from the same data.
  for(const s of p.solids||[])box(s.x,s.y,s.z,s.w,s.h,s.d,s.role==='roof'?kit.roof:kit.metal);
  // Reuse the existing modest bench geometry language under the shelter.
  for(const x of [-14,8]){for(let i=0;i<4;i++)box(x,.45,61.8+i*.13,2.1,.08,.11,kit.wood);for(const dx of [-.8,.8])box(x+dx,.22,62,.08,.44,.55,kit.metal);}
  // Three parking bays face the court, clear of the through aisle.
  for(const x of [-12,-8.8,-5.6,-2.4])box(x,.05,32,.075,.012,5.4,kit.marking);
  // Sparse, causal details: shelter runoff, yard drain and former unloading
  // edge. No debris in the turn aisle or the pedestrian connection to the bay.
  for(const x of [-22,22])box(x,1.6,63,.08,3.2,.08,kit.metal);
  for(const [x,z,w] of [[0,64.5,38],[0,100,24]]){
   box(x,.04,z,w,.02,.22,kit.dark);
   for(let dx=-w/2;dx<w/2;dx+=.8)box(x+dx,.06,z,.045,.025,.24,kit.metal);
  }
  for(const x of [-3,9])box(x,.065,90,.09,.018,3.5,kit.marking);
  // Two shelter fixtures and the rear door draw on the existing fixed pool.
  const lights=[];
  for(const [x,z] of [[0,62],[-21,52],[3,87.5]]){
   box(x,3.16,z,.48,.09,.28,kit.metal);box(x,3.10,z,.35,.035,.20,world.roadsideLamp);
   lights.push({kind:'porch',position:[x,3.08,z],target:[x,.06,z-2],power:300,range:15,angle:1.05,color:0xffc28b});
  }
  registerPracticalLights(group,{userData:{practicalLights:lights}},{...p,id:p.id});
  // Existing volumetric plant prototypes occupy soil beyond the paving edge.
  // Fixed positions are reproducible and leave public doors and sightlines open.
  const plants=[];
  for(const [x,z] of [[26,50],[26,59],[-40,50],[-40,62]])for(let i=0;i<4;i++){
   const q=civicWorld(p,x+Math.sin(i*2.4)*.8,z+Math.cos(i*2.4)*1.1);
   plants.push({...q,kind:i===0?'shrub':'fern',size:i===0?1.05:.7});
  }
  world.undergrowth?.populateGarden(world,group,plants,ox,oz);
  for(const [m,geometries] of batches){const g=mergeGeometries(geometries,false);geometries.forEach(q=>q.dispose());g.computeBoundingSphere();const mesh=new THREE.Mesh(g,m);mesh.name=p.id;mesh.receiveShadow=true;mesh.userData.ownedGeometries=[g];group.add(mesh);}
  (group.userData.civicSpaces||=[]).push(p.id);
 }
}
