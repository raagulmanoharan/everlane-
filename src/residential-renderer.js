import * as THREE from 'three';
import {finishBuild} from './cooperative.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

/** Bake static houses into chunk/material batches, retaining shared materials. */
export function batchBuildings(buildings,group){return finishBuild(buildBuildingBatches(buildings,group));}

export function* buildBuildingBatches(buildings,group){
 const batches=new Map();let sourceMeshes=0;
 for(const building of buildings){building.updateMatrixWorld(true);const objects=[];building.traverse(o=>objects.push(o));for(const o of objects){
  yield;
  if(o.isSprite){const sprite=new THREE.Sprite(o.material);o.matrixWorld.decompose(sprite.position,sprite.quaternion,sprite.scale);group.add(sprite);continue;}
  if(!o.isMesh)continue;sourceMeshes++;
  const key=o.material.uuid+':'+Object.keys(o.geometry.attributes).sort().join(','),g=o.geometry.clone().applyMatrix4(o.matrixWorld);
  if(!batches.has(key))batches.set(key,{material:o.material,geometries:[],reclaimedRoots:[]});
  const batch=batches.get(key);batch.geometries.push(g);
  // Retain a small audit record of the actual geometry's roots after baking.
  // Coordinates use the same transform as vertices; no extra render objects.
  for(const root of o.geometry.userData.reclaimedRoots||[]){
   if(!Array.isArray(root.position))continue;
   batch.reclaimedRoots.push({...root,position:new THREE.Vector3().fromArray(root.position).applyMatrix4(o.matrixWorld).toArray(),
    normal:root.normal?new THREE.Vector3().fromArray(root.normal).transformDirection(o.matrixWorld).toArray():undefined});
  }
 }for(const g of building.userData.ownedGeometries||[])g.dispose();}
 for(const {material,geometries,reclaimedRoots} of batches.values()){
  yield;
  const g=mergeGeometries(geometries,false);geometries.forEach(v=>v.dispose());if(!g)throw new Error('Incompatible building batch');
  if(reclaimedRoots.length)g.userData.reclaimedRoots=reclaimedRoots;
  const mesh=new THREE.Mesh(g,material);mesh.castShadow=!material.transparent;mesh.receiveShadow=true;group.add(mesh);group.userData.ownedGeometries.push(g);
 }
 group.userData.buildingBatches={sourceMeshes,batches:batches.size};
}

/** Clip lane strips to the exact terrain triangles, preventing grass poking through. */
export function laneSurfaceTriangles(world,ox,oz,lanes){
 const road=[],walk=[];
 const clip=(poly,distance)=>{const out=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],da=distance(a),db=distance(b);if(da>=0)out.push(a);if((da>=0)!==(db>=0)){const t=da/(da-db);out.push(a.map((v,j)=>v+(b[j]-v)*t));}}return out;};
 for(let z=oz-32;z<oz+32;z+=4)for(let x=ox-32;x<ox+32;x+=4){
  const vertices=[[x,z],[x+4,z],[x,z+4],[x+4,z+4]].map(([x,z])=>[x,world.groundHeightAt(x,z),z,x-world.roadCenter(z)]);
  for(const l of lanes){if(z+4<l.z0||z>l.z1)continue;
   for(const [min,max,isWalk]of [[l.min,l.min+1,true],[l.min+1,l.max-1,false],[l.max-1,l.max,true]]){
    for(const indices of [[0,2,1],[1,2,3]]){
     let poly=indices.map(i=>vertices[i]);for(const plane of [p=>p[3]*l.side-min,p=>max-p[3]*l.side,p=>p[2]-l.z0,p=>l.z1-p[2]]){poly=clip(poly,plane);if(poly.length<3)break;}
     for(let i=1;i<poly.length-1;i++)(isWalk?walk:road).push(...[poly[0],poly[i],poly[i+1]].map(p=>[...p,p[3]*l.side-min,max-min]));
    }
   }
  }
 }
 return {road,walk};
}
export function addResidentialLanes(world,ox,oz,group){
 const lanes=world.neighborhoodLanesNear(oz,40);if(!lanes.length)return;
 const {road,walk}=laneSurfaceTriangles(world,ox,oz,lanes);
 for(const [points,material,raise]of [[road,world.residentialLaneMaterial,.035],[walk,world.concreteMaterial,.025]])if(points.length){
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(points.flatMap(p=>[p[0]-ox,p[1]+raise,p[2]-oz]),3));g.setAttribute('uv',new THREE.Float32BufferAttribute(points.flatMap(p=>[p[0]/3,p[2]/3]),2));g.setAttribute('pavingSpan',new THREE.Float32BufferAttribute(points.flatMap(p=>[p[4],p[5]]),2));g.setIndex(points.map((_,i)=>i));g.computeVertexNormals();const mesh=new THREE.Mesh(g,material);mesh.receiveShadow=true;group.add(mesh);group.userData.ownedGeometries.push(g);
 }
}
