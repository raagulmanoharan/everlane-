import {greywaterBed,greywaterFerns,shadeGreywaterSoil} from './greywater.js';
import {shoreApproaches} from './shore-approaches.js';
import {coastalVerge} from './coastal-verge.js';
import {createBankDetails,buildBankDetails} from './bank-details.js';
import {smallStone,puddleEdge} from './render/detail-nodes.js';
import {MeshStandardNodeMaterial,MeshPhysicalNodeMaterial} from './render/materials.js';

import {createRockShape} from './rock-shapes.js';
import {finishBuild} from './cooperative.js';
import * as THREE from 'three';
const random=(n,s)=>{let h=Math.imul(n|0,374761393)^Math.imul(s|0,668265263);h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967295;};
export function surfaceDetailsAt(world,cx,cz){return finishBuild(buildSurfaceDetails(world,cx,cz));}
/** Publish only a complete tile. Cancelling a collision or render request may
 * retain completed immutable grove caches, never a partial rock/puddle list. */
export function* buildSurfaceDetails(world,cx,cz,rocksOnly=false){
 const key=`${cx},${cz}`;world.detailCache||=new Map();
 const cached=world.detailCache.get(key);
 if(cached){
  // A physics-first tile already has all its collision geometry. Publish
  // the optional visual list atomically, even if the first build is cancelled.
  if(!rocksOnly&&cached.ferns===null)cached.ferns=yield* greywaterFerns(world,cached.rocks);
  return cached;
 }
 const rocks=[],puddles=[],field=world.ruralFieldAt?.(cz*64),campus=world.authored?.().near(cz*64,32).some(p=>Math.abs(p.x-cx*64)<p.width/2+160),rockCount=world.regionAt?.(cz*64)?.grassland>.5&&!campus?0:field?.type==='barren'?13:7;for(let i=0;i<rockCount;i++){yield;const cluster=Math.floor(i/3),x=cx*64+(random(cluster+cx*97,world.seed+41)-.5)*50+(random(i+73,world.seed+cx)-.5)*10,z=cz*64+(random(cluster+cz*101,world.seed+43)-.5)*50+(random(i+91,world.seed+cz)-.5)*10,d=Math.abs(x-world.roadCenter(z));if(d<(world.roadHalfWidth?.(z)??8.1)+2.55||(d>80&&!world.authored?.().detailAllowed(x,z,-30))||world.waterAt?.(x,z)||(world.groundcoverExcludes?.(x,z,3)??world.authoredExcludes?.(x,z))||world.buildingInfluence(x,z)||world.liminalExcludes?.(x,z)||world.branchExcludes?.(x,z,2)||random(i+cz,world.seed)<.37)continue;const r=campus ? .18+random(i+cx,cz+9)*.50 : .40+random(i+cx,cz+9)*1.35;rocks.push({x,z,y:world.groundHeightAt(x,z),radius:r,rotation:random(i,cz+11)*Math.PI*2});}
 // Sparse centimetre-scale aggregate breaks the engineered edge silhouette.
 const arid=world.county?.districts.at(cx*64,cz*64);
 if(arid?.kind==='desert')for(let i=0;i<10;i++){
  yield;
  if(random(i+cx*107,cz+world.seed) > arid.weight*.75)continue;
  const x=cx*64+(random(i+cx*41,cz+world.seed+907)-.5)*60,z=cz*64+(random(i+cz*47,cx+world.seed+911)-.5)*60,
   radius=.45+random(i+cx*37,cz+world.seed+919)**2*2.5;
  if(world.roadClearance(x,z)<radius+4||world.waterAt(x,z)||world.buildingInfluence(x,z)||world.authoredExcludes(x,z,radius+2))continue;
  rocks.push({x,z,y:world.groundHeightAt(x,z)-radius*.08,radius,rotation:random(i+cx,cz+931)*Math.PI*2});
 }
 // Fit within the existing ordinary-rock count; reuse its mesh/material. These
 // stones are decorative so small pebbles do not cause chassis impacts.
 for(let i=0;i<4&&rocks.length<rockCount;i++){
  yield;
  const z=cz*64+(random(i+cz*71,world.seed+613)-.5)*64,side=i%2?1:-1;
  const x=world.roadCenter(z)+side*((world.roadHalfWidth?.(z)??8.1)+.48+random(i+cz,world.seed+617)*.65);
  if(Math.floor((x+32)/64)!==cx||world.bridgeAt?.(z)||world.waterAt?.(x,z)||(world.groundcoverExcludes?.(x,z,3)??world.authoredExcludes?.(x,z))||world.buildingInfluence(x,z)||world.buildingAccess?.(side,z)||world.liminalExcludes?.(x,z)||world.branchExcludes?.(x,z,2))continue;
  rocks.push({x,z,y:world.groundHeightAt(x,z),radius:.035+random(i+cx,world.seed+619)*.055,rotation:random(i+cz,world.seed+623)*Math.PI*2,decorative:true});
 }
 // A few small stones at established roots make trees feel embedded in the
 // soil; reuse the existing rock instance mesh and collision descriptors.
 // Root stones must not synchronously drain an entire forest placement task.
 // Delegate its existing candidate/grove yields to the collision scheduler.
 const trees=world.buildTreePlacements?yield* world.buildTreePlacements(cx,cz):world.treesAt?.(cx,cz)||[];
 for(const tree of trees){
  yield;
  const chance=random(Math.floor(tree.wx*17),Math.floor(tree.wz*19)+world.seed);if(chance>.24)continue;
  const angle=chance*31.4,radius=.8+chance*3,x=tree.wx+Math.cos(angle)*radius,z=tree.wz+Math.sin(angle)*radius;
  if(Math.abs(x-world.roadCenter(z))<(world.roadHalfWidth?.(z)??8.1)+2.55||world.waterAt?.(x,z)||(world.groundcoverExcludes?.(x,z,3)??world.authoredExcludes?.(x,z))||world.buildingInfluence(x,z)||world.liminalExcludes?.(x,z)||world.branchExcludes?.(x,z,2))continue;
  rocks.push({x,z,y:world.groundHeightAt(x,z),radius:.22+chance*.9,rotation:angle});
 }
 for(let i=0;i<3;i++){yield;const z=cz*64+(random(i+cz*31,world.seed+281)-.5)*64,side=random(i+cz,world.seed+283)<.5?-1:1,x=world.roadCenter(z)+side*((world.roadHalfWidth?.(z)??8.1)+.75+random(i,cz+23)*.8);if(Math.floor((x+32)/64)!==cx||world.waterAt?.(x,z)||(world.groundcoverExcludes?.(x,z,3)??world.authoredExcludes?.(x,z))||world.buildingInfluence(x,z)||world.liminalExcludes?.(x,z)||world.branchExcludes?.(x,z,2))continue;const normal=world.groundNormalAt(x,z);if(normal.y<.9997)continue;puddles.push({x,z,y:world.groundHeightAt(x,z),radius:.45+random(i,cz+13)*1.1,rotation:random(i,cz)*Math.PI*2});}
 // Loose stones belong on stable ground; a horizontal rock on a cliff hangs
 // over its downhill edge even when its centre touches the terrain.
 const groundedRocks=[];for(const r of rocks){yield;if(world.groundNormalAt(r.x,r.z).y>.96)groundedRocks.push(r);}
 const ferns=yield* buildBankDetails(world,cx,cz,groundedRocks,rocksOnly);
 const result={rocks:groundedRocks,puddles,ferns};if(world.detailCache.size>160)world.detailCache.delete(world.detailCache.keys().next().value);world.detailCache.set(key,result);return result;
}
export function* buildRocksNear(world,z,radius=96,x=world.roadCenter(z),footprint=null){
 const rocks=[],center=Math.round(x/64),reach=Math.ceil(radius/64);
 for(let cx=center-reach;cx<=center+reach;cx++)for(let cz=Math.floor((z-radius)/64);cz<=Math.ceil((z+radius)/64);cz++){
  if(footprint&&!footprint.touches(cx*64,cz*64,40))continue;
  rocks.push(...(yield* buildSurfaceDetails(world,cx,cz,true)).rocks);yield;
 }
 return rocks;
}
export function createSurfaceDetails(world){
 const geometries=Array.from({length:4},(_,i)=>createRockShape(i));
 const gravel=Array.from({length:4},(_,i)=>createRockShape(i,0));
 const banks=createBankDetails(world);
 const rock=new MeshStandardNodeMaterial({map:world.rockTexture,bumpMap:world.rockTexture,bumpScale:.025,color:0x8b9083,roughness:.94});
 smallStone(rock,world.surfaceUniforms);
 const water=new MeshPhysicalNodeMaterial({color:0x343e3a,metalness:.35,roughness:.09,clearcoat:1,clearcoatRoughness:.08,transparent:true,opacity:.85,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
 puddleEdge(water,world.surfaceUniforms);
 const matrix=new THREE.Matrix4(),q=new THREE.Quaternion(),up=new THREE.Vector3(0,1,0);
 return{populate(group,cx,cz){return finishBuild(this.build(group,cx,cz));},*build(group,cx,cz,terrain){const {rocks:all,puddles,ferns}=yield* buildSurfaceDetails(world,cx,cz),ox=cx*64,oz=cz*64;
 const outcrops=all.filter(r=>r.outcrop),rocks=outcrops.length?all.filter(r=>!r.outcrop):all;
 const bank=terrain&&outcrops.length&&greywaterBed(world.county,cx,cz);
 if(bank){
   const shade=outcrops.slice();
   for(const tree of group.userData.trees||[])shade.push({x:tree.wx,z:tree.wz,y:tree.y,rotation:tree.rotation||0,radius:1.8+Math.min(1.6,tree.scale||1)});
   shadeGreywaterSoil(terrain,shade,ox,oz);
 }
 const crowns=bank?yield* coastalVerge(terrain,ox,oz,ferns,rocks):ferns;
 const shore=yield* shoreApproaches(world,group,terrain,cx,cz,outcrops,crowns);
 banks.populate(group,outcrops,shore||crowns,cx,cz,!!bank||!!shore);
 if(bank&&ferns.length&&world.undergrowth?.buildHeath)yield* world.undergrowth.buildHeath(group,ferns);
 if(rocks.length){
   // A tile containing only loose shale can use the base icosahedron.
   // Keep the original shape when the tile also has large physical stones.
   const shapes=bank&&rocks.every(r=>r.radius<=.40)?gravel:geometries;
   const mesh=new THREE.InstancedMesh(shapes[Math.floor(random(cx*197+cz,world.seed+503)*4)],rock,rocks.length);
   rocks.forEach((r,i)=>{q.setFromAxisAngle(up,r.rotation);matrix.compose(new THREE.Vector3(r.x-ox,r.y+r.radius*.14,r.z-oz),q,new THREE.Vector3(r.radius,r.radius,r.radius*.85));mesh.setMatrixAt(i,matrix);const tone=.78+random(Math.floor(r.x*7),Math.floor(r.z*11)+world.seed)*.28;mesh.setColorAt(i,new THREE.Color().setRGB(tone,tone*(.94+.06*random(i,cx)),tone*.91));});mesh.computeBoundingSphere();mesh.receiveShadow=true;group.add(mesh);}
 for(const r of puddles){const pos=[r.x-ox,r.y+.008,r.z-oz],uv=[.5,.5],idx=[],N=20;for(let i=0;i<=N;i++){const a=i/N*Math.PI*2,rad=r.radius*(.90+.10*Math.sin(a*3.+r.rotation));const x=r.x+Math.cos(a)*rad,z=r.z+Math.sin(a)*rad*.6;pos.push(x-ox,world.groundHeightAt(x,z)+.008,z-oz);uv.push(.5+Math.cos(a)*.5,.5+Math.sin(a)*.5);if(i<N)idx.push(0,i+2,i+1);}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();const mesh=new THREE.Mesh(g,water);group.add(mesh);group.userData.ownedGeometries.push(g);}
 group.userData.surfaceDetails={rocks:all.length,ferns:ferns.length,puddles:puddles.length};},dispose(){banks.dispose();geometries.forEach(g=>g.dispose());gravel.forEach(g=>g.dispose());rock.dispose();water.dispose();}};
}
