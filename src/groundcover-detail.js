import {installPlantVisibility} from './render/plant-visibility.js';
import {NATIVE_TREE_LAYER} from './render/foliage-views.js';
import {BotanicalMaterial} from './render/vegetation-nodes.js';
import * as THREE from 'three';
import {configureGrassCover} from './grass-cover.js';
import {GROUND_DETAIL,groundDetailVariant} from './groundcover-profile.js';
import {sampleGrassArc} from './grass-blade-profile.js';
export {GROUND_DETAIL} from './groundcover-profile.js';

// ~265k triangles maximum, three materials/draws, shared across every tile.
// No per-frame terrain query and no full-detail grass beyond driving distance.
const random=(seed,i)=>{const x=Math.sin(seed*91.7+i*127.1)*43758.5453;return x-Math.floor(x);};

/** Resting circular arcs, tapered tips and matching surface normals. Adapt the
 * useful blade model from GrassSystemThreeJS without its WebGL injection,
 * unseeded placement, emissive backlight or uncullable whole-field draw. */
export function createGroundcoverBlades(variant=0){
 const positions=[],normals=[],uv=[],colors=[],indices=[],count=variant===1?6:variant===2?9:10;
 for(let blade=0;blade<count;blade++){
  const seed=variant*37+blade*19,angle=random(seed,1)*Math.PI*2,rootAngle=random(seed,2)*Math.PI*2;
  const r=Math.sqrt(random(seed,3))*.35,rx=Math.cos(rootAngle)*r,rz=Math.sin(rootAngle)*r;
  const basal=variant===0&&blade>=8;
  const length=variant===1?1.12+random(seed,4)*.22:variant===2?.58+random(seed,4)*.21:basal?.30+random(seed,4)*.12:.70+random(seed,4)*.22;
  const curl=variant===1?1.80+random(seed,5)*.25:variant===2?1.10+random(seed,5)*.50:basal?1.20+random(seed,5)*.40:.45+random(seed,5)*.50;
  const width=variant===1?.024+random(seed,6)*.017:variant===2?.070+random(seed,6)*.040:basal?.055+random(seed,6)*.030:.033+random(seed,6)*.022;
  const base=positions.length/3;
  // Wider basal/broadleaf forms supply actual leaf area without new
  // instances or triangles. Eight curved meadow blades plus two low basal leaves keep the original
  // 42 + 42 + 45 triangle budget (264,192 maximum), with no extra pool/draw.
  const segments=variant===1?4:basal?1:3,stations=[];
  for(let station=0;station<segments;station++)stations.push([station/segments,-1],[station/segments,1]);
  stations.push([1,0]);
  const cy=Math.cos(angle),sy=Math.sin(angle);
  for(const [t,side]of stations){
   const arc=sampleGrassArc(length,curl,t),half=width*.29*(1-t*.80);
   positions.push(rx+side*half*cy+arc.z*sy,arc.y,rz-side*half*sy+arc.z*cy);
   // A single basal triangle is the arc's chord; use that plane's normal.
   const surface=basal?sampleGrassArc(length,curl,.5):arc;
   normals.push(surface.nz*sy,surface.ny,surface.nz*cy);
   uv.push((side+1)/2,t);colors.push(1,1,1);
  }
  for(let station=0;station<segments-1;station++){
   const a=base+station*2;indices.push(a,a+1,a+3,a,a+3,a+2);
  }
  indices.push(base+(segments-1)*2,base+(segments-1)*2+1,base+segments*2);
 }
 const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geometry.setIndex(indices);
 // Preserve the existing thin-leaf lighting approximation while the physical
 // arc normals control snowfall. No emissive fake sunlight is introduced.
 geometry.setAttribute('grassSnowNormal',geometry.attributes.normal.clone());
 const lighting=geometry.attributes.normal,n=new THREE.Vector3();for(let i=0;i<lighting.count;i++){n.set(lighting.getX(i)*.55,Math.abs(lighting.getY(i))*.45+.62,lighting.getZ(i)*.55).normalize();lighting.setXYZ(i,n.x,n.y,n.z);}
 geometry.computeBoundingSphere();geometry.boundingSphere.radius+=.5;return geometry;
}

export function createGroundcoverDetail(scene){
 const records=new Set(),pools=[],last=new THREE.Vector3(Infinity,0,Infinity),color=new THREE.Color();
 let dirty=true,dropped=0,scanned=0,maximumUpdateMs=0,job=null,worldRef=null,revision=0,published=0;
 function prepare(world){
  if(pools.length)return;
  for(let variant=0;variant<GROUND_DETAIL.forms;variant++){
   const material=new BotanicalMaterial({color:0xffffff,vertexColors:true,side:THREE.DoubleSide,roughness:.84,envMapIntensity:.12});
   material.userData.grassUniforms=world.grass.material.userData.grassUniforms;
   configureGrassCover(world,{material,detail:true,detailVariant:variant});
   const geometry=createGroundcoverBlades(variant),mesh=new THREE.InstancedMesh(geometry,material,GROUND_DETAIL.capacity);
   // publish() swaps the staging arrays and marks their dirty ranges. Static
   // usage keeps WebGPU uploads versioned instead of repeating whole buffers
   // on every view/pass while the wind animates entirely in the shader.
   // Mirrors keep the matching, persistent base grass at the same roots.
   mesh.layers.set(NATIVE_TREE_LAYER);
   mesh.name='Ground cover individual blades '+variant;mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);mesh.count=0;mesh.visible=false;mesh.receiveShadow=true;
   mesh.setColorAt(0,color);mesh.instanceColor.setUsage(THREE.StaticDrawUsage);
   installPlantVisibility(mesh,{viewer:world.grassViewer,range:GROUND_DETAIL.end,guard:GROUND_DETAIL.updateDistance+1.25});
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
   // Each CPU scan uses the same conservative bounds as the rendered patch.
   const bounds=grass.boundingSphere;
   if(bounds&&(bounds.center.x+ox-position.x)**2+(bounds.center.z+oz-position.z)**2>(GROUND_DETAIL.reserve+bounds.radius)**2)continue;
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
    const widthScale=variant===1?.5:variant===2?.6:.55;
    // Keep the broad root fan, but return ordinary meadow tips to roughly
    // 30–50cm. A deterministic 1/64 accent provides occasional taller grass;
    // the old 1.55x sedge stretch made whole colonies resemble fence stakes.
    const seed=(Math.imul(Math.floor(x*8),374761393)^Math.imul(Math.floor(z*8),668265263))>>>0;
    const heightVariation=(.71+((seed>>>4)&255)/255*.47)*((seed&63)===0?1.45:1);
    const heightScale=(variant===1?.55:variant===2?.43:.50)*heightVariation*1.8;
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
 function update(position,sharedDeadline=Infinity){
  for(const record of records){const attached=!!record.group.parent&&record.group.visible;if(record.attached!==attached){record.attached=attached;dirty=true;revision++;}}
  if(!pools.length)return;
  if(job&&job.position.distanceToSquared(position)>64){job.task.return();job=null;dirty=true;}
  if(!job&&(dirty||last.distanceToSquared(position)>=GROUND_DETAIL.updateDistance**2)){
   const anchor=position.clone();job={task:build(anchor),position:anchor,revision};dirty=false;
  }
  const start=performance.now(),force=!!worldRef?.preloading,deadline=force?Infinity:Math.min(sharedDeadline,start+1);
  let slices=0;
  while(job&&performance.now()<deadline&&(force||slices++<64)){
   const next=job.task.next();if(!next.done)continue;
   publish(next.value);dirty=dirty||job.revision!==revision;job=null;
  }
  if(!force)maximumUpdateMs=Math.max(maximumUpdateMs,performance.now()-start);
 }
 return{
  add(world,group){if(!group.userData.grass)return;prepare(world);const batch=group.userData.grass;for(const grass of batch.isGroup?batch.children:[batch])records.add({group,grass,attached:false});dirty=true;revision++;},
  update,release(group){for(const r of records)if(r.group===group)records.delete(r);job?.task.return();job=null;dirty=true;revision++;},
  get state(){return{forms:pools.length,capacityPerForm:GROUND_DETAIL.capacity,detailRange:[GROUND_DETAIL.full,GROUND_DETAIL.end],instances:pools.reduce((n,p)=>n+p.count,0),triangles:pools.reduce((n,p)=>n+p.count*p.triangles,0),maximumTriangles:pools.reduce((n,p)=>n+p.triangles*GROUND_DETAIL.capacity,0),scannedRoots:scanned,dropped,maximumUpdateMs,cooperativeBudgetMs:1,pending:!!job,published,anchor:published?last.toArray():null};},
  dispose(){job?.task.return();job=null;for(const {mesh}of pools){mesh.removeFromParent();mesh.geometry.dispose();mesh.material.dispose();mesh.dispose();}pools.length=0;records.clear();}
 };
}
