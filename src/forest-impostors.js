import {MeshBasicNodeMaterial} from 'three/webgpu';
import {configureForestCards} from './render/forest-nodes.js';
import * as THREE from 'three';
import {botanicalAppearance} from './botanical-plan.js';
import {GROVES,buildNaturalGrove} from './tree-groves.js';
import {FOREST_ATLAS,forestAtlasEntry} from './forest-atlas.js';
import {markDirtyPrefix} from './render/upload-ranges.js';

export const FOREST_LIMITS=Object.freeze({capacity:65536,radius:10,fadeStart:560,fadeEnd:650,handoffSeconds:.65});
// Emit the inner stands before the trees behind them. Opaque foliage
// writes depth, so a nearby crown can reject fragments uphill. Never
// reorder live slots or rebuild the order in response to a head turn.
const radius=FOREST_LIMITS.radius,diameter=radius*2+1;
const tileOrder=Array.from({length:diameter*diameter},(_,i)=>{
 const dx=i%diameter-radius,dz=Math.floor(i/diameter)-radius;
 return {dx,dz,range:dx*dx+dz*dz};
}).sort((a,b)=>a.range-b.range);
/** A bounded reserve of four-view EZ Tree renders, sharing real tree identities. */
export function createForestImpostors(world){
 // A retained tree keeps the same genome across successive 128 m windows.
 // Weak keys let retired tiles take their appearance records with them.
 const appearances=new WeakMap();
 const {scene,vegetation}=world,readyIds=new Map(),buffers=[],tileCache=new Map();let active=0,job=null,wanted=null,current='',rebuilds=0,maxSliceMs=0,disposed=false,retiring=null,handoffStart=0;
 const uniforms={vegRetention:{value:1},...vegetation.uniforms,atlas:{value:null},forestTraits:{value:null},forestBlend:{value:1}};
 const material=new MeshBasicNodeMaterial({fog:true,side:THREE.DoubleSide});
 material.defines={PERSISTENT_SCENERY:1,SURFACE_FOG_CARD:1};
 configureForestCards(material,uniforms);
 function buffer(){
  const g=new THREE.InstancedBufferGeometry(),plane=new THREE.PlaneGeometry();g.index=plane.index.clone();for(const key of ['position','uv'])g.setAttribute(key,plane.attributes[key].clone());plane.dispose();
  // One shared stream for immutable tree traits. WebGPU guarantees eight
  // vertex buffers; seven separate traits plus plane position/UV used nine.
  // Keep readiness/birth/transition separate for their small live updates.
  // All mutations below carry explicit versions/ranges. DynamicDrawUsage in
  // native WebGPU bypasses those versions and resends the entire 65k reserve
  // for each view, even when just the shader's wind/blend uniforms changed.
  const traits=new THREE.InstancedInterleavedBuffer(new Float32Array(FOREST_LIMITS.capacity*9),9).setUsage(THREE.StaticDrawUsage);
  for(const [name,size,offset]of [['treeRoot',3,0],['treeShape',4,3],['treeTint',1,7],['treeTier',1,8]])g.setAttribute(name,new THREE.InterleavedBufferAttribute(traits,size,offset));
  for(const [name,size]of [['treeReady',1],['treeBorn',2],['treeTransition',1]])g.setAttribute(name,new THREE.InstancedBufferAttribute(new Float32Array(FOREST_LIMITS.capacity*size),size).setUsage(THREE.StaticDrawUsage));
  g.instanceCount=0;const mesh=new THREE.Mesh(g,material);mesh.name='Instanced four-view forest';mesh.frustumCulled=false;mesh.visible=false;scene.add(mesh);return {mesh,geometry:g,ids:new Map(),count:0};
 }
 buffers.push(buffer(),buffer());
 const loader=world.textureLoader||new THREE.TextureLoader();
 const ready=Promise.all([loader.loadAsync('/assets/forest-impostors.png'),loader.loadAsync('/assets/forest-impostor-traits.png')]).then(([color,traits])=>{color.colorSpace=THREE.SRGBColorSpace;traits.colorSpace=THREE.NoColorSpace;
  // Cards face the eye. A trilinear mip footprint is sufficient here,
  // even when the camera sees the terrain at a grazing angle.
  uniforms.atlas.value=color;uniforms.forestTraits.value=traits;
 });
 function setReady(id,flags,fullBorn=-1000000,farBorn=-1000000){
  if(flags){const previous=readyIds.get(id);if(!previous||previous.flags!==flags||previous.fullBorn!==fullBorn||previous.farBorn!==farBorn)readyIds.set(id,{flags,fullBorn,farBorn});}
  else readyIds.delete(id);
  for(const b of buffers){const i=b.ids.get(id);if(i===undefined)continue;
   const a=b.geometry.attributes.treeReady,born=b.geometry.attributes.treeBorn;
   if(a.getX(i)!==flags){a.setX(i,flags);a.addUpdateRange(i,1);a.needsUpdate=true;}
   if(born.getX(i)!==Math.fround(fullBorn)||born.getY(i)!==Math.fround(farBorn)){born.setXY(i,fullBorn,farBorn);born.addUpdateRange(i*2,2);born.needsUpdate=true;}
  }
 }
 function* build(cx,cz,key){
  const b=buffers[1-active],previous=buffers[active];b.ids.clear();b.count=0;const a=b.geometry.attributes;let additions=0;
  const add=(t,tier)=>{const i=b.count;if(i>=FOREST_LIMITS.capacity)throw new Error('Forest impostor capacity exceeded');let p=appearances.get(t);
   if(!p){p=botanicalAppearance(t,world.seed);appearances.set(t,p);}
   const ready=readyIds.get(t.id),isNew=!previous.ids.has(t.id);a.treeRoot.setXYZ(i,t.wx,t.y,t.wz);a.treeShape.setXYZW(i,p.height,p.width,forestAtlasEntry(p.preset,p.seed),t.rotation);a.treeTint.setX(i,p.tint);a.treeReady.setX(i,ready?.flags||0);a.treeBorn.setXY(i,ready?.fullBorn??-1000000,ready?.farBorn??-1000000);a.treeTier.setX(i,tier+(p.sweep??0));a.treeTransition.setX(i,isNew?1:0);if(isNew)additions++;b.ids.set(t.id,i);b.count++;};
  for(const {dx,dz} of tileOrder){
   // Retain overlapping immutable tile roots independently of the smaller
   // near-geometry cache. Keep the reserve bounded on long trips and teleports.
   const tileKey=(cx+dx)+','+(cz+dz);let trees=tileCache.get(tileKey);
   if(trees){tileCache.delete(tileKey);tileCache.set(tileKey,trees);}
   else{trees=yield* world.buildTreePlacements(cx+dx,cz+dz,false);if(world.treeCache){tileCache.set(tileKey,trees);if(tileCache.size>625)tileCache.delete(tileCache.keys().next().value);}}
   for(const t of trees)add(t,0);
   yield;
  }
  // Distant stands use the same clustered layout, with coarser trees. Validate
  // complete groves before clipping the reserve, so loading cannot reseed them.
  const centerX=cx*64,centerZ=cz*64,{step,radius}=GROVES.far;
  for(let gz=Math.floor((centerZ-1850-radius)/step);gz<=Math.ceil((centerZ+1850+radius)/step);gz++)for(let gx=Math.floor((centerX-1850-radius)/step);gx<=Math.ceil((centerX+1850+radius)/step);gx++){
   yield;
   const distance=Math.hypot((gx+.5)*step-centerX,(gz+.5)*step-centerZ);
   if(distance<450-radius-step*.07||distance>1850+radius+step*.07)continue;
   const grove=yield* buildNaturalGrove(world,gx,gz,'far');
   for(const t of grove){const d=Math.hypot(t.wx-centerX,t.wz-centerZ);if(d>=450&&d<=1850)add(t,1);}
  }
  // Transition values: -1 hides an old retained card, -2 fades an old
  // departing card, 0 keeps a new retained card, and 1 reveals a new card.
  // Prepare the old mask without modifying its live GPU attribute, so a stale
  // or cancelled build cannot change the visible forest.
  const previousMask=new Float32Array(previous.count);let scanned=0,removals=0;
  for(const [id,index]of previous.ids){const retained=b.ids.has(id);previousMask[index]=retained?-1:-2;if(!retained)removals++;if(++scanned%256===0)yield;}
  return {b,key,cx,cz,previousMask,changed:!!(additions||removals)};
 }
 function update(position,immediate=false,sharedDeadline=Infinity){
  if(disposed)return;const cx=Math.round(position.x/128)*2,cz=Math.round(position.z/128)*2,key=cx+':'+cz;
  if(key!==current){current=key;wanted={cx,cz,key};}
  // Catch up inside the shared frame budget if the far reserve is behind.
  const origin=buffers[active].origin;
  const behind=!origin||Math.hypot(origin[0]-position.x,origin[1]-position.z)>170;
  const start=performance.now(),deadline=immediate?Infinity:world.cooperativePreload?sharedDeadline:Math.min(sharedDeadline,start+(behind?1.35:.75));
  if(retiring){
   const progress=(start-handoffStart)/(FOREST_LIMITS.handoffSeconds*1000);
   if(immediate||progress>=1){retiring.mesh.visible=false;retiring=null;uniforms.forestBlend.value=1;}
   else{uniforms.forestBlend.value=Math.max(0,progress);return;}
  }
  while(performance.now()<deadline){if(!job){if(!wanted)break;job=build(wanted.cx,wanted.cz,wanted.key);wanted=null;}
   const result=job.next();if(result.done){job=null;const {b,key,cx,cz,previousMask,changed}=result.value;
   // A neighbouring-cell shift must not starve publication indefinitely.
   // The 640 m reserve still surrounds the full 210 m native-tree handoff
   // within this 256 m allowance. Keep the latest request; discard teleports.
   if(key===current||Math.hypot(position.x-cx*64,position.z-cz*64)<=256){
    if(wanted?.key===key)wanted=null;
    for(const a of Object.values(b.geometry.attributes))if(a.isInstancedBufferAttribute)markDirtyPrefix(a,b.count*a.itemSize);
    const traits=b.geometry.attributes.treeRoot.data;markDirtyPrefix(traits,b.count*traits.stride);
    b.geometry.instanceCount=b.count;b.origin=[cx*64,cz*64];
    const old=buffers[active];active=1-active;b.mesh.visible=true;
    if(!immediate&&old.mesh.visible&&old.count&&changed){
     const transition=old.geometry.attributes.treeTransition;transition.array.set(previousMask);markDirtyPrefix(transition,old.count);
     retiring=old;handoffStart=performance.now();uniforms.forestBlend.value=0;
    }else{old.mesh.visible=false;uniforms.forestBlend.value=1;}
    rebuilds++;
   }}
   if(retiring)break;
  }
  if(!immediate)maxSliceMs=Math.max(maxSliceMs,performance.now()-start);
 }
 // A budget rejection may retain the existing card instead of a mesh only
 // after that exact root is in the currently visible reserve.
 const hasCoverage=id=>buffers[active].mesh.visible&&!!uniforms.atlas.value&&buffers[active].ids.has(id);
 function seedTiles(rows){
  if(job||rebuilds||tileCache.size)throw Error('Forest already active');
  for(const [key,trees] of rows)tileCache.set(key,trees);
 }
 return {ready,update,setReady,hasCoverage,seedTiles,reflectionCards:buffers.map(b=>b.mesh),placements:key=>tileCache.get(key),get state(){return {instances:buffers[active].count,capacity:FOREST_LIMITS.capacity,origin:buffers[active].origin||null,placementCacheTiles:tileCache.size,placementCacheLimit:625,drawCalls:retiring?2:1,views:FOREST_ATLAS.views,variants:24,atlasSize:[FOREST_ATLAS.columns*FOREST_ATLAS.tileSize,FOREST_ATLAS.rows*FOREST_ATLAS.tileSize],textureSamples:4,rebuilds,pending:!!job||!!wanted,handoff:!!retiring,maxSliceMs,ready3D:readyIds.size};},dispose(){disposed=true;for(const b of buffers){scene.remove(b.mesh);b.geometry.dispose();}uniforms.atlas.value?.dispose();uniforms.forestTraits.value?.dispose();material.dispose();readyIds.clear();tileCache.clear();}};
}
