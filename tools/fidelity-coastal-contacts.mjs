// Actual geometry contacts at the admitted 05 coastal-bridge replay.
import fs from 'node:fs';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {World} from '../src/world.js';
import {readAtlas} from './world/read-atlas.mjs';
import {createCountyRoute} from '../src/county-route.js';
import {createWorldBackdrop} from '../src/world-backdrop.js';
import {buildAuthoredApproaches} from '../src/authored-approaches.js';
import {coastX} from '../src/county-coast.js';

const directory='artifacts/fidelity-execution-2026-11-04',capture=JSON.parse(fs.readFileSync(`${directory}/captures/round2-matched/capture-01-02-03-04-05.json`)).shots.find(s=>s.id==='05-coastal-bridge'),position=capture.replay.vehicle.position;
const county=readAtlas(),world=Object.assign(Object.create(World.prototype),{county,route:createCountyRoute(county),seed:county.manifest.seedNumber,size:64,scene:new THREE.Scene()});
const ctx=new Proxy({},{get:(o,k)=>o[k]||(()=>{}),set:(o,k,v)=>(o[k]=v,true)});globalThis.document={createElement:()=>({getContext:()=>ctx})};
const texture=new THREE.DataTexture(new Uint8Array([128,128,128,255]),1,1),material=()=>new THREE.MeshBasicMaterial({side:THREE.DoubleSide}),materials=Array.from({length:9},material),[road,concrete,gravel,metal,lamp,dark,paint,soil,groundMaterial]=materials;
for(const key of ['stoneTexture','asphaltTexture','gravelTexture','rockTexture','grassTexture','forestTexture','rockWeatheringTexture'])world[key]=texture;
Object.assign(world,{pavements:{asphalt:road,concrete},roadMaterial:road,branchMaterial:road,vergeMaterial:gravel,journeyGravel:gravel,journeyDirt:soil,roadsideMetal:metal,roadsideLamp:lamp,paintMaterial:paint,centerPaintMaterial:paint,terminalRoadMaterial:road,buildingKit:{dark,wood:metal,brick:concrete,trim:metal},surfaceUniforms:{surfaceWetness:{value:.86},surfaceSnow:{value:0}}});
const backdrop=createWorldBackdrop(world);backdrop.update({x:position[0],z:position[2]},capture.replay.weather,false);world.scene.updateMatrixWorld(true);
const waterMeshes=world.scene.children.flatMap(o=>o.children||[]).filter(o=>o.isMesh&&['greywater-sea','mere-river'].includes(o.name));assert.equal(waterMeshes.length,2);
const ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0),up=new THREE.Vector3(0,1,0),nearTerrain=new Map(),approaches=new Map();let farMesh=null;
const tile=v=>Math.round(v/64),cx=tile(position[0]),cz=tile(position[2]);
function waterHit(x,z){ray.set(new THREE.Vector3(x,1000,z),down);return ray.intersectObjects(waterMeshes)[0]||null;}
function terrainHit(x,z){
 if(Math.abs(tile(x)-cx)>4||Math.abs(tile(z)-cz)>4){
  const ox=Math.floor(cx/4)*256,oz=Math.floor(cz/4)*256;
  if(!farMesh){farMesh=new THREE.Mesh(world.terrainGeometry(ox,oz,2048,128,true),groundMaterial);farMesh.position.set(ox,0,oz);farMesh.updateMatrixWorld(true);world.farTerrain=farMesh;}
  let mesh=farMesh;
  if(Math.abs(x-ox)>1024||Math.abs(z-oz)>1024){
   backdrop.update({x:position[0],z:position[2]},capture.replay.weather,true);world.scene.updateMatrixWorld(true);
   mesh=world.scene.children.flatMap(o=>o.children||[]).filter(o=>o.userData?.mountainLOD!==undefined).sort((a,b)=>a.userData.mountainLOD-b.userData.mountainLOD).find(o=>{const half=[4096,12288,32768][o.userData.mountainLOD];return Math.abs(x-o.position.x)<half&&Math.abs(z-o.position.z)<half;});assert(mesh);
  }
  ray.set(new THREE.Vector3(x,1000,z),down);const hit=ray.intersectObject(mesh)[0];assert(hit,'actual distant terrain covers shore');return hit;
 }
 const ox=tile(x)*64,oz=tile(z)*64,key=`${ox},${oz}`;let mesh=nearTerrain.get(key);
 if(!mesh){mesh=new THREE.Mesh(world.terrainGeometry(ox,oz,64,16),groundMaterial);mesh.position.set(ox,0,oz);mesh.updateMatrixWorld(true);nearTerrain.set(key,mesh);}
 ray.set(new THREE.Vector3(x,1000,z),down);const hit=ray.intersectObject(mesh)[0];assert(hit,'production 4 m terrain mesh covers contact');return hit;
}
function approachTile(x,z){
 const ox=tile(x)*64,oz=tile(z)*64,key=`${ox},${oz}`;let group=approaches.get(key);
 if(!group){group=new THREE.Group();group.position.set(ox,0,oz);group.userData.ownedGeometries=[];for(const _ of buildAuthoredApproaches(world,group,ox,oz)){}group.updateMatrixWorld(true);approaches.set(key,group);}
 return group;
}
const report={passed:false,shot:capture.id,pose:position,captureHash:capture.sha256,roadHash:county.manifest.sha256,method:'Production buildAuthoredApproaches meshes; actual World.terrainGeometry (4 m near grid / 16 m local far grid), then production backdrop meshes beyond the local patch. Actual createWorldBackdrop sea and river meshes. CPU triangle raycasts, inert 1 px textures only. Near ownership uses the 9 by 9 loaded chunk extent recorded in the replay (81 chunks).',limits:'Contact geometry only; no rendering/FPS/visual acceptance claim. Positive gaps are distinguished from intended penetration.',piers:[],shore:[],failures:[],unresolvedShore:[]};
const fail=(condition,kind,data)=>{if(!condition)report.failures.push({kind,...data});};
const supports=county.supportsNear(position[0],position[2],320,(x,z)=>world.groundHeightAt(x,z)).filter(p=>Math.abs(tile(p.x)-cx)<=4&&Math.abs(tile(p.z)-cz)<=4&&county.candidates(p.x,p.z).some(q=>q.edge.startsWith('greywater-coast/part-')&&q.structure==='deck'));
assert(supports.length>=8,'probe all near coastal supports, not one convenient contact');
for(const p of supports){
 const group=approachTile(p.x,p.z),concreteMeshes=group.children.filter(o=>o.material===concrete),pads=group.children.filter(o=>o.material===dark),bottom=p.y-p.height/2,top=p.y+p.height/2,co=Math.cos(p.rotationY),si=Math.sin(p.rotationY),entry={id:p.id,position:[p.x,p.y,p.z],bottom,top,bed:[],bearings:[]};
 // Select actual base vertices in the local pier footprint from the merged
 // render batch. These are not reconstructed support boxes.
 const baseVertices=[];
 for(const mesh of concreteMeshes){const a=mesh.geometry.attributes.position,v=new THREE.Vector3();for(let i=0;i<a.count;i++){
  v.fromBufferAttribute(a,i).applyMatrix4(mesh.matrixWorld);if(Math.abs(v.y-bottom)>.004)continue;
  const dx=v.x-p.x,dz=v.z-p.z,lx=dx*co-dz*si,lz=dx*si+dz*co;
  if(Math.abs(lx)<=p.halfExtents[0]+.004&&Math.abs(lz)<=p.halfExtents[2]+.004&&!baseVertices.some(q=>q.distanceToSquared(v)<1e-6))baseVertices.push(v.clone());
 }}
 assert(baseVertices.length>=4,`${p.id} actual base vertices exist`);
 for(const v of [...baseVertices,new THREE.Vector3(p.x,bottom,p.z)]){
  const ground=terrainHit(v.x,v.z).point.y,water=waterHit(v.x,v.z),gap=Math.max(0,v.y-ground),submerged=!!water&&ground<water.point.y;
  entry.bed.push({position:v.toArray(),terrainY:ground,waterY:water?.point.y??null,waterMesh:water?.object.name??null,submerged,gap,penetration:ground-v.y});
  fail(gap<=.05,'pier-to-rendered-bed',{id:p.id,position:v.toArray(),ground,gap});
 }
 for(const side of [-1,1]){
  const d=side*p.width*.3,x=p.x+co*d,z=p.z-si*d;
  ray.set(new THREE.Vector3(x,top+.4,z),down);const padHits=ray.intersectObjects(pads).map(h=>h.point.y).filter(y=>Math.abs(y-(top-.08))<.12),padTop=Math.max(...padHits),padBottom=Math.min(...padHits);
  assert(Number.isFinite(padTop)&&Number.isFinite(padBottom),'actual bearing pad faces exist');
  ray.set(new THREE.Vector3(x,top-.07,z),up);const girder=ray.intersectObjects(concreteMeshes).find(h=>h.point.y<top+.5);
  assert(girder,'actual longitudinal girder underside is present above its pad');
  ray.set(new THREE.Vector3(x,top+.4,z),down);const capTop=ray.intersectObjects(concreteMeshes).map(h=>h.point.y).find(y=>Math.abs(y-(p.cap.y+p.cap.halfExtents[1]))<.03);assert(Number.isFinite(capTop),'actual crosshead top exists');
  const gap=Math.max(0,girder.point.y-padTop,padBottom-capTop),penetration=Math.max(0,padTop-girder.point.y,capTop-padBottom);
  entry.bearings.push({position:[x,z],girderY:girder.point.y,padTop,padBottom,capTop,gap,penetration});fail(gap<=.05,'girder-bearing-cap',{id:p.id,position:[x,z],gap});
 }
 report.piers.push(entry);
}
// Locate the true water/land triangle intersection along seven transects.
// Union sea and river water: a river mouth is not an exposed ocean beach.
for(const offset of [-192,-128,-64,0,64,128,192]){
 const z=position[2]+offset,coast=coastX(z);let bracket=null,previous=null,edgeContact=null;
 const trace=[];
 for(let x=coast-24;x<=coast+1800;x+=8){
  const water=waterHit(x,z);if(!water){
   if(previous){
    let lo=previous.x,hi=x;for(let i=0;i<26;i++){const mid=(lo+hi)/2;if(waterHit(mid,z))lo=mid;else hi=mid;}
    const edgeX=lo-1e-5,edgeWater=waterHit(edgeX,z),edgeLand=terrainHit(edgeX,z),difference=edgeLand.point.y-edgeWater.point.y;
    if(previous.difference<=0&&difference>=0){bracket=[previous.x,edgeX];break;}
    const gap=Math.abs(difference);edgeContact={position:[edgeX,edgeLand.point.y,z],waterY:edgeWater.point.y,waterMesh:edgeWater.object.name,gap,terrainFace:edgeLand.faceIndex,waterFace:edgeWater.faceIndex,kind:'actual water mesh outer edge'};
    if(gap<=.05)break;
   }
   previous=null;continue;
  }
  const ground=terrainHit(x,z).point.y,difference=ground-water.point.y;
  trace.push({x,ground,water:water.point.y,difference});
  if(previous&&previous.difference<=0&&difference>=0){bracket=[previous.x,x];break;}previous={x,difference};
 }
 if(!bracket){if(edgeContact&&edgeContact.gap<=.05)report.shore.push(edgeContact);else{report.unresolvedShore.push({z,edgeContact,trace});report.failures.push({kind:'shore-water-edge',z,position:edgeContact?.position,gap:edgeContact?.gap??null});}continue;}
 let [lo,hi]=bracket;
 for(let i=0;i<24;i++){const x=(lo+hi)/2,water=waterHit(x,z);assert(water);if(terrainHit(x,z).point.y>water.point.y)hi=x;else lo=x;}
 const x=(lo+hi)/2,land=terrainHit(x,z),water=waterHit(x,z),gap=Math.abs(land.point.y-water.point.y);
 report.shore.push({position:[x,land.point.y,z],waterY:water.point.y,waterMesh:water.object.name,gap,terrainFace:land.faceIndex,waterFace:water.faceIndex});fail(gap<=.05,'shore-water',{x,z,gap});
}
// Follow every accepted shore crossing into land. Any overhanging water must
// sit behind the actual terrain depth, not appear as a film over the bank.
report.bankOcclusion=[];
for(const contact of report.shore)for(const distance of [2,4,6,8,12]){
 const x=contact.position[0]+distance,z=contact.position[2],water=waterHit(x,z);
 if(!water){report.bankOcclusion.push({x,z,distance,waterPresent:false});continue;}
 const land=terrainHit(x,z).point.y,spill=Math.max(0,water.point.y-land);
 report.bankOcclusion.push({x,z,distance,waterPresent:true,waterY:water.point.y,terrainY:land,spill});fail(spill<=.05,'unintended-water-over-bank',{x,z,spill});
}
report.maximumGap=Math.max(...report.piers.flatMap(p=>[...p.bed,...p.bearings].map(s=>s.gap)),...report.shore.map(s=>s.gap),...report.unresolvedShore.map(s=>s.edgeContact?.gap??0));
report.submergedBaseSamples=report.piers.flatMap(p=>p.bed).filter(p=>p.submerged).length;report.terrainMeshes=nearTerrain.size;report.bridgeMeshes=approaches.size;report.passed=report.failures.length===0&&report.unresolvedShore.length===0;
report.sources=['src/world.js','src/authored-approaches.js','src/county-atlas.js','src/world-backdrop.js','src/water-material.js'].map(file=>({file,sha256:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')}));
fs.writeFileSync(`${directory}/terrain-shot05-contacts.json`,JSON.stringify(report,null,2));console.log(JSON.stringify({passed:report.passed,piers:report.piers.length,submergedBaseSamples:report.submergedBaseSamples,shore:report.shore.length,maximumGap:report.maximumGap,failures:report.failures}));
for(const g of approaches.values())g.userData.ownedGeometries.forEach(g=>g.dispose());for(const m of nearTerrain.values())m.geometry.dispose();farMesh?.geometry.dispose();backdrop.dispose();materials.forEach(m=>m.dispose());texture.dispose();
assert(report.passed,'all actual coastal contacts must be within 5 cm');
