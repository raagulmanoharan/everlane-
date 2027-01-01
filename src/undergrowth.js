import {createGrass} from 'three.terrain.js';
import {rootedOnPass} from './mountain-ecology.js';
import {BotanicalMaterial} from './render/vegetation-nodes.js';
import {vec3,min,max,texture,uv,normalViewGeometry} from 'three/tsl';
import {surfaceLayer} from './render/surface-nodes.js';
import * as THREE from 'three';
import {loadEZGrass} from './ez-grass.js';
import {variation,BUSH_PRESETS} from './botanical-plan.js';
import {botanicalGeometry} from './botanical-runtime.js';
import {finishBuild} from './cooperative.js';
import {createUnderstoryBatches} from './understory-batches.js';
import {buildCountyPavementGrowthClearance} from './pavement-growth-clearance.js';
import {planUndergrowth} from './overgrowth.js';
import {createMeadowGrassGeometry} from './meadow-grass.js';
import {createFernGeometry,createFernAtlas} from './fern-geometry.js';
import shrubAtlas from './shrub-standin-atlas.json' with {type:'json'};
import {createShrubStandin} from './shrub-standins.js';
import {createGroundcoverDetail} from './groundcover-detail.js';
import {nativePlantVariant,nativePlantMatrix,nativePlantFootprint,fitNativeVerge} from './native-plant-footprint.js';

/** The admitted greyscale atlas averages .309 linear over visible texels.
 * Multiplying the native grass colour by it uncalibrated darkened the far LOD
 * by over threefold; flipped rounded normals made back cards nearly black. */
export function configureGrassStandinLighting(material){
 material.normalNode=normalViewGeometry;
 surfaceLayer(material,'standin-lighting',10,s=>({color:s.color.mul(min(vec3(2.6),vec3(1.2).div(max(texture(material.map,uv()).rgb,vec3(.0001)))))}));
 material.userData.grassStandinLighting={opaqueAtlasLinearMean:.309,gain:2.6,maximumAlbedoRatio:1.2};
 return material;
}

// The street has hundreds of closely spaced shrubs. Spend the geometry on
// seven spreading stems with leafy sprays, skipping hidden secondary twigs.
export function streetBushOptions(){
 const options=variation('Bush 2',5713+2*137);
 options.branch.levels=1;
 options.branch.children[0]=7;
 options.leaves.count=22;
 options.leaves.start=.24;
 options.leaves.size*=1.12;
 return options;
}
export function streetPlants(shrub,grassMaterial){
 // A short, dense heart of dry oats at both distances. Use Three.Terrain's
 // textured tuft for the fine strands and its individual blades up close.
 const stages=[true,false].map(high=>{
   const oat=grassMaterial(high,true);
   const tuft=createGrass({width:.92,height:.73,material:oat}).geometry;
   const uv=tuft.attributes.uv;
   for(let i=0;i<uv.count;i++)uv.setXY(i,.009+uv.getX(i)*.482,.514+uv.getY(i)*.48);
   const parts=[{geometry:tuft,material:oat}];
   if(high){
     const material=grassMaterial(high,false);
     const {geometry}=createGrass({width:1.28,height:1.04,bladeCount:9,material});
     parts.unshift({geometry,material});
   }
   return {high,parts};
 });
 return [{kind:'grass',variant:3,stages},shrub];
}

const vertical=new THREE.Vector3(0,1,0),fitScale=new THREE.Vector3();
export function* buildStreetPlants(world,group,points,plants,batches){
 let scanned=0;
 for(const prototype of plants){
   const placed=[],matrices=[];
   for(const p of points){
     if(p.kind!==prototype.kind)continue;
     if(scanned++%10===0)yield;
     // Check the full moving silhouette against the survey, including
     // side streets. Keep the vehicle-brush allowance after scaling.
     let gap=Infinity;
     for(const q of world.county.candidates(p.x,p.z)){
       if(q.structure==='ground')gap=Math.min(gap,q.distance-q.width*.5);
     }
     const bounds=nativePlantFootprint(prototype,p,vertical);
     const fit=Math.min(1,(gap-.18)/(bounds.radius-.12));
     if(fit<.38)continue;
     const m=nativePlantMatrix(p,prototype.kind,vertical,p.y);
     if(fit<1)m.scale(fitScale.setScalar(fit));
     placed.push(p);matrices.push(m);
   }
   if(placed.length){
     batches.add(group,prototype,placed,matrices,{staticTransforms:true});
     group.userData.botanicalPlants=(group.userData.botanicalPlants||0)+placed.length;
   }
 }
}

export function createUndergrowth(vegetation){
 let streetBush,street,fernMap;
 const heath=[],prototypes=[],batches=createUnderstoryBatches(vegetation.scene,{shadows:!vegetation.mobile}),groundDetail=createGroundcoverDetail(vegetation.scene),ownedGeometries=[],ownedMaterials=[],ownedTextures=[],viewer=new THREE.Vector3();let planted=0;
 const ready=vegetation.ready.then(async()=>{
  const standinMap=await (vegetation.textureLoader||new THREE.TextureLoader()).loadAsync('/assets/shrub-standins.png');standinMap.colorSpace=THREE.SRGBColorSpace;standinMap.anisotropy=4;ownedTextures.push(standinMap);
  const standinMaterial=new BotanicalMaterial({map:standinMap,alphaTest:.38,forceSinglePass:true,side:THREE.DoubleSide,roughness:.9});
  vegetation.shader(standinMaterial,{leaves:true,high:false,plant:true,plantHeight:10});
  ownedMaterials.push(standinMaterial);
  // A pair of low coastal shrubs shares the resident three-angle atlas.
  // These are below the verge trees, outside the drivable shoulder.
  const saltBush=new BotanicalMaterial({map:standinMap,alphaTest:.33,side:THREE.DoubleSide,roughness:.91});
  vegetation.shader(saltBush,{leaves:true,high:null,plant:true,plantHeight:10});
  ownedMaterials.push(saltBush);
  for(let variant=0;variant<6;variant++){
   const options=variation(BUSH_PRESETS[Math.floor(variant/2)],5713+variant*137),stages=[],pair=await vegetation.generator.generate(options,'understory',-20);
   // The street already uses these lower-count native sprays. Preserve
   // all shrub roots and the atlas overlap, with smaller phone prototypes.
   const form=vegetation.mobile?pair.far:pair.full;
   const parts=[];for(const [key,leaves]of [['bark',false],['foliage',true]]){const geometry=botanicalGeometry(form[key]);ownedGeometries.push(geometry);parts.push({geometry,material:vegetation.material(form,leaves,true,true)});}stages.push({high:true,parts});
   const card=createShrubStandin(shrubAtlas.entries[variant]);ownedGeometries.push(card);stages.push({high:false,parts:[{geometry:card,material:standinMaterial}]});
   prototypes.push({kind:'shrub',variant,stages});
   if(variant===1||variant===4)heath.push({kind:'heath',variant,stages:[{high:null,parts:[{geometry:card,material:saltBush}]}]});
   if(variant===2){
    const streetForm=await vegetation.generator.generate(streetBushOptions(),'understory',-20);
    const parts=['bark','foliage'].map((key,index)=>{
     const geometry=botanicalGeometry(streetForm.far[key]);ownedGeometries.push(geometry);
     return {geometry,material:stages[0].parts[index].material};
    });
    streetBush={kind:'shrub',variant:6,stages:[{high:true,parts},stages[1]]};
   }
  }
  function plantMaterial({high,fern=false,map=null,variant=0}){
   const m=new BotanicalMaterial({map,alphaTest:map?.35:0,forceSinglePass:true,color:fern?0xffffff:[0x647d39,0x82904a,0x5b7436][variant],vertexColors:fern,roughness:fern?.81:.88,envMapIntensity:.12,side:THREE.DoubleSide});
   vegetation.shader(m,{leaves:false,high,plant:true});
   if(!fern&&!high)configureGrassStandinLighting(m);
   ownedMaterials.push(m);return m;
  }
  fernMap=createFernAtlas();ownedTextures.push(fernMap);
  for(let variant=0;variant<3;variant++){
   const stages=[true,false].map(high=>{const geometry=createFernGeometry(73+variant*19,high);ownedGeometries.push(geometry);return {high,parts:[{geometry,material:plantMaterial({high,fern:true,map:fernMap})}]};});
   prototypes.push({kind:'fern',variant,stages});
  }
  const nativeGrass=await loadEZGrass();
  for(let variant=0;variant<3;variant++){const kind='grass';
   const stages=[];for(const high of [true,false]){
    const geometry=high?createMeadowGrassGeometry({seed:variant*71,bladeCount:24,rootSpread:.42}):nativeGrass.geometry.clone();ownedGeometries.push(geometry);
    if(!high)geometry.deleteAttribute('grassRibbonOffset');
    const m=plantMaterial({high,map:high?null:nativeGrass.map,variant});stages.push({high,parts:[{geometry,material:m}]});
   }prototypes.push({kind,variant,stages});
  }
  // Bounds scan happens during the existing loading promise, never when a
  // first shrub streams into view. Later placement only transforms eight corners.
  for(const prototype of prototypes)nativePlantFootprint(prototype,{x:0,z:0,size:1},new THREE.Vector3(0,1,0));
 });
 function* buildPlants(world,group,points,ox,oz,pavement){
  if(!points.length)return;const buckets=new Map();let accepted=0;
  // Two shrub forms per tile, rotating through all six across the world. This
  // bounds material batches while preserving regional botanical variation.
  let processed=0;
  for(const p of points){if(processed++%16===0)yield;const {kind,variant}=nativePlantVariant(p,ox,oz,world.seed),key=kind+':'+variant;if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(p);}
  for(const [key,points]of buckets){const [kind,variant]=key.split(':'),prototype=prototypes.find(p=>p.kind===kind&&p.variant===+variant);if(!prototype)throw new Error('Understory not prepared');
   const matrices=[],placed=[];
   for(const p of points){
    if(processed++%8===0)yield;
    const normal=world.groundNormalAt(p.x,p.z);
    if(normal.y<.68||!rootedOnPass(world,p.x,p.z,normal))continue;
    const matrix=nativePlantMatrix(p,kind,normal,world.groundHeightAt(p.x,p.z));
    if(p.clearance!=null&&!fitNativeVerge(prototype,p,normal,matrix,pavement))continue;
    placed.push(p);matrices.push(matrix);
   }
   if(!placed.length)continue;accepted+=placed.length;
   yield;batches.add(group,prototype,placed,matrices,{staticTransforms:true});
  }planted+=accepted;group.userData.botanicalPlants=(group.userData.botanicalPlants||0)+accepted;
 }
 function* buildHeath(group,roots){
  const buckets=heath.map(()=>({points:[],matrices:[]}));
  const turn=new THREE.Quaternion(),up=new THREE.Vector3(0,1,0);
  const origin=new THREE.Vector3(),scale=new THREE.Vector3();
  for(const {x,y,z,rotation} of roots){
   yield;
   const patch=Math.sin(.47*x+.316*z)+.57*Math.sin(.68*z-.21*x);
   if(patch<-.57)continue;
   const i=Number(Math.sin(.27*x+.21*z)>.14);
   const {points,matrices}=buckets[i],size=.68+.30*Math.sin(3*x-z)+.16*patch;
   // Every selected root has 2.5 m clearance. Even the widest crown
   // stays inside 1.5 m in still air. Bury the base in the slope.
   origin.set(x,y-.075,z);
   turn.setFromAxisAngle(up,rotation);
   scale.set(size*.123,size*(.10+.04*Math.cos(z)),size*.123);
   points.push({x,z});matrices.push(new THREE.Matrix4().compose(origin,turn,scale));
  }
  for(const [i,{points,matrices}] of buckets.entries())if(points.length)batches.add(group,heath[i],points,matrices,{staticTransforms:true});
 }
 function* build(world,group,ox,oz){
  groundDetail.add(world,group);
  const points=yield* planUndergrowth(world,ox,oz,group.userData.trees||[],group.userData.grass?.userData.badlandsEcology);
  const pavement=points.length?yield* buildCountyPavementGrowthClearance(world,ox,oz):null;
  yield* buildPlants(world,group,points,ox,oz,pavement);group.userData.treeBaseShrubs=points.filter(p=>p.kind==='shrub').length;
 }
 function* buildStreet(world,group,points){
  if(!street){
   street=streetPlants(streetBush,(high,oats)=>{
    const m=new BotanicalMaterial({map:oats?world.hill.materials.growth.map:null,
      alphaTest:oats?.30:0,vertexColors:!oats,side:THREE.DoubleSide,forceSinglePass:true,
      roughness:.91,envMapIntensity:.16,color:oats?0xb7aa83:0xc69a80});
    vegetation.shader(m,{leaves:false,high,plant:true,plantHeight:1});
    ownedMaterials.push(m);return m;
   });
   for(const stage of street[0].stages)for(const part of stage.parts)ownedGeometries.push(part.geometry);
  }
  yield* buildStreetPlants(world,group,points,street,batches);
 }
 return {ready,buildHeath,get fernMap(){return fernMap;},build,buildStreet,buildGarden:buildPlants,footprintFor(world,p,ox,oz){const {kind,variant}=nativePlantVariant(p,ox,oz,world.seed);return nativePlantFootprint(prototypes.find(q=>q.kind===kind&&q.variant===variant),p,world.groundNormalAt(p.x,p.z));},populate(...args){return finishBuild(build(...args));},populateGarden(...args){return finishBuild(buildPlants(...args));},update(position,weather,{deferDetail=false,deadline=Infinity}={}){viewer.copy(position);batches.update(viewer);if(!deferDetail)groundDetail.update(viewer,deadline);},advanceDetail(position,deadline=Infinity){groundDetail.update(position,deadline);},release(group){batches.release(group);groundDetail.release(group);},get state(){return{bushPresets:BUSH_PRESETS,seededBushForms:6,standinForms:6,standinTriangles:12,groundcoverForms:3,grassForms:3,...batches.state,groundDetail:groundDetail.state,planted};},dispose(){groundDetail.dispose();batches.dispose();ownedGeometries.forEach(g=>g.dispose());ownedMaterials.forEach(m=>m.dispose());ownedTextures.forEach(t=>t.dispose());}};
}
