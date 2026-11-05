import * as THREE from 'three';
import {loadEZGrass} from './ez-grass.js';
import {variation,BUSH_PRESETS} from './botanical-plan.js';
import {botanicalGeometry} from './botanical-runtime.js';
import {finishBuild} from './cooperative.js';
import {createUnderstoryBatches} from './understory-batches.js';
import {planUndergrowth} from './overgrowth.js';
import {createMeadowGrassGeometry} from './meadow-grass.js';
import {createFernGeometry,createFernAtlas} from './fern-geometry.js';
import shrubAtlas from './shrub-standin-atlas.json' with {type:'json'};
import {createShrubStandin} from './shrub-standins.js';
import {createGroundcoverDetail} from './groundcover-detail.js';
const random=(n,s)=>{const v=Math.sin(n*127.1+s*311.7)*43758.5453;return v-Math.floor(v);};

/** The admitted greyscale atlas averages .309 linear over visible texels.
 * Multiplying the native grass colour by it uncalibrated darkened the far LOD
 * by over threefold; flipped rounded normals made back cards nearly black. */
export function configureGrassStandinLighting(material){
 const compile=material.onBeforeCompile,key=material.customProgramCacheKey.bind(material);
 material.onBeforeCompile=shader=>{
  compile(shader);
  shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;','/* rounded grass stand-in normals remain upward */'));
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   #ifdef USE_MAP
    // Retain photographic self-shading, with average albedo close to the
    // native blades and highlights capped at 1.2 times their material colour.
    diffuseColor.rgb*=min(vec3(2.6),vec3(1.2)/max(sampledDiffuseColor.rgb,vec3(.0001)));
   #endif
  `);
 };
 material.customProgramCacheKey=()=>key()+':rounded-grass-atlas-v1';
 material.userData.grassStandinLighting={opaqueAtlasLinearMean:.309,gain:2.6,maximumAlbedoRatio:1.2};
 return material;
}

export function createUndergrowth(vegetation){
 const prototypes=[],batches=createUnderstoryBatches(vegetation.scene),groundDetail=createGroundcoverDetail(vegetation.scene),ownedGeometries=[],ownedMaterials=[],ownedTextures=[],viewer=new THREE.Vector3();let planted=0;
 const ready=vegetation.ready.then(async()=>{
  const standinMap=await new THREE.TextureLoader().loadAsync('/assets/shrub-standins.png');standinMap.colorSpace=THREE.SRGBColorSpace;standinMap.anisotropy=4;ownedTextures.push(standinMap);
  const standinMaterial=new THREE.MeshStandardMaterial({map:standinMap,alphaTest:.38,forceSinglePass:true,side:THREE.DoubleSide,roughness:.9});
  vegetation.shader(standinMaterial,{leaves:true,high:false,plant:true,plantHeight:10});
  const standinDepth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:standinMap,alphaTest:.38,side:THREE.DoubleSide});vegetation.shader(standinDepth,{leaves:true,high:false,plant:true,plantHeight:10});standinMaterial.userData.windDepth=standinDepth;ownedMaterials.push(standinMaterial,standinDepth);
  for(let variant=0;variant<6;variant++){
   const options=variation(BUSH_PRESETS[Math.floor(variant/2)],5713+variant*137),stages=[],pair=await vegetation.generator.generate(options,'understory',-20);
   const parts=[];for(const [key,leaves]of [['bark',false],['foliage',true]]){const geometry=botanicalGeometry(pair.full[key]);ownedGeometries.push(geometry);parts.push({geometry,material:vegetation.material(pair.full,leaves,true,true)});}stages.push({high:true,parts});
   const card=createShrubStandin(shrubAtlas.entries[variant]);ownedGeometries.push(card);stages.push({high:false,parts:[{geometry:card,material:standinMaterial}]});
   prototypes.push({kind:'shrub',variant,stages});
  }
  function plantMaterial({high,fern=false,map=null,variant=0}){
   const m=new THREE.MeshStandardMaterial({map,alphaTest:map?.35:0,forceSinglePass:true,color:fern?0xffffff:[0x647d39,0x82904a,0x5b7436][variant],vertexColors:fern,roughness:fern?.81:.88,envMapIntensity:.12,side:THREE.DoubleSide});
   vegetation.shader(m,{leaves:false,high,plant:true});const prior=m.onBeforeCompile;
   m.onBeforeCompile=s=>{prior(s);
    s.fragmentShader=s.fragmentShader.replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
      reflectedLight.indirectDiffuse*=mix(.48,1.,smoothstep(.03,.65,vVegLocal.y));`);
   };m.customProgramCacheKey=()=>`forest-floor-v5:${fern}:${!!map}:${high}`;
   if(!fern&&!high)configureGrassStandinLighting(m);
   const depth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map,alphaTest:map?.35:0,side:THREE.DoubleSide});vegetation.shader(depth,{leaves:false,high,plant:true});m.userData.windDepth=depth;ownedMaterials.push(m,depth);return m;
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
    if(!high){geometry.deleteAttribute('grassRibbonOffset');const uv=geometry.attributes.uv;for(let i=0;i<uv.count;i++)uv.setX(i,(uv.getX(i)+variant)*.25);}
    const m=plantMaterial({high,map:high?null:nativeGrass.map,variant});stages.push({high,parts:[{geometry,material:m}]});
   }prototypes.push({kind,variant,stages});
  }
 });
 function* buildPlants(world,group,points,ox,oz){
  if(!points.length)return;const buckets=new Map();let accepted=0;
  // Two shrub forms per tile, rotating through all six across the world. This
  // bounds material batches while preserving regional botanical variation.
  const shrubBase=Math.floor(random(ox,oz+world.seed)*6);
  let processed=0;
  for(const p of points){if(processed++%16===0)yield;const kind=p.kind||'shrub',count=kind==='shrub'?6:3,variant=kind==='shrub'?(shrubBase+Math.floor(random(p.x*11+p.z*7,world.seed)*2))%6:Math.floor(random(p.x*11+p.z*7,world.seed)*count),key=kind+':'+variant;if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(p);}
  for(const [key,points]of buckets){const [kind,variant]=key.split(':'),prototype=prototypes.find(p=>p.kind===kind&&p.variant===+variant);if(!prototype)throw new Error('Understory not prepared');
   const matrices=[],placed=[],up=new THREE.Vector3(0,1,0),q=new THREE.Quaternion(),rotation=new THREE.Quaternion(),m=new THREE.Matrix4(),position=new THREE.Vector3(),scaling=new THREE.Vector3();
   for(const p of points){if(processed++%8===0)yield;const normal=world.groundNormalAt(p.x,p.z);if(normal.y<.68)continue;placed.push(p);q.setFromUnitVectors(up,normal);q.multiply(rotation.setFromAxisAngle(up,random(p.x,p.z)*Math.PI*2));const scale=kind==='shrub'?p.size*.075:kind==='fern'?THREE.MathUtils.clamp(p.size*.68,.36,1.25):THREE.MathUtils.clamp(p.size*.85,.55,1.9),width=.80+random(p.z,p.x+19)*.45;m.compose(position.set(p.x,world.groundHeightAt(p.x,p.z)-.035,p.z),q,scaling.set(scale*width,scale*(.88+random(p.x+17,p.z)*.24),scale/width));matrices.push(m.clone());}
   if(!placed.length)continue;accepted+=placed.length;
   yield;batches.add(group,prototype,placed,matrices);
  }planted+=accepted;group.userData.botanicalPlants=(group.userData.botanicalPlants||0)+accepted;
 }
 function* build(world,group,ox,oz){
  groundDetail.add(world,group);
  const points=yield* planUndergrowth(world,ox,oz,group.userData.trees||[],group.userData.grass?.userData.badlandsEcology);
  yield* buildPlants(world,group,points,ox,oz);group.userData.treeBaseShrubs=points.filter(p=>p.kind==='shrub').length;
 }
 return {ready,build,buildGarden:buildPlants,populate(...args){return finishBuild(build(...args));},populateGarden(...args){return finishBuild(buildPlants(...args));},update(position){viewer.copy(position);batches.update(viewer);groundDetail.update(viewer);},release(group){batches.release(group);groundDetail.release(group);},get state(){return{bushPresets:BUSH_PRESETS,seededBushForms:6,standinForms:6,standinTriangles:12,groundcoverForms:3,grassForms:3,...batches.state,groundDetail:groundDetail.state,planted};},dispose(){groundDetail.dispose();batches.dispose();ownedGeometries.forEach(g=>g.dispose());ownedMaterials.forEach(m=>m.dispose());ownedTextures.forEach(t=>t.dispose());}};
}
