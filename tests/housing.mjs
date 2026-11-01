import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createSettlementLots} from '../src/settlements.js';
import {planHousing,housingColliders,HOUSING_KINDS} from '../src/housing-plan.js';
import {BuildingKit} from '../src/buildings.js';
const noop=()=>{},context=new Proxy({createRadialGradient:()=>({addColorStop:noop})},{get:(o,k)=>k in o?o[k]:noop,set:(o,k,v)=>(o[k]=v,true)});
globalThis.document={createElement:()=>({getContext:()=>context})};
const kit=new BuildingKit({stoneTexture:new THREE.Texture(),asphaltTexture:new THREE.Texture()});
const kinds=new Set(),roofs=new Set(),amenities=new Set();let properties=0,draws=0,parts=0,triangles=0;
for(let seed=0;seed<30;seed++){
 const village={id:'village:test',z:0,radius:180};
 for(const lot of createSettlementLots(village,seed,()=>0,()=>10)){
  const p=lot.housing;if(!p)continue;properties++;kinds.add(p.kind);roofs.add(p.roof);amenities.add(p.amenity);
  assert.deepEqual(planHousing(lot,seed),p);assert.deepEqual(lot.colliders,housingColliders(p));
  assert(lot.far>=lot.offset+p.back);assert(p.parts.length<85);parts=Math.max(parts,p.parts.length);
  for(const q of p.parts){assert([q.x,q.y,q.z,q.w,q.h,q.d].every(Number.isFinite));assert(q.w>0&&q.h>0&&q.d>0);assert(Math.abs(q.x)+q.w/2<=lot.lotHalfWidth+.1,'components fit parcel width');assert(q.z+q.d/2<=p.back+.2);}
  for(let i=0;i<p.bodies.length;i++)for(let j=i+1;j<p.bodies.length;j++){
   const a=p.bodies[i],b=p.bodies[j];assert(Math.abs(a.x-b.x)>=(a.w+b.w)/2-.001||Math.abs(a.z-b.z)>=(a.d+b.d)/2-.001||a.base+a.h<=b.base+.001||b.base+b.h<=a.base+.001,'building wings and stacked storeys must not overlap in 3D');
  }
  if(p.amenity==='pool')assert.equal(p.kind,'detached');
  if(p.kind==='row_houses')assert.equal(p.entrances.length,p.units);
  if(p.kind==='apartments')assert.equal(p.entrances.length,1,'apartments share a lobby');
  for(const plant of p.plantings)assert(!p.bodies.some(b=>Math.abs(b.x-plant.x)<b.w/2+.4&&Math.abs(b.z-plant.z)<b.d/2+.4),'planting cannot grow through buildings');
  const group=kit.create(lot);assert.equal(group.userData.colliderBoxes,lot.colliders);draws=Math.max(draws,group.children.length);assert(group.children.length<=13);
  let count=0;for(const g of group.userData.ownedGeometries){assert([...g.attributes.position.array].every(Number.isFinite));count+=g.index.count/3;g.dispose();}triangles=Math.max(triangles,count);assert(count<=12000,'tall housing must stay within its static geometry budget');
 }
}
assert.deepEqual([...kinds].sort(),[...HOUSING_KINDS].sort());assert.equal(roofs.size,4);assert(amenities.has('pool')&&amenities.has('play_area')&&amenities.has('private_gardens'));
kit.dispose();console.log(JSON.stringify({passed:true,properties,kinds:[...kinds],roofs:[...roofs],amenities:[...amenities],maxStructuralParts:parts,maxMaterialBatches:draws,maxTriangles:triangles}));
