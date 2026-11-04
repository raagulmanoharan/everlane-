import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import * as THREE from 'three';
import {World} from '../src/world.js';
import {AUTHORED_DISCOVERIES} from '../src/authored-discovery-plans.js';
import {createAuthoredDiscoveryRenderer} from '../src/authored-discovery-renderer.js';
import {collectLightFixtures} from '../src/light-fixtures.js';
import {createNightLighting,registerPracticalLights} from '../src/night-lighting.js';
import {redFillWeight} from '../src/campus-red-fill.js';

const context=new Proxy({}, {get:(o,k)=>o[k]||(()=>{}),set:(o,k,v)=>(o[k]=v,true)});
globalThis.document={createElement:()=>({getContext:()=>context,width:0,height:0})};
const texture=new THREE.DataTexture(new Uint8Array([128,128,128,255]),1,1);
const world=Object.assign(Object.create(World.prototype),{seed:42,size:64,stoneTexture:texture,asphaltTexture:texture,gravelTexture:texture,surfaceUniforms:{surfaceSnow:{value:0}}});
const renderer=createAuthoredDiscoveryRenderer(world),groups=new Map();
try{
 const baseTextures=renderer.state.sharedTextures;
 assert.equal(baseTextures,3,'print/map atlases and the shared water-ripple normal are prepared once');
 for(const spec of AUTHORED_DISCOVERIES){
  const group=renderer.build({...spec,x:0,y:0,z:0,angle:0});groups.set(spec.id,group);
  const zones=group.userData.redFillZones||[];
  assert.equal(zones.length,['north_observatory','relay_garden'].includes(spec.id)?1:0,'broad red fill belongs to exactly two authored sectors');
  for(const zone of zones){
   assert.equal(zone.fills.length,2,'two existing frontage slots represent the opposing panel areas');
   assert(zone.fills.every(fill=>fill.angle>1.2&&Math.abs(fill.position[1]-fill.target[1])<1),'horizontal broad panels illuminate both roof and floor');
   assert(zone.fills.every(fill=>fill.position[0]<spec.campus.hall.x-15||fill.position[0]>spec.campus.hall.x+15),'real panel fittings stay on structural wall columns outside the lane');
   assert.equal(redFillWeight(zone,new THREE.Vector3(...zone.center)),1);
   const center=new THREE.Vector3(...zone.center),edge=center.clone().add(new THREE.Vector3(zone.halfExtents[0]+zone.lateralFade/2,0,0));
   assert(redFillWeight(zone,edge)>0&&redFillWeight(zone,edge)<1,'room activation fades at the boundary');
   assert.equal(redFillWeight(zone,center.clone().add(new THREE.Vector3(spec.campus.hall.width/2+1,0,0))),0,'an observer outside a closed side wall cannot activate the red room');
   assert.equal(redFillWeight(zone,center.clone().add(new THREE.Vector3(0,zone.halfExtents[1]+zone.verticalFade+1,0))),0,'an observer above the roof cannot activate the red room');
   assert.equal(redFillWeight(zone,center.clone().sub(new THREE.Vector3(0,zone.halfExtents[1]+zone.verticalFade+1,0))),0,'a lower road cannot activate the room above');
  }
 }
 assert.equal(renderer.state.sharedTextures,baseTextures+1,'only the cemetery tribute adds a texture after shared preparation; red area panels add none');

 const streamed=new THREE.Group(),source=groups.get('north_observatory'),origin={id:'rotated-bay',x:300,y:37,z:-900,angle:Math.PI/2};
 registerPracticalLights(streamed,source,origin);
 const zone=streamed.userData.redFillZones[0],local=source.userData.redFillZones[0];
 assert(Math.abs(zone.center[0]-(origin.x+local.center[2]))<1e-9&&Math.abs(zone.center[2]-(origin.z-local.center[0]))<1e-9,'room bounds rotate with the campus');
 assert.equal(zone.center[1],origin.y+local.center[1],'raised sites retain their actual area-light height');
 assert.equal(zone.angle,origin.angle);assert(zone.fills.every(fill=>fill.position[1]===origin.y+9.2));
 assert.equal(redFillWeight(zone,new THREE.Vector3(...zone.center)),1);
 const rotatedEdge=new THREE.Vector3(zone.center[0],zone.center[1],zone.center[2]-zone.halfExtents[0]-zone.lateralFade/2);
 assert(redFillWeight(zone,rotatedEdge)>0&&redFillWeight(zone,rotatedEdge)<1,'fade uses the rotated OBB rather than a world-axis rectangle');
 const duplicate=new THREE.Group();registerPracticalLights(duplicate,source,origin);
 assert.deepEqual(duplicate.userData.redFillZones,streamed.userData.redFillZones,'streamed source identities are deterministic');

 // Areas are collected from independent site residency as well as normal
 // chunks, then reuse the existing two frontage lights inside the room.
 streamed.userData.buildings=[{id:'near-shop',type:'service',x:zone.center[0]+30,y:37,z:zone.center[2],width:12,depth:10,angle:0}];
 const residents=new Map([['north',{group:streamed}]]),w={chunks:new Map(),authoredSiteInstances:residents,streamRevision:0};
 assert.equal(collectLightFixtures(w).redFillZones.length,1);
 const scene=new THREE.Scene(),lighting=createNightLighting(scene,w),physical=scene.children.filter(o=>o.isLight),car=new THREE.Vector3(...zone.center);
 assert.equal(physical.length,12);assert(physical.every(light=>!light.castShadow));
 lighting.update(0,car,{daylight:0,mist:.8});
 assert.equal(lighting.state.areaFillActive,2,'the full room receives actual broad red fill');
 assert.equal(lighting.state.capacity,2);assert.equal(lighting.state.totalCapacity,12);assert.equal(lighting.state.shadowMaps,0);
 const fills=lighting.state.frontageSources.filter(source=>source.role==='area-fill');assert.equal(fills.length,2);
 assert(fills.every(fill=>fill.intensity>1&&fill.zoneId===zone.id),'red fill is strong throughout the authored interior sector');
 assert(physical.filter(light=>light.decay===0&&light.intensity>0).every(light=>light.color.r>light.color.g*8&&light.color.r>light.color.b*8),'the reused area sources are deep red, never blue or white');
 assert(THREE.ShaderChunk.lights_fragment_begin.includes('clearcoatSpecularDirect=practicalBounceClearcoat'),'area proxies retain the existing diffuse-only coat/specular protection');

 lighting.setEnabled(false);lighting.update(.21,car,{daylight:0});assert(physical.every(light=>light.intensity===0));
 lighting.setEnabled(true);lighting.update(.21,car,{daylight:0});assert.equal(lighting.state.areaFillActive,2);
 car.copy(rotatedEdge);lighting.update(.21,car,{daylight:0});
 assert(lighting.state.frontageSources.filter(s=>s.role==='area-fill').every(fill=>fill.intensity>0&&fill.intensity<fills[0].intensity),'entering/leaving the red zone changes light smoothly');
 const midIntensity=lighting.state.frontageSources[0].intensity;
 car.z-=.2;lighting.update(.01,car,{daylight:0});
 assert(lighting.state.frontageSources[0].intensity<midIntensity,'room fade updates every frame between cached fixture-ranking refreshes');
 car.set(zone.center[0],zone.center[1]+40,zone.center[2]);lighting.update(.21,car,{daylight:0});assert.equal(lighting.state.areaFillActive,0);
 car.set(zone.center[0],zone.center[1],zone.center[2]+100);lighting.update(.21,car,{daylight:0});assert.equal(lighting.state.areaFillActive,0);
 assert(lighting.state.frontageSources.every(s=>s.role!=='area-fill'),'ordinary frontage/bounce selection returns outside the room');
 assert.deepEqual(scene.children.filter(o=>o.isLight),physical,'moving between sectors never allocates a new physical light');
 car.fromArray(zone.center);lighting.update(.21,car,{daylight:0});residents.clear();w.streamRevision++;
 lighting.update(.01,car,{daylight:0});assert.equal(lighting.state.areaFillActive,0);assert(physical.every(light=>light.intensity===0),'eviction immediately removes the room fill');
 assert.equal(collectLightFixtures(w).redFillZones.length,0);lighting.dispose();assert.equal(scene.children.length,0);
 const report={passed:true,sectors:2,sourcesPerSector:2,physicalLightCount:12,checks:['room rotation and elevation','bounded horizontal and vertical fade','deep red diffuse-only physical sources','independent authored-site collection','disable and eviction','stable source identity','no extra textures, shadows or light objects']};
 mkdirSync('artifacts',{recursive:true});writeFileSync('artifacts/campus-red-fill.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}finally{renderer.dispose();texture.dispose();}
