import * as THREE from 'three';
import {loadEZGrass} from './ez-grass.js';
import {variation,BUSH_PRESETS} from './botanical-plan.js';
import {botanicalGeometry} from './botanical-runtime.js';
import {finishBuild} from './cooperative.js';
import {createMeadowGrassGeometry} from './meadow-grass.js';
import {createFernGeometry,createFernAtlas} from './fern-geometry.js';
const random=(n,s)=>{const v=Math.sin(n*127.1+s*311.7)*43758.5453;return v-Math.floor(v);};

export function createUndergrowth(vegetation){
 const prototypes=[],records=new Set(),ownedGeometries=[],ownedMaterials=[],ownedTextures=[],viewer=new THREE.Vector3();let planted=0;
 const ready=vegetation.ready.then(async()=>{
  for(let variant=0;variant<6;variant++){
   const options=variation(BUSH_PRESETS[Math.floor(variant/2)],5713+variant*137),stages=[];
   for(const high of [true,false]){const data=await vegetation.generator.generate(options,high?'full':'far',-20),parts=[];for(const [key,leaves]of [['bark',false],['foliage',true]]){if(!high&&!leaves)continue;const geometry=botanicalGeometry(data[key]);ownedGeometries.push(geometry);parts.push({geometry,material:vegetation.material(data,leaves,high,true)});}stages.push({high,parts});}
   prototypes.push({kind:'shrub',variant,stages});
  }
  function plantMaterial({high,fern=false,map=null,variant=0}){
   const m=new THREE.MeshStandardMaterial({map,alphaTest:map?.35:0,forceSinglePass:true,color:fern?0xffffff:[0x647d39,0x82904a,0x5b7436][variant],vertexColors:fern,roughness:fern?.81:.88,envMapIntensity:.12,side:THREE.DoubleSide});
   vegetation.shader(m,{leaves:false,high,plant:true});const prior=m.onBeforeCompile;
   m.onBeforeCompile=s=>{prior(s);s.vertexShader=s.vertexShader.replace('position.y/10.','position.y/1.0');
    s.fragmentShader=s.fragmentShader.replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
      reflectedLight.indirectDiffuse*=mix(.48,1.,smoothstep(.03,.65,vVegLocal.y));`);
   };m.customProgramCacheKey=()=>`forest-floor-v5:${fern}:${!!map}:${high}`;
   const depth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map,alphaTest:map?.35:0,side:THREE.DoubleSide});vegetation.shader(depth,{leaves:false,high,plant:true});const d=depth.onBeforeCompile;depth.onBeforeCompile=s=>{d(s);s.vertexShader=s.vertexShader.replace('position.y/10.','position.y/1.0');};m.userData.windDepth=depth;ownedMaterials.push(m,depth);return m;
  }
  const fernMap=createFernAtlas();ownedTextures.push(fernMap);
  for(let variant=0;variant<3;variant++){
   const stages=[true,false].map(high=>{const geometry=createFernGeometry(73+variant*19,high);ownedGeometries.push(geometry);return {high,parts:[{geometry,material:plantMaterial({high,fern:true,map:fernMap})}]};});
   prototypes.push({kind:'fern',variant,stages});
  }
  const nativeGrass=await loadEZGrass();
  for(let variant=0;variant<3;variant++){const kind='grass';
   const stages=[];for(const high of [true,false]){
    const geometry=high?createMeadowGrassGeometry({seed:variant*71,bladeCount:24,rootSpread:.42}):nativeGrass.geometry.clone();ownedGeometries.push(geometry);
    if(!high){const uv=geometry.attributes.uv;for(let i=0;i<uv.count;i++)uv.setX(i,(uv.getX(i)+variant)*.25);}
    const m=plantMaterial({high,map:high?null:nativeGrass.map,variant});stages.push({high,parts:[{geometry,material:m}]});
   }prototypes.push({kind,variant,stages});
  }
 });
 function* buildPlants(world,group,points,ox,oz){
  if(!points.length)return;const buckets=new Map();
  let processed=0;
  for(const p of points){if(processed++%16===0)yield;const kind=p.kind||'shrub',count=kind==='shrub'?6:3,variant=Math.floor(random(p.x*11+p.z*7,world.seed)*count),key=kind+':'+variant;if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(p);}
  for(const [key,points]of buckets){const [kind,variant]=key.split(':'),prototype=prototypes.find(p=>p.kind===kind&&p.variant===+variant);if(!prototype)throw new Error('Understory not prepared');
   const matrices=[],up=new THREE.Vector3(0,1,0),q=new THREE.Quaternion(),rotation=new THREE.Quaternion(),m=new THREE.Matrix4(),position=new THREE.Vector3(),scaling=new THREE.Vector3();
   for(const p of points){if(processed++%8===0)yield;q.setFromUnitVectors(up,world.groundNormalAt(p.x,p.z));q.multiply(rotation.setFromAxisAngle(up,random(p.x,p.z)*Math.PI*2));const scale=kind==='shrub'?p.size*.075:kind==='fern'?THREE.MathUtils.clamp(p.size*.68,.36,1.25):THREE.MathUtils.clamp(p.size*.75,.55,1.5),width=.80+random(p.z,p.x+19)*.45;m.compose(position.set(p.x-ox,world.groundHeightAt(p.x,p.z)-.035,p.z-oz),q,scaling.set(scale*width,scale*(.88+random(p.x+17,p.z)*.24),scale/width));matrices.push(m.clone());}
   for(const stage of prototype.stages)for(const part of stage.parts){yield;const mesh=new THREE.InstancedMesh(part.geometry,part.material,points.length);mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);mesh.receiveShadow=true;mesh.customDepthMaterial=part.material.userData.windDepth;mesh.name=`EZ understory ${key} ${stage.high?'full':'far'}`;mesh.userData.botanicalPlant=true;group.add(mesh);const record={group,mesh,points,matrices,high:stage.high,lastX:Infinity,lastZ:Infinity};records.add(record);refresh(record);}
  }planted+=points.length;group.userData.botanicalPlants=(group.userData.botanicalPlants||0)+points.length;
 }
 function refresh(r){let count=0;for(let i=0;i<r.points.length;i++){const p=r.points[i],d=Math.hypot(p.x-viewer.x,p.z-viewer.z);if(r.high?d>39:d<21||d>141)continue;r.mesh.setMatrixAt(count++,r.matrices[i]);}r.mesh.count=count;r.mesh.instanceMatrix.needsUpdate=true;r.mesh.visible=count>0;r.mesh.castShadow=r.high&&count>0;r.mesh.computeBoundingSphere();if(r.mesh.boundingSphere)r.mesh.boundingSphere.radius+=1;r.lastX=viewer.x;r.lastZ=viewer.z;}
 function allowed(world,x,z){const d=Math.abs(x-world.roadCenter(z));return d>(world.roadHalfWidth?.(z)??8.1)+2.8&&(d<75||world.authored?.().detailAllowed(x,z,-25))&&!world.waterAt?.(x,z)&&!(world.groundcoverExcludes?.(x,z,2)??world.authoredExcludes?.(x,z))&&!world.signTreeExcludes?.(x,z)&&!world.buildingInfluence(x,z)&&!world.liminalExcludes?.(x,z)&&!world.branchExcludes?.(x,z,1)&&!world.neighborhoodLaneAt?.(x,z);}
 function* build(world,group,ox,oz){
  const points=[];
  for(let i=0;i<130;i++){
   if(i%8===0)yield;
   const x=ox+(random(i+ox,world.seed+83)-.5)*64,z=oz+(random(i+oz,world.seed+89)-.5)*64,woods=world.forestAt(x,z);if(woods<.22||!allowed(world,x,z))continue;
   points.push({x,z,size:.65+random(i+ox,oz+5)*1.0,kind:i%5===0?'grass':i%3===0?'shrub':'fern'});
  }
  // Spend the extra instances beside wooded road verges, where they read from
  // the driving camera. Keep open meadows, ramps, plots and driveways clear.
  // Chunk ownership prevents duplicate planting along shared borders.
  for(let i=0;i<72;i++){
   if(i%8===0)yield;
   const cluster=Math.floor(i/12),side=cluster%2?1:-1;
   const centerZ=oz-25+random(cluster+oz,world.seed+201)*50;
   const z=centerZ+(random(i+oz,world.seed+203)-.5)*9;
   const depth=3.3+random(cluster+oz,world.seed+207)*6;
   const x=world.roadCenter(z)+side*((world.roadHalfWidth?.(z)??8.1)+depth+(random(i+oz,world.seed+211)-.5)*4);
   if(x<ox-32||x>=ox+32||z<oz-32||z>=oz+32||world.forestAt(x,z)<.28||!allowed(world,x,z))continue;
   points.push({x,z,size:i%12===0?1.3+random(x,z)*1.8:.55+random(x,z)*1.15,kind:i%12===0?'shrub':i%3===0?'fern':'grass'});
  }
  let processed=0;for(const tree of group.userData.trees||[]){
   const n=2+Math.floor(random(tree.wx,tree.wz+31)*3);for(let j=0;j<n;j++){const a=random(tree.wx+j*29,tree.wz+world.seed)*6.28,r=.9+random(tree.wz+j*17,tree.wx)*1.6,x=tree.wx+Math.cos(a)*r,z=tree.wz+Math.sin(a)*r;if(allowed(world,x,z))points.push({x,z,size:.65+random(x,z)*1.1,kind:j%2?'shrub':'fern'});}
   if(++processed%4===0)yield;
  }
  yield* buildPlants(world,group,points,ox,oz);group.userData.treeBaseShrubs=points.filter(p=>p.kind==='shrub').length;
 }
 return {ready,build,buildGarden:buildPlants,populate(...args){return finishBuild(build(...args));},populateGarden(...args){return finishBuild(buildPlants(...args));},update(position){viewer.copy(position);for(const r of records)if((viewer.x-r.lastX)**2+(viewer.z-r.lastZ)**2>4)refresh(r);},release(group){for(const r of records)if(r.group===group)records.delete(r);},get state(){return{bushPresets:BUSH_PRESETS,seededBushForms:6,groundcoverForms:3,grassForms:3,residentBatches:records.size,activeInstances:[...records].reduce((n,r)=>n+(r.mesh.visible?r.mesh.count:0),0),fullInstances:[...records].filter(r=>r.high).reduce((n,r)=>n+r.mesh.count,0),planted};},dispose(){records.clear();ownedGeometries.forEach(g=>g.dispose());ownedMaterials.forEach(m=>m.dispose());ownedTextures.forEach(t=>t.dispose());}};
}
