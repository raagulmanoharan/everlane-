import {configureMaterialRelief} from './material-relief.js';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import catalog from './landmark-catalog.js';
import {LANDMARK_LIMITS} from './landmark-plan.js';
import {renderLandmarkGrounds} from './landmark-site-renderer.js';
import {configureSnowMaterial} from './snow.js';

/** Four offline-authored Building Tools landmarks. Shared meshes, no runtime generation. */
export function createLandmarkKit(kit,snowUniform){
 const assets=new Map(),geometries=new Set(),materials=[],textures=[],signs=new Map();
 const material=opts=>{const m=new THREE.MeshStandardMaterial(opts);materials.push(m);return m;};
 const concrete=kit.limewash.clone();concrete.color.setHex(0xa8aaa0);concrete.userData={};materials.push(concrete);
 const glass=material({color:0x253d3c,roughness:.27,metalness:.45});
 const warm=material({color:0xcdb981,emissive:0xffc684,emissiveIntensity:.9,roughness:.4});
 const palette={brick:kit.townWalls[0],stone:kit.houseStone,concrete,roof:kit.roof,trim:kit.townTrim,glass,wood:kit.wood,warm};
 configureSnowMaterial(concrete,snowUniform);
 // Low-frequency vertical runoff breaks repeated wall maps without unique textures or an AO pass.
 const previous=concrete.onBeforeCompile;
 concrete.onBeforeCompile=s=>{previous(s);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 lmPosition;').replace('#include <begin_vertex>','#include <begin_vertex>\nlmPosition=(modelMatrix*vec4(position,1.)).xyz;');s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 lmPosition;').replace('#include <color_fragment>',`#include <color_fragment>
 float runoff=pow(.5+.5*sin(lmPosition.x*2.31+lmPosition.z*1.63),7.0)*(.5+.5*sin(lmPosition.y*.35));
 float baseWear=1.0-smoothstep(0.,2.,mod(lmPosition.y,3.1));
 diffuseColor.rgb*=1.0-runoff*.19-baseWear*.035;`);};concrete.customProgramCacheKey=()=> 'landmark-concrete-weather-v1';
 configureMaterialRelief(concrete,'plaster');
 const loader=new GLTFLoader();
 async function load(kind,stage){
  const gltf=await loader.loadAsync('/assets/landmarks/'+catalog.models[kind][stage].file),parts=new Map(),sourceGeometries=new Set(),sourceMaterials=new Set();gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse(o=>{if(!o.isMesh)return;const role=o.material.name,m=palette[role]||concrete,g=o.geometry.clone().applyMatrix4(o.matrixWorld);for(const key of Object.keys(g.attributes))if(!['position','normal','uv'].includes(key))g.deleteAttribute(key);if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i));if(!parts.has(m))parts.set(m,[]);parts.get(m).push(g);sourceGeometries.add(o.geometry);sourceMaterials.add(o.material);});
  const root=new THREE.Group();
  for(const [m,gs]of parts){const g=mergeGeometries(gs,false);if(!g)throw new Error('Landmark geometry could not be batched');gs.forEach(g=>g.dispose());geometries.add(g);g.computeBoundingSphere();const mesh=new THREE.Mesh(g,m);mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);}
  sourceGeometries.forEach(g=>g.dispose());sourceMaterials.forEach(m=>m.dispose());return root;
 }
 let ready;
 const preload=()=>ready??=Promise.all(Object.keys(catalog.models).map(async kind=>{const [near,far]=await Promise.all([load(kind,'near'),load(kind,'far')]);assets.set(kind,{near,far});}));
 function sign(lot){
  const {kind,variant,label}=lot.landmark,key=kind+variant;if(signs.has(key))return signs.get(key);
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=160;const c=canvas.getContext('2d');c.fillStyle='#1d2a28';c.fillRect(0,0,1024,160);c.strokeStyle='#a2966a';c.lineWidth=4;c.strokeRect(12,12,1000,136);c.textAlign='center';c.textBaseline='middle';c.fillStyle=kind==='records'?'#8bb9b5':'#d4bc83';c.font=`${kind==='church'?42:50}px Georgia`;c.fillText(label,512,80,950);
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;textures.push(map);
  const m=material({map,emissiveMap:map,emissive:kind==='records'?0x91e6db:0xffc786,emissiveIntensity:kind==='church'?.12:1.0,roughness:.65});signs.set(key,m);return m;
 }
 function create(lot){
  const group=new THREE.Group();group.name='Landmark '+lot.landmark.kind;group.position.set(lot.x,lot.y,lot.z);group.rotation.y=lot.angle;group.userData.ownedGeometries=[];
  const asset=assets.get(lot.landmark.kind);if(!asset)throw new Error('Landmark assets must be ready before chunk creation');
  const lod=new THREE.LOD();lod.name='landmark-detail';lod.addLevel(asset.near.clone(true),0);lod.addLevel(asset.far.clone(true),LANDMARK_LIMITS.farDistance,LANDMARK_LIMITS.hysteresis);group.add(lod);
  const parts=new Map(),add=(g,m)=>{if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i));if(!parts.has(m))parts.set(m,[]);parts.get(m).push(g);},box=(x,y,z,w,h,d,m)=>{const g=new THREE.BoxGeometry(w,h,d),p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv;for(let i=0;i<p.count;i++)uv.setXY(i,(Math.abs(n.getX(i))>.5?p.getZ(i):p.getX(i))/3,(Math.abs(n.getY(i))>.5?p.getZ(i):p.getY(i))/3);g.translate(x,y,z);add(g,m);};
  for(const b of catalog.models[lot.landmark.kind].solids)box(b.center[0],-.07,b.center[2],b.halfExtents[0]*2+.2,.18,b.halfExtents[2]*2+.2,kit.brick);
  renderLandmarkGrounds(lot,kit,warm,{box,add});
  const pos=lot.landmark.sign;box(pos.x,pos.y,pos.z+.09,pos.w+.15,pos.h+.12,.18,kit.trim);
  const m=sign(lot),g=new THREE.PlaneGeometry(pos.w,pos.h);g.rotateY(Math.PI);g.translate(pos.x,pos.y,pos.z-.015);add(g,m);
  if(lot.landmark.campus){const z=lot.landmark.campus.gateZ;box(0,5.7,z,6,.65,.16,kit.trim);const label=new THREE.PlaneGeometry(5.8,.52);label.rotateY(Math.PI);label.translate(0,5.7,z-.09);add(label,m);}
  for(const [material,gs]of parts){const geometry=mergeGeometries(gs,false);gs.forEach(g=>g.dispose());const mesh=new THREE.Mesh(geometry,material);mesh.castShadow=!material.transparent;mesh.receiveShadow=true;group.add(mesh);group.userData.ownedGeometries.push(geometry);}
  return group;
 }
 function cloneAsset(kind,stage='near'){
  const asset=assets.get(kind)?.[stage];if(!asset)throw new Error(`Landmark ${kind}/${stage} must be preloaded before cloning`);
  const group=asset.clone(true);group.name=`Shared landmark annex: ${kind}`;
  group.userData.ownedGeometries=[];
  group.userData.landmarkColliders=catalog.models[kind].solids.map(b=>({center:[...b.center],halfExtents:[...b.halfExtents]}));
  return group;
 }
 return {get ready(){return preload();},create,cloneAsset,catalog,update(state){const dark=1-(state.daylight??1);warm.emissiveIntensity=.35+dark*2.0;for(const [key,m]of signs){const phase=key.length*.71,t=state.elapsed||0,flutter=Math.sin(t*31+phase)>.994?.72:1;m.emissiveIntensity=key.startsWith('church')?.08:(.25+dark*1.65)*flutter;}},get state(){return{types:assets.size,sharedGeometries:geometries.size,nearTriangles:Object.fromEntries(Object.entries(catalog.models).map(([k,v])=>[k,v.near.triangles])),farTriangles:Object.fromEntries(Object.entries(catalog.models).map(([k,v])=>[k,v.far.triangles]))};},dispose(){geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());assets.clear();signs.clear();}};
}
