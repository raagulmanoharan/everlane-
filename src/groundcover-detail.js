import * as THREE from 'three';
import {configureGrassCover} from './grass-cover.js';
import {GROUND_DETAIL,groundDetailVariant} from './groundcover-profile.js';
export {GROUND_DETAIL} from './groundcover-profile.js';

// ~280k triangles maximum, three materials/draws, shared across every tile.
// No per-frame terrain query and no full-detail grass beyond driving distance.
const random=(seed,i)=>{const x=Math.sin(seed*91.7+i*127.1)*43758.5453;return x-Math.floor(x);};

/** Curved individual blades: three paired stations and a pointed tip.
 * The broad sedge and narrow grass use the same low triangle budget. */
export function createGroundcoverBlades(variant=0){
 const positions=[],uv=[],colors=[],indices=[],count=variant===1?8:10;
 for(let blade=0;blade<count;blade++){
  const seed=variant*37+blade*19,angle=random(seed,1)*Math.PI*2,rootAngle=random(seed,2)*Math.PI*2;
  const r=Math.sqrt(random(seed,3))*.35,rx=Math.cos(rootAngle)*r,rz=Math.sin(rootAngle)*r;
  const height=variant===1?.72+random(seed,4)*.27:variant===2?.42+random(seed,4)*.30:.62+random(seed,4)*.35;
  const lean=variant===1?.035+random(seed,5)*.075:variant===2?.20+random(seed,5)*.20:.08+random(seed,5)*.16;
  // Centimetre-wide meadow blades, broader sedges, and folded low leaves must
  // retain a silhouette at the normal 3m-high driving camera, including snow.
  const width=variant===1?.045+random(seed,6)*.030:variant===2?.080+random(seed,6)*.050:.022+random(seed,6)*.016;
  const base=positions.length/3;
  for(const [t,side]of [[0,-1],[0,1],[.32,-1],[.32,1],[.72,-1],[.72,1],[1,0]]){
   const bend=lean*t*t,twist=angle+(random(seed,7)-.5)*t*.9,half=width*.5*(1-t*.78);
   positions.push(rx+Math.cos(angle)*bend-Math.sin(twist)*half*side,height*(t-(variant===2?.16:.07)*t*t*t)+half*side*.12,rz+Math.sin(angle)*bend+Math.cos(twist)*half*side);
   uv.push((side+1)/2,t);colors.push(1,1,1);
  }
  for(const tri of [[0,1,3],[0,3,2],[2,3,5],[2,5,4],[4,5,6]])indices.push(...tri.map(i=>base+i));
 }
 const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geometry.setIndex(indices);geometry.computeVertexNormals();
 // Thin blades transmit the overcast sky. Rounded sky-facing normals preserve
 // their folded form without alternating nearly black front/back paper faces.
 const normals=geometry.attributes.normal,n=new THREE.Vector3();for(let i=0;i<normals.count;i++){n.set(normals.getX(i)*.55,Math.abs(normals.getY(i))*.45+.62,normals.getZ(i)*.55).normalize();normals.setXYZ(i,n.x,n.y,n.z);}
 geometry.computeBoundingSphere();geometry.boundingSphere.radius+=.5;return geometry;
}

export function createGroundcoverDetail(scene){
 const records=new Set(),pools=[],last=new THREE.Vector3(Infinity,0,Infinity),color=new THREE.Color();
 let dirty=true,dropped=0,scanned=0,maximumUpdateMs=0,job=null,worldRef=null,revision=0,published=0;
 function prepare(world){
  if(pools.length)return;
  for(let variant=0;variant<GROUND_DETAIL.forms;variant++){
   const material=new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,side:THREE.DoubleSide,roughness:.84,envMapIntensity:.12});
   material.userData.grassUniforms=world.grass.material.userData.grassUniforms;
   configureGrassCover(world,{material,detail:true,detailVariant:variant});
   const geometry=createGroundcoverBlades(variant),mesh=new THREE.InstancedMesh(geometry,material,GROUND_DETAIL.capacity);
   mesh.name='Ground cover individual blades '+variant;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);mesh.count=0;mesh.visible=false;mesh.receiveShadow=true;
   mesh.setColorAt(0,color);mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
   mesh.boundingSphere=new THREE.Sphere();scene.add(mesh);pools.push({mesh,count:0,triangles:geometry.index.count/3,stageMatrices:new Float32Array(GROUND_DETAIL.capacity*16),stageColors:new Float32Array(GROUND_DETAIL.capacity*3)});
  }
  worldRef=world;
 }
 function* build(position){
  const state=pools.map(()=>({count:0,minY:Infinity,maxY:-Infinity}));let missed=0,scans=0;
  for(const record of records){
   if(!record.attached)continue;
   const {group,grass}=record,ox=group.position.x,oz=group.position.z;
   if(Math.hypot(Math.max(0,Math.abs(ox-position.x)-32),Math.max(0,Math.abs(oz-position.z)-32))>GROUND_DETAIL.reserve)continue;
   const data=grass.instanceMatrix.array,colors=grass.instanceColor?.array;
   for(let i=0;i<grass.count;i++){
    if(scans++%128===0)yield;
    const at=i*16,x=data[at+12]+ox,z=data[at+14]+oz;
    if((x-position.x)**2+(z-position.z)**2>GROUND_DETAIL.reserve**2)continue;
    // Five-metre colonies blend with scattered companions. The rotating local
    // balance avoids one species exhausting its pool across a whole meadow.
    const variant=grass.userData.detailVariants?.[i]??groundDetailVariant(x,z),pool=pools[variant],s=state[variant];
    if(s.count>=GROUND_DETAIL.capacity){missed++;continue;}
    const target=pool.stageMatrices,targetAt=s.count*16;
    for(let k=0;k<16;k++)target[targetAt+k]=data[at+k];target[targetAt+12]=x;target[targetAt+14]=z;
    // Atlas clumps are wide relative to their height. Reusing that anisotropy
    // for individual blades turned them into a horizontal wire mat. Keep the
    // same roots, with compact upright mesh clumps and a distinct sedge tier.
    const widthScale=variant===1?.5:variant===2?.6:.55,heightScale=variant===1?1.55:variant===2?.9:1.08;
    for(let k=0;k<3;k++){target[targetAt+k]*=widthScale;target[targetAt+8+k]*=widthScale;target[targetAt+4+k]*=heightScale;}
    const targetColor=pool.stageColors,ci=s.count*3;
    for(let k=0;k<3;k++)targetColor[ci+k]=colors?colors[i*3+k]:0;
    s.minY=Math.min(s.minY,data[at+13]);s.maxY=Math.max(s.maxY,data[at+13]+Math.hypot(data[at+4],data[at+5],data[at+6])*1.6);s.count++;
   }
  }
  return {state,missed,scans,position};
 }
 function publish(result){
  for(let i=0;i<pools.length;i++){
   const pool=pools[i],s=result.state[i],mesh=pool.mesh;pool.count=s.count;mesh.count=s.count;mesh.visible=s.count>0;if(s.count){
   // Reuse two CPU buffers. No partially written near field is shown.
   [pool.stageMatrices,mesh.instanceMatrix.array]=[mesh.instanceMatrix.array,pool.stageMatrices];
   [pool.stageColors,mesh.instanceColor.array]=[mesh.instanceColor.array,pool.stageColors];
   mesh.instanceMatrix.clearUpdateRanges();mesh.instanceMatrix.addUpdateRange(0,pool.count*16);mesh.instanceMatrix.needsUpdate=true;
   mesh.instanceColor.clearUpdateRanges();mesh.instanceColor.addUpdateRange(0,pool.count*3);mesh.instanceColor.needsUpdate=true;
   // Selected root radius already bounds X/Z. Avoid a second complete matrix
   // traversal for Three's generic instanced-mesh bounding-box calculation.
   mesh.boundingSphere.center.set(result.position.x,(s.minY+s.maxY)/2,result.position.z);
   mesh.boundingSphere.radius=Math.hypot(GROUND_DETAIL.reserve+3,(s.maxY-s.minY)/2+1);
  }}
  scanned=result.scans;dropped=result.missed;last.copy(result.position);published++;
 }
 function update(position){
  for(const record of records){const attached=!!record.group.parent&&record.group.visible;if(record.attached!==attached){record.attached=attached;dirty=true;revision++;}}
  if(!pools.length)return;
  if(job&&job.position.distanceToSquared(position)>64){job.task.return();job=null;dirty=true;}
  if(!job&&(dirty||last.distanceToSquared(position)>=GROUND_DETAIL.updateDistance**2)){
   const anchor=position.clone();job={task:build(anchor),position:anchor,revision};dirty=false;
  }
  const start=performance.now(),force=!!worldRef?.preloading,deadline=force?Infinity:start+1;
  let slices=0;
  while(job&&performance.now()<deadline&&(force||slices++<64)){
   const next=job.task.next();if(!next.done)continue;
   publish(next.value);dirty=dirty||job.revision!==revision;job=null;
  }
  if(!force)maximumUpdateMs=Math.max(maximumUpdateMs,performance.now()-start);
 }
 return{
  add(world,group){if(!group.userData.grass)return;prepare(world);records.add({group,grass:group.userData.grass,attached:false});dirty=true;revision++;},
  update,release(group){for(const r of records)if(r.group===group)records.delete(r);job?.task.return();job=null;dirty=true;revision++;},
  get state(){return{forms:pools.length,capacityPerForm:GROUND_DETAIL.capacity,detailRange:[GROUND_DETAIL.full,GROUND_DETAIL.end],instances:pools.reduce((n,p)=>n+p.count,0),triangles:pools.reduce((n,p)=>n+p.count*p.triangles,0),maximumTriangles:GROUND_DETAIL.capacity*140,scannedRoots:scanned,dropped,maximumUpdateMs,cooperativeBudgetMs:1,pending:!!job,published,anchor:published?last.toArray():null};},
  dispose(){job?.task.return();job=null;for(const {mesh}of pools){mesh.removeFromParent();mesh.geometry.dispose();mesh.material.dispose();mesh.dispose();}pools.length=0;records.clear();}
 };
}
