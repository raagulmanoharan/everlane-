import assert from 'node:assert/strict';
import * as THREE from 'three';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {buildingReclamationGeometry,createReclaimedLeafMaterial,RECLAIM_LIMITS,ReclaimedGeometry,appendPathWeeds,reclaimedWalkStations,reclaimedEntranceStations} from '../src/reclaimed-settlements.js';
import {countyBuildingMassing} from '../src/county-building-massing.js';
import {buildCountyStreets} from '../src/county-streets.js';
import {countyStreetPlan} from '../src/county-street-plan.js';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {BuildingKit} from '../src/buildings.js';
import {createSettlementLots} from '../src/settlements.js';

const atlas=readAtlas(),lots=atlas.manifest.districtLots.filter((_,i)=>i%231===0),counts=[];
let seamMaxCross=0,seamMaxAlong=0;
for(let i=0;i<120;i++){
 const a=i*.37,tx=Math.cos(a),tz=Math.sin(a),patch=new ReclaimedGeometry();appendPathWeeds(patch,0,0,0,'footprint:'+i,[tx,tz]);
 for(let n=0;n<patch.positions.length;n+=3){const x=patch.positions[n],z=patch.positions[n+2];seamMaxCross=Math.max(seamMaxCross,Math.abs(-tz*x+tx*z));seamMaxAlong=Math.max(seamMaxAlong,Math.abs(tx*x+tz*z));}
}
assert(seamMaxCross<.23,'seam growth leaves the path centre usable');assert(seamMaxAlong<.75,'clumps fit within the reserved endpoint clearance');
// Patch placement must remain coherent across short road cells and chunk
// boundaries: cell subdivision must never restart a tidy regularly planted row.
const walk=(a,b)=>({road:'patch-review-road',side:1,width:2.8,nx:0,nz:-1,a:{x:a,z:0},b:{x:b,z:0}}),whole=reclaimedWalkStations(walk(-700,700)),split=[];
for(let x=-700;x<700;x+=2)split.push(...reclaimedWalkStations(walk(x,x+2)));
const normalized=rows=>rows.map(r=>[r.id,Math.round(r.x*1e8),Math.round(r.z*1e8)]).sort((a,b)=>a[0].localeCompare(b[0]));
assert.deepEqual(normalized(whole),normalized(split),'road-cell/chunk subdivision preserves every patch station exactly');
assert.equal(new Set(split.map(r=>r.id)).size,split.length,'half-open station ownership emits no duplicate clumps');
const patches=Map.groupBy(whole,s=>s.patch),centres=[...patches.values()].map(p=>p.reduce((s,v)=>s+v.x,0)/p.length).sort((a,b)=>a-b),gaps=centres.slice(1).map((v,i)=>v-centres[i]);
assert([...patches.values()].every(p=>p.length>=2&&p.length<=3),'fewer coherent patches each contain two or three offset clumps');
assert(new Set([...patches.values()].map(p=>p.length)).size===2,'patches vary in clump count');
assert(Math.max(...gaps)-Math.min(...gaps)>8,'inter-patch spacing is visibly irregular');
assert([...patches.values()].every(p=>Math.max(...p.map(s=>s.x))-Math.min(...p.map(s=>s.x))<2),'clumps remain in coherent patches');
assert(whole.length<350,'grouping reduces density versus individual 1–2 m curb stations');
for(let length=1;length<=25;length+=.2){const p={lot:'entry-test',a:{x:0,z:0},b:{x:0,z:length},width:1.35},stations=reclaimedEntranceStations(p);assert(stations.length<=Math.max(0,Math.ceil((length-2.3)/1.35)));for(const s of stations){assert(s.z>=1.1&&s.z<=length-.75);assert(Math.abs(s.x)>=p.width/2+.09);}}
let bytes=0,maxTriangles=0,doorTests=0;
for(const lot of lots){
  const g=buildingReclamationGeometry(lot),again=buildingReclamationGeometry(lot);
  assert.deepEqual(g.attributes.position.array,again.attributes.position.array,'seed and stream reload preserve colony geometry');
  const p=g.attributes.position,n=g.attributes.normal;
  assert([...p.array,...n.array].every(Number.isFinite));
  assert([...g.attributes.uv.array].every(v=>v>=0&&v<=1),'branch photograph uses bounded full UV coordinates');
  assert(g.attributes.uv.array.includes(0)&&g.attributes.uv.array.includes(1),'folded cards retain the complete photographed twig');
  assert.equal(g.userData.reclaimedRoots.length,RECLAIM_LIMITS.colonies);
  assert(g.index.count/3<=1050,'bounded colony geometry per building');
  for(let i=0;i<n.count;i++)assert(Math.abs(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))-1)<1e-5,'no degenerate leaf or stem triangles');
  for(const entry of countyBuildingMassing(lot).frontages.filter(f=>f.baseY<.05)){
    for(let i=0;i<p.count;i++)if(p.getY(i)<2.4&&p.getZ(i)<entry.z-.01&&p.getZ(i)>entry.z-1.2){
      assert(Math.abs(p.getX(i)-entry.x)>.8,'climbing foliage does not block the actual door approach');doorTests++;
    }
  }
  assert(g.userData.reclaimedRoots.every(r=>r.position[1]===-.14),'roots embed into the existing graded foundation bed');
  maxTriangles=Math.max(maxTriangles,g.index.count/3);bytes=Math.max(bytes,Object.values(g.attributes).reduce((s,a)=>s+a.array.byteLength,0)+g.index.array.byteLength);
  counts.push(g.index.count/3);g.dispose();again.dispose();
}

// Real housing uses a different renderer/plan than county district masses.
// Include generated rows with multiple doors and narrow/offset detached bodies.
const housingKinds=new Set();let housingLots=0,housingDoorTests=0,maxRootWallOffset=0;
for(let seed=0;seed<12;seed++)for(const lot of createSettlementLots({id:'review-village',z:-3000},seed,()=>0,()=>10).filter(l=>l.housing)){
 const g=buildingReclamationGeometry(lot),p=g.attributes.position;housingLots++;housingKinds.add(lot.housing.kind);
 assert(g.index.count/3<=684,'housing clearance cannot add geometry');
 for(const root of g.userData.reclaimedRoots){
  const [x,,z]=root.position,offset=Math.min(...lot.housing.bodies.filter(b=>b.role==='residence'&&b.base===0).map(b=>{
   const dx=Math.abs(x-b.x),dz=Math.abs(z-b.z);
   return Math.hypot(Math.max(0,dx-b.w/2),Math.max(0,dz-b.d/2));
  }));
  maxRootWallOffset=Math.max(maxRootWallOffset,offset);assert(offset<=.151,'root attaches to actual occupied housing body, not outer lot width');
 }
 for(const entry of lot.housing.entrances)for(const direction of [-1,1]){
  const z=direction*lot.depth/2;
  for(let i=0;i<p.count;i++){
   const frontDistance=(p.getZ(i)-z)*direction;
   if(p.getY(i)>.0&&p.getY(i)<2.3&&frontDistance>-.01&&frontDistance<1.2){assert(Math.abs(p.getX(i)-entry)>.8,'all actual front and rear housing doors stay clear');housingDoorTests++;}
  }
 }
 if(seed===0&&lot.id==='review-village:lot:2'){
  assert.equal(lot.housing.kind,'row_houses');assert.equal(lot.housing.entrances.length,3);
  const mesh=new THREE.Mesh(g,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));mesh.updateMatrixWorld(true);
  for(const entry of lot.housing.entrances)for(const x of [-.5,0,.5])for(const y of [.25,.8,1.4,2.1]){
   const ray=new THREE.Raycaster(new THREE.Vector3(entry+x,y,-lot.depth/2-1.3),new THREE.Vector3(0,0,1),0,1.35);
   assert.equal(ray.intersectObject(mesh).length,0,'actual outer row-house door rays hit no new foliage');
  }
  mesh.material.dispose();
 }
 const again=buildingReclamationGeometry(lot);assert.deepEqual(g.attributes.position.array,again.attributes.position.array);g.dispose();again.dispose();
}
assert.equal(housingKinds.size,4,'detached, row houses, apartments and courtyard housing are exercised');
const unsupported=buildingReclamationGeometry({...lots[0],housing:{bodies:[],entrances:[]}});assert.equal(unsupported.index.count,0,'housing without a support body never falls back to a fictional full-width wall');unsupported.dispose();

const snow={value:0},wet={value:1},material=createReclaimedLeafMaterial(snow,wet),shader={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};
material.onBeforeCompile(shader);assert.equal(shader.uniforms.settledSnow,snow);assert.equal(shader.uniforms.reclaimWet,wet);assert(shader.fragmentShader.includes('normalize(vSettledNormal).y'),'snow only on upward faces');assert(!material.transparent);assert(material.depthWrite);assert.equal(material.alphaTest,.38);assert.equal(material.map,null,'material construction does not allocate another texture');
const borrowed=new THREE.Texture(),mockKit={reclaimedLeaves:material,textures:[]};let borrowedDisposals=0;borrowed.addEventListener('dispose',()=>borrowedDisposals++);
BuildingKit.prototype.bindReclaimedLeafTexture.call(mockKit,borrowed);assert.equal(material.map,borrowed,'reuse the existing botanical GPU texture');assert.equal(mockKit.textures.length,0,'borrowed texture ownership stays with Vegetation');
const sample=atlas.manifest.districtLots.find(l=>l.id==='mere-city:lot:10383'),ox=Math.floor((sample.x+32)/64)*64,oz=Math.floor((sample.z+32)/64)*64;
const m=()=>new THREE.MeshStandardMaterial(),world=Object.assign(Object.create(World.prototype),{county:atlas,seed:atlas.manifest.seedNumber,route:createCountyRoute(atlas),size:64,pavements:{concrete:m(),asphalt:m()},roadsideMetal:m(),roadsideLamp:m(),centerPaintMaterial:m(),buildingKit:{reclaimedLeaves:material,fadedRed:m()}}),group=new THREE.Group();
for(const step of buildCountyStreets(world,group,ox,oz)){}
const roots=group.userData.reclaimedStreetRoots||[];assert(roots.length>0&&roots.length<=RECLAIM_LIMITS.pathClumps);
const plan=countyStreetPlan(world,ox,oz),distance=(x,z,a,b)=>{const dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz)));return Math.hypot(x-a.x-dx*t,z-a.z-dz*t);};
for(const root of roots){const[x,,z]=root.position,wx=x+ox,wz=z+oz;
  for(const path of plan.paths)assert(distance(wx,wz,path.a,path.b)>=path.width/2-.05,'root never occupies the central entry corridor');
}
assert.equal(group.children.filter(m=>m.material===material).length,1,'all resident path weeds merge into one material draw');
for(const mesh of group.children)mesh.geometry.dispose();material.dispose();assert.equal(borrowedDisposals,0,'material retirement never disposes borrowed botanical texture');borrowed.dispose();
console.log(JSON.stringify({passed:true,lotSamples:lots.length,doorVertexTests:doorTests,housingLots,housingKinds:[...housingKinds],housingDoorTests,maxRootWallOffset,maxBuildingTriangles:maxTriangles,maxBuildingBufferBytes:bytes,streetClumps:roots.length,maxStreetClumps:RECLAIM_LIMITS.pathClumps,seamMaxCross,seamMaxAlong,patches:patches.size,patchClumps:whole.length,patchGapMetres:[Math.min(...gaps),Math.max(...gaps)],extraTextures:0,sharedMap:'already loaded oak:leaf',alphaTest:.38,extraMaterial:1,frameUpdates:0,shader:'template validated; real production capture still required'}));
