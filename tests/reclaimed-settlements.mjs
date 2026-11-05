import assert from 'node:assert/strict';
import * as THREE from 'three';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {buildingReclamationGeometry,createReclaimedLeafMaterial,RECLAIM_LIMITS,RECLAIM_FOOTPRINT,getReclaimedSoilOutline,appendReclaimedSoil,createReclaimedSurfaceSampler,ReclaimedGeometry,appendPathWeeds,reclaimedWalkStations,reclaimedEntranceStations} from '../src/reclaimed-settlements.js';
import {countyBuildingMassing} from '../src/county-building-massing.js';
import {buildCountyStreets} from '../src/county-streets.js';
import {countyStreetPlan} from '../src/county-street-plan.js';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {BuildingKit} from '../src/buildings.js';
import {createSettlementLots} from '../src/settlements.js';

// A closed cupped leaf needs outward winding on both surfaces. DoubleSide can
// hide an inverted mesh visually, but its shadow caster then self-occludes.
for(let form=0;form<3;form++){
 const out=new ReclaimedGeometry();out.leaf([0,0,0],[1,0,0],[0,1,0],[0,0,1],.1,[1,.8,.5],form);
 const g=out.geometry(),n=g.attributes.normal,c=g.attributes.color;
 for(let i=0;i<n.count;i++)assert(c.getX(i)>.9?n.getZ(i)>.55:n.getZ(i)<-.55,'front and underside leaf normals face away from the closed volume');
 assert(g.attributes.position.count<out.positions.length/3,'leaf vertices are truly indexed/shared for smooth cups');g.dispose();
}

const atlas=readAtlas(),lots=atlas.manifest.districtLots.filter((_,i)=>i%231===0),counts=[];
let seamMaxCross=0,seamMaxAlong=0;
for(let i=0;i<120;i++){
 const a=i*.37,tx=Math.cos(a),tz=Math.sin(a),patch=new ReclaimedGeometry();appendPathWeeds(patch,0,0,0,'footprint:'+i,[tx,tz]);
 for(let n=0;n<patch.positions.length;n+=3){const x=patch.positions[n],z=patch.positions[n+2];seamMaxCross=Math.max(seamMaxCross,Math.abs(-tz*x+tx*z));seamMaxAlong=Math.max(seamMaxAlong,Math.abs(tx*x+tz*z));}
}
assert(seamMaxCross<=RECLAIM_FOOTPRINT.cross,'seam growth leaves the path centre usable');assert(seamMaxAlong<=RECLAIM_FOOTPRINT.along,'clumps fit within the reserved endpoint clearance');
// Patch placement must remain coherent across short road cells and chunk
// boundaries: cell subdivision must never restart a tidy regularly planted row.
const walk=(a,b)=>({road:'patch-review-road',side:1,width:2.8,nx:0,nz:-1,a:{x:a,z:0},b:{x:b,z:0}}),whole=reclaimedWalkStations(walk(-700,700)),split=[];
for(let x=-700;x<700;x+=2)split.push(...reclaimedWalkStations(walk(x,x+2)));
const normalized=rows=>rows.map(r=>[r.id,Math.round(r.x*1e8),Math.round(r.z*1e8)]).sort((a,b)=>a[0].localeCompare(b[0]));
assert.deepEqual(normalized(whole),normalized(split),'road-cell/chunk subdivision preserves every patch station exactly');
assert.equal(new Set(split.map(r=>r.id)).size,split.length,'half-open station ownership emits no duplicate clumps');
const patches=Map.groupBy(whole,s=>s.patch),centres=[...patches.values()].map(p=>p.reduce((s,v)=>s+v.x,0)/p.length).sort((a,b)=>a-b),gaps=centres.slice(1).map((v,i)=>v-centres[i]);
assert([...patches.values()].every(p=>p.length>=1&&p.length<=2),'rare outer-edge patches contain one or two plants');
assert(new Set([...patches.values()].map(p=>p.length)).size===2,'patches vary in clump count');
assert(Math.max(...gaps)-Math.min(...gaps)>8,'inter-patch spacing is visibly irregular');
assert([...patches.values()].every(p=>Math.max(...p.map(s=>s.x))-Math.min(...p.map(s=>s.x))<2),'clumps remain in coherent patches');
assert(whole.length<=80,'plant count is less than half of the former 191 clumps on this same 1400 m edge');
assert(whole.every(s=>s.curb===false),'no decorative plants on clean inner curb/asphalt edge');
for(let length=1;length<=25;length+=.2){const p={lot:'entry-test',a:{x:0,z:0},b:{x:0,z:length},width:1.35},stations=reclaimedEntranceStations(p);assert(stations.length<=Math.max(0,Math.ceil((length-2.3)/1.35)));for(const s of stations){assert(s.z>=1.6&&s.z<=length-1.6);assert(Math.abs(s.x)>=p.width/2+.09);}}
let bytes=0,maxTriangles=0,doorTests=0,colonizedLots=0;
const plantForms=new Set(),patchTriangleCounts=[],allRooted=[];
for(let seed=0;seed<180;seed++){
 const out=new ReclaimedGeometry();appendPathWeeds(out,0,0,0,'volume:'+seed);const g=out.geometry(),p=g.attributes.position,part=g.attributes.reclaimSurface;
 plantForms.add(out.roots[0].form);patchTriangleCounts.push(g.index.count/3);
 const leafPositions=[];for(let i=0;i<p.count;i++)if(part.getX(i)===0)leafPositions.push([p.getX(i),p.getY(i),p.getZ(i)]);
 assert(leafPositions.length>0);for(let axis=0;axis<3;axis++)assert(Math.max(...leafPositions.map(p=>p[axis]))-Math.min(...leafPositions.map(p=>p[axis]))>.035,'whole plant occupies 3D space on all axes');
 const soil=out.roots[0].soil;assert.equal(soil,out.soils[0]);
 for(let i=0;i<p.count;i++)if(part.getX(i)===1&&p.getY(i)<.024){assert(Math.abs(p.getX(i))<soil.radiusX&&Math.abs(p.getZ(i))<soil.radiusZ,'woody stem emerges within supporting soil');}
 assert(g.index.count/3<=700,'physical leaves, soil and closed stones share a bounded patch mesh');
 assert(!g.attributes.position.array.some(v=>!Number.isFinite(v)));
 allRooted.push(out.roots[0]);g.dispose();
}
assert.equal(plantForms.size,3,'three physically different leaf/branch forms exercised');
for(const lot of lots){
  const g=buildingReclamationGeometry(lot),again=buildingReclamationGeometry(lot);
  assert.deepEqual(g.attributes.position.array,again.attributes.position.array,'seed and stream reload preserve colony geometry');
  const p=g.attributes.position,n=g.attributes.normal;
  assert([...p.array,...n.array].every(Number.isFinite));
  assert([...g.attributes.uv.array].every(v=>v>=0&&v<=1),'branch photograph uses bounded full UV coordinates');
  assert(g.userData.reclaimedRoots.length<=RECLAIM_LIMITS.colonies);
  if(g.index.count)colonizedLots++;
  assert(g.index.count/3<=1450,'bounded physical colony geometry per building');
  for(let i=0;i<n.count;i++)assert(Math.abs(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))-1)<1e-5,'no degenerate leaf or stem triangles');
  for(const entry of countyBuildingMassing(lot).frontages.filter(f=>f.baseY<.05)){
    for(let i=0;i<p.count;i++)if(p.getY(i)<2.4&&p.getZ(i)<entry.z-.01&&p.getZ(i)>entry.z-1.2){
      assert(Math.abs(p.getX(i)-entry.x)>.8,'climbing foliage does not block the actual door approach');doorTests++;
    }
  }
  assert(g.userData.reclaimedRoots.every(r=>Math.abs(r.position[1]+.106)<1e-9&&r.soil),'pure geometry fallback roots attach to graded local soil at -.12 plus14mm');
  maxTriangles=Math.max(maxTriangles,g.index.count/3);bytes=Math.max(bytes,Object.values(g.attributes).reduce((s,a)=>s+a.array.byteLength,0)+g.index.array.byteLength);
  counts.push(g.index.count/3);g.dispose();again.dispose();
}
assert(colonizedLots/lots.length>.15&&colonizedLots/lots.length<.40,'most facades remain free of repeated ivy');

// Real housing uses a different renderer/plan than county district masses.
// Include generated rows with multiple doors and narrow/offset detached bodies.
const housingKinds=new Set();let housingLots=0,housingDoorTests=0,maxRootWallOffset=0;
for(let seed=0;seed<12;seed++)for(const lot of createSettlementLots({id:'review-village',z:-3000},seed,()=>0,()=>10).filter(l=>l.housing)){
 const g=buildingReclamationGeometry(lot),p=g.attributes.position;housingLots++;housingKinds.add(lot.housing.kind);
 assert(g.index.count/3<=1450,'housing uses the same bounded sparse physical colony');
 for(const root of g.userData.reclaimedRoots){
  const [x,,z]=root.position,offset=Math.min(...lot.housing.bodies.filter(b=>b.role==='residence'&&b.base===0).map(b=>{
   const dx=Math.abs(x-b.x),dz=Math.abs(z-b.z);
   return Math.hypot(Math.max(0,dx-b.w/2),Math.max(0,dz-b.d/2));
  }));
  maxRootWallOffset=Math.max(maxRootWallOffset,offset);assert(offset<=.281,'root attaches to actual occupied housing body, not outer lot width');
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
material.onBeforeCompile(shader);
assert(shader.fragmentShader.includes('getHemisphereLightIrradiance(hemisphereLights[i],-geometryNormal)'),'thin-leaf transmission samples actual opposite-face hemisphere light');
assert(shader.fragmentShader.includes('iblIrradiance*1.94'),'leaf IBL response matches native foliage while soil retains its own response');
assert(shader.fragmentShader.includes('getIBLIrradiance(-geometryNormal)'),'leaf undersides sample actual opposite-normal PMREM skylight');
assert(shader.fragmentShader.includes('max(vec3(0.),reclaimOppositeEnvironment-iblIrradiance)'),'transmission fills only the darker-face irradiance difference, preserving already-lit upper faces');
assert(shader.fragmentShader.includes('if(reclaimLeaf>.5)'),'extra environment sampling runs only for leaf fragments');
assert(shader.fragmentShader.includes('diffuseColor.rgb*reclaimLeaf*(1.-settled)*RECIPROCAL_PI'),'transmission is foliage-only and snow attenuated');
assert(!shader.fragmentShader.includes('totalEmissiveRadiance='),'no emissive night floor added');
assert(shader.fragmentShader.includes('reclaimNoise(vReclaimLocal.xz*21.')&&!shader.fragmentShader.includes('sin(vReclaimLocal.x*17.'),'soil has nonperiodic value-noise breakup, not sine bands');
assert(material.customProgramCacheKey().includes('v7'),'new lighting shader gets a unique cache key');
assert.equal(material.defines.MATERIAL_RELIEF,1,'generic hard-surface patina does not override leaf microstructure');
assert.equal(shader.uniforms.settledSnow,snow);assert.equal(shader.uniforms.reclaimWet,wet);assert(shader.fragmentShader.includes('normalize(vSettledNormal).y'),'snow only on upward faces');assert(!material.transparent);assert(material.depthWrite);assert.equal(material.alphaTest,0);assert.equal(material.map,null,'material construction does not allocate another texture');
const borrowed=new THREE.Texture(),mockKit={reclaimedLeaves:material,textures:[]};let borrowedDisposals=0;borrowed.addEventListener('dispose',()=>borrowedDisposals++);
BuildingKit.prototype.bindReclaimedLeafTexture.call(mockKit,borrowed);assert.equal(material.map,null,'physical individual leaves never carry a whole branch photograph');assert.equal(mockKit.textures.length,0,'borrowed texture ownership stays with Vegetation');
const sample=atlas.manifest.districtLots.find(l=>l.id==='mere-city:lot:10383'),ox=Math.floor((sample.x+32)/64)*64-128,oz=Math.floor((sample.z+32)/64)*64;
const m=()=>new THREE.MeshStandardMaterial(),world=Object.assign(Object.create(World.prototype),{county:atlas,seed:atlas.manifest.seedNumber,route:createCountyRoute(atlas),size:64,pavements:{concrete:m(),asphalt:m()},roadsideMetal:m(),roadsideLamp:m(),centerPaintMaterial:m(),buildingKit:{reclaimedLeaves:material,fadedRed:m()}}),group=new THREE.Group();
const surfaceAt=createReclaimedSurfaceSampler(world),reportedLot=atlas.manifest.districtLots.find(l=>l.id==='mere-city:lot:12815'),grounded=buildingReclamationGeometry(reportedLot,surfaceAt);
assert.equal(grounded.userData.reclaimedRoots.length,1,'reported floating root must remain present after actual soil anchoring');
let actualGroundVertices=0,acceptedWallRoots=0,rejectedPavedRoots=0,minSoilOffset=Infinity,maxSoilOffset=-Infinity;
for(const lot of [...lots,reportedLot]){
 const fallback=buildingReclamationGeometry(lot),g=buildingReclamationGeometry(lot,surfaceAt),c=Math.cos(lot.angle||0),s=Math.sin(lot.angle||0),p=g.attributes.position,part=g.attributes.reclaimSurface;
 if(fallback.userData.reclaimedRoots.length&&!g.userData.reclaimedRoots.length)rejectedPavedRoots++;
 for(const root of g.userData.reclaimedRoots){const wx=lot.x+root.position[0]*c+root.position[2]*s,wz=lot.z-root.position[0]*s+root.position[2]*c;assert(Math.abs(root.position[1]+lot.y-world.groundHeightAt(wx,wz)-.014)<1e-8,'actual root attaches to sampled terrain, not guessed lot datum');acceptedWallRoots++;}
 for(let i=0;i<p.count;i++)if(part.getX(i)===2){
  const wx=lot.x+p.getX(i)*c+p.getZ(i)*s,wz=lot.z-p.getX(i)*s+p.getZ(i)*c,offset=lot.y+p.getY(i)-world.groundHeightAt(wx,wz);
  assert(offset>=-.0121&&offset<=.0281,'every physical soil vertex follows visible terrain within -12 to+28mm');
  assert(Number.isFinite(surfaceAt(lot,p.getX(i),p.getZ(i))),'entire soil footprint stays outside driving asphalt and concrete');
  minSoilOffset=Math.min(minSoilOffset,offset);maxSoilOffset=Math.max(maxSoilOffset,offset);actualGroundVertices++;
 }
 fallback.dispose();g.dispose();
}
assert(acceptedWallRoots>15&&rejectedPavedRoots>0&&actualGroundVertices>1000,'real sloped county foundations and paved rejection both exercised');
const root=grounded.userData.reclaimedRoots[0],c=Math.cos(reportedLot.angle),s=Math.sin(reportedLot.angle),rx=reportedLot.x+root.position[0]*c+root.position[2]*s,rz=reportedLot.z-root.position[0]*s+root.position[2]*c;
assert(Math.hypot(rx+8123.319743184116,rz+21027.178422623663)<1e-6,'exact R1 floating patch regression location');
const reportedContact={rootWorldY:root.position[1]+reportedLot.y,terrainWorldY:world.groundHeightAt(rx,rz),previousFloatingRimGapMetres:.19815228217};grounded.dispose();
const blocked=buildingReclamationGeometry(reportedLot,()=>null);assert.equal(blocked.index.count,0,'unavailable or paved support suppresses both plant and dirt badge');blocked.dispose();
for(const step of buildCountyStreets(world,group,ox,oz)){}
const roots=group.userData.reclaimedStreetRoots||[];assert(roots.length>0&&roots.length<=RECLAIM_LIMITS.pathClumps);
const plan=countyStreetPlan(world,ox,oz),distance=(x,z,a,b)=>{const dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz)));return Math.hypot(x-a.x-dx*t,z-a.z-dz*t);};
for(const root of roots){const[x,,z]=root.position,wx=x+ox,wz=z+oz;
  for(const path of plan.paths)assert(distance(wx,wz,path.a,path.b)>=path.width/2-.05,'root never occupies the central entry corridor');
}
assert.equal(group.children.filter(m=>m.material===material).length,1,'all rooted path plants, stones and soil merge into one opaque material draw');
const plantMesh=group.children.find(m=>m.material===material);assert.equal(plantMesh.geometry.userData.reclaimedRoots,roots,'QA metadata survives merged street batches');
const pp=plantMesh.geometry.attributes.position;let asphaltClearanceChecks=0;
for(let i=0;i<pp.count;i+=3)for(const q of atlas.candidates(pp.getX(i)+ox,pp.getZ(i)+oz))if(q.structure!=='deck'){assert(q.distance>=q.width/2+.10,'entire actual mesh stays off driving asphalt');asphaltClearanceChecks++;}
const pockets=group.userData.reclaimedPavementPockets;assert(pockets.length<=roots.length);
const concreteMesh=group.children.find(m=>m.material===world.pavements.concrete);concreteMesh.updateMatrixWorld(true);
for(const pocket of pockets){const x=pocket.outline.reduce((n,p)=>n+p[0],0)/pocket.outline.length,z=pocket.outline.reduce((n,p)=>n+p[2],0)/pocket.outline.length;const ray=new THREE.Raycaster(new THREE.Vector3(x-ox,world.groundHeightAt(x,z)+1,z-oz),new THREE.Vector3(0,-1,0),0,2);assert.equal(ray.intersectObject(concreteMesh).length,0,'actual concrete triangles are cut out beneath the dirt root pocket');}
assert(pockets.length>0,'at least one actual pavement soil opening checked');
let pocketSamples=0;
const contains=(poly,x,z)=>{let hit=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a[2]>z)!==(b[2]>z)&&x<(b[0]-a[0])*(z-a[2])/(b[2]-a[2])+a[0])hit=!hit;}return hit;};
for(const pocket of pockets){
 const center=pocket.outline.reduce((c,p)=>[c[0]+p[0]/pocket.outline.length,c[1]+p[2]/pocket.outline.length],[0,0]);
 for(const edge of pocket.outline){const x=center[0]+(edge[0]-center[0])*.72,z=center[1]+(edge[2]-center[1])*.72;
  if(!plan.walks.some(w=>w.polygons.some(poly=>contains(poly,x,z))))continue;
  const ray=new THREE.Raycaster(new THREE.Vector3(x-ox,world.groundHeightAt(x,z)+1,z-oz),new THREE.Vector3(0,-1,0),0,2);
  assert.equal(ray.intersectObject(concreteMesh).length,0,'soil opening remains cut across adjacent short paving cells, not just at root centre');pocketSamples++;
 }
}
assert(pocketSamples>=6);
const againStreet=new THREE.Group();for(const _ of buildCountyStreets(world,againStreet,ox,oz)){}
assert.deepEqual(againStreet.userData.reclaimedStreetRoots,roots,'streamed tile rebuild preserves every plant, support and root');
for(const mesh of againStreet.children)mesh.geometry.dispose();

for(const mesh of group.children)mesh.geometry.dispose();material.dispose();assert.equal(borrowedDisposals,0,'material retirement never disposes borrowed botanical texture');borrowed.dispose();
console.log(JSON.stringify({passed:true,actualGroundVertices,acceptedWallRoots,rejectedPavedRoots,minSoilOffset,maxSoilOffset,reportedContact,lotSamples:lots.length,doorVertexTests:doorTests,housingLots,housingKinds:[...housingKinds],housingDoorTests,maxRootWallOffset,maxBuildingTriangles:maxTriangles,maxBuildingBufferBytes:bytes,streetClumps:roots.length,pocketSamples,maxStreetClumps:RECLAIM_LIMITS.pathClumps,seamMaxCross,seamMaxAlong,patches:patches.size,patchClumps:whole.length,patchGapMetres:[Math.min(...gaps),Math.max(...gaps)],extraTextures:0,sharedMap:'none: true individual leaf meshes',alphaTest:0,plantForms:[...plantForms],colonizedLots,patchTriangleCounts:[Math.min(...patchTriangleCounts),Math.max(...patchTriangleCounts)],extraMaterial:1,frameUpdates:0,shader:'template validated; real production capture still required'}));
