import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {sitePoint} from '../src/authored-sites.js';
import {sampleJourney} from '../src/authored-journeys.js';
import {sadHillLayout,sadHillGraveAt,sadHillExposedEarth,sadHillFootpath,sadHillRelief,sadHillFieldWeight,sadHillArenaCell} from '../src/sad-hill-layout.js';
import {createAuthoredDiscoveryRenderer} from '../src/authored-discovery-renderer.js';

const county=readAtlas(),world=Object.assign(Object.create(World.prototype),{seed:county.manifest.seedNumber,size:64,county,route:createCountyRoute(county)});
const ctx=new Proxy({},{get:(o,k)=>o[k]||(()=>{}),set:(o,k,v)=>(o[k]=v,true)});
globalThis.document={createElement:()=>({getContext:()=>ctx})};
const texture=new THREE.DataTexture(new Uint8Array([128,128,128,255]),1,1);
for(const name of ['stoneTexture','asphaltTexture','gravelTexture','rockTexture','sadStoneNormal','sadStoneRoughness','sadWoodColor','sadWoodNormal','sadWoodRoughness','botanicalSoilTexture','botanicalSoilNormal'])world[name]=texture;
world.surfaceUniforms={surfaceWetness:{value:.86},surfaceSnow:{value:0}};
const renderer=createAuthoredDiscoveryRenderer(world),report={passed:false,sites:[],terrain:{},mounds:{}};
try{
 const prepareStart=performance.now(),preparedKeeper=renderer.prepareKeeper(),preparationMs=performance.now()-prepareStart,preparedState=renderer.state;
 assert.equal(preparedState.builds,1,'loading preparation assembles exactly one keeper template');
 assert.equal(preparedState.cachedTemplates,1);assert.equal(preparedKeeper.root.parent,null,'preparation must not attach distant detail');
 assert.equal(renderer.prepareKeeper(),preparedKeeper,'repeat preparation returns the same final template');
 assert.equal(renderer.state.builds,preparedState.builds,'repeat preparation must not rebuild');
 const keeperPlan=world.authored().plan('keeper_pier');
 assert.equal(renderer.collidersFor(keeperPlan),preparedKeeper.root.userData.authoredColliders,'first physics lookup reuses prepared collision data');
 assert.equal(renderer.state.builds,preparedState.builds,'physics lookup must not rebuild');
 report.preparation={keeper:{preparationMs,builds:preparedState.builds,geometryBytes:preparedState.geometryBytes,instanceBytes:preparedState.instanceBytes}};
 for(const id of ['keeper_pier','sad_hill']){
  const plan=world.authored().plan(id),started=performance.now(),scene=renderer.build(plan),constructionMs=performance.now()-started;
  const repeated=renderer.build(plan),stats=scene.userData.authoredDiscovery;
  assert(stats.triangles<=plan.budget.triangles,`${id}: bounded triangles`);
  assert(stats.drawCalls<=plan.budget.drawCalls,`${id}: bounded draws`);
  assert(scene.userData.authoredColliders.length<=plan.budget.colliders);
  let instances=0,meshes=0;
  scene.traverse(o=>{assert(!o.isLight,'site templates use metadata in existing bounded light pools');if(o.isMesh){meshes++;for(const a of Object.values(o.geometry.attributes))for(const v of a.array)assert(Number.isFinite(v),`${id}: finite mesh attributes`);if(o.isInstancedMesh){instances+=o.count;for(const v of o.instanceMatrix.array)assert(Number.isFinite(v));}}});
  scene.children.forEach((o,i)=>{if(o.geometry)assert.equal(o.geometry,repeated.children[i].geometry,'revisits reuse geometry');});
  let roadProbes=0,worstSupport=0;
  for(const edge of plan.journey.edges)for(let distance=5;distance<edge.length-5;distance+=11){
   const q=sampleJourney(plan,edge.id,distance/edge.length),v=sitePoint(plan,q.x,q.z);
   // Underpass decks are validated by the full connected driving suite; here
   // the ground-route support and water contract remain authoritative.
   if(q.structure==='deck')continue;
   const error=Math.abs(world.groundHeightAt(v.x,v.z)-q.y);worstSupport=Math.max(worstSupport,error);roadProbes++;
   assert(error<.05,`${id}:${edge.id} road support ${error}`);
   assert(!world.waterAt(v.x,v.z),`${id}: safe itinerary stays out of reset water`);
  }
  if(id==='keeper_pier'){
   assert.equal(renderer.state.builds,preparedState.builds,'first placement must reuse the loading-screen template');
   assert.equal(renderer.state.geometryBytes,preparedState.geometryBytes,'first placement must not allocate new template geometry');
   scene.children.forEach((o,i)=>{if(o.geometry)assert.equal(o.geometry,preparedKeeper.root.children[i].geometry,'first placement shares the prepared geometry');});
   report.preparation.keeper.firstPlacementMs=constructionMs;
   const k=scene.userData.keeperPier;
   assert(k.piles>=24&&k.piles<=28,'finite paired support rhythm');
   assert(k.pileBottom<-plan.waterLayout.bedDepth,'piles penetrate the physical basin bed');
   assert.equal(k.shoreRocks,90);assert.equal(k.quayCues,2);assert.equal(k.newLightPools,0);
   const lights=scene.userData.practicalLights.filter(l=>l.kind==='quay');
   assert.equal(lights.length,2);assert(lights.every(l=>l.range<=36&&l.power<=520&&l.penumbra>=.9));
   const water=sitePoint(plan,35,20);assert(world.waterAt(water.x,water.z),'basin still contains physical reset water');
   const material=scene.children.find(o=>o.name==='Keeper quay storm-rock revetment').material;
   assert.equal(material.normalMap,texture);assert.equal(material.roughnessMap,texture);
   const shader={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};material.onBeforeCompile(shader);
   assert.equal(shader.uniforms.authoredWetness,world.surfaceUniforms.surfaceWetness);
   assert(shader.vertexShader.includes('instanceMatrix*quayVertex'),'tide wetting follows actual instanced rock elevation');
   assert(shader.fragmentShader.includes('vQuayPosition.y+quayStain'),'tide edge has irregular height, not a painted straight belt');
  }else{
   assert.equal(scene.userData.sadHill.graves,5000);assert.equal(scene.userData.sadHill.rings,33);
   assert.equal(scene.userData.sadHill.tribute.text,'ARCH STANTON');assert.equal(scene.userData.sadHill.tribute.date,'3 FEBRUARY 1862');
   assert(scene.userData.sadHill.footpathTriangles>200&&scene.userData.sadHill.footpathTriangles<300);
   assert.equal(scene.userData.lightSources.length,0,'historical cemetery remains unlit and empty');
   const paving=scene.children.find(o=>o.material?.userData.sadHillArenaMaterial)?.material;
   assert(paving?.normalMap&&paving?.roughnessMap,'limestone retains scanned PBR detail');
   assert.equal(paving.emissive.getHex(),0,'readability comes from a stone surface, not emission');
   const shader={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};paving.onBeforeCompile(shader);
   assert.equal(shader.uniforms.sadHillArenaWetness,world.surfaceUniforms.surfaceWetness,'arena responds to the existing real wetness state');
   const rimTufts=scene.userData.authoredPlants.filter(p=>Math.hypot(p.x,p.z)<17);
   assert(rimTufts.length>=2&&rimTufts.length<30,'a few small weeds retain broken rim encroachment');
   assert(rimTufts.every(p=>!sadHillArenaCell(p.x,p.z).stone),'authored rim weeds root only in actual missing limestone cells');
   report.arenaMaterial={...paving.userData.sadHillArenaMaterial,rimTufts:rimTufts.length,genericExclusion:'existing static placement predicate, shared worn boundary; no per-frame work'};
   for(let x=-145;x<=145;x+=.5){const p=sadHillFootpath(x,0);if(p.weight<.5)continue;const z=.24*Math.sin(x*.065);assert(!sadHillGraveAt(x,z,.12),'historic footpaths stay in gaps between grave rows');}
   const centre=sitePoint(plan,0,0);assert(Math.abs(world.groundHeightAt(centre.x,centre.z)-plan.y)<.03,'the arena retains its physical datum');
   // Original 9c3e639 fixed-county samples relative to its unchanged campus
   // datum. Keep a small reference here so clean-checkout tests need no artifact.
   const baseline=[{x:0,z:0,ground:0},{x:-100,z:80,ground:3.1037198113742477},{x:0,z:200,ground:6.507077235659082},{x:0,z:350,ground:19.714180518583646},{x:0,z:500,ground:76.31697458795341}];
   report.terrain.probes=baseline.map(s=>{const v=sitePoint(plan,s.x,s.z);return{x:s.x,z:s.z,before:s.ground,after:world.groundHeightAt(v.x,v.z)-plan.y};});
   const rear=report.terrain.probes.find(p=>p.x===0&&p.z===500);
   assert(rear.after<rear.before*.5,'the former high rear bowl rim becomes a low open valley');
  }
  report.sites.push({id,...stats,constructionMs,instances,meshes,roadProbes,worstSupport,colliders:scene.userData.authoredColliders.length,practicalFixtures:scene.userData.practicalLights.length});
  for(const instance of [scene,repeated])instance.traverse(o=>{if(o.isInstancedMesh)o.dispose();});
 }
 let exposed=0,closed=0;
 for(const grave of sadHillLayout().graves){
  if(!grave.exposed)continue;exposed++;assert(sadHillExposedEarth(grave,grave.x,grave.z));
  const angle=grave.angle,c=Math.cos(angle),s=Math.sin(angle);
  assert(!sadHillExposedEarth(grave,grave.x+c*grave.width,grave.z-s*grave.width),'earth stops inside an individual grave plot');
  closed+=sadHillExposedEarth(grave,grave.x+c*grave.width*.36,grave.z-s*grave.width*.36)?1:0;
 }
 report.mounds={exposed,irregularSamples:closed};assert(exposed>1000&&exposed<2500);
 // Regression for county-bank influence overriding a separately authored
 // carriageway: inspect the actual ground edge at every site, not just these
 // two landmarks. Decks remain separate from the terrain support contract.
 report.allApproaches={probes:0,sites:[]};
 for(const plan of world.authored().all()){
  let probes=0,worstSupport=0;
  for(const edge of plan.journey.edges)for(let d=5;d<edge.length-5;d+=17){
   const q=sampleJourney(plan,edge.id,d/edge.length);if(q.structure==='deck')continue;
   const v=sitePoint(plan,q.x,q.z),error=Math.abs(world.groundHeightAt(v.x,v.z)-q.y);
   assert(error<.05,`${plan.id}:${edge.id} road support ${error}`);
   assert(!world.waterAt(v.x,v.z),`${plan.id}:${edge.id} safe route enters reset water`);
   probes++;worstSupport=Math.max(worstSupport,error);
  }
  report.allApproaches.probes+=probes;report.allApproaches.sites.push({id:plan.id,probes,worstSupport});
 }
 assert.equal(sadHillRelief(0,0),0);
 assert(Math.abs(sadHillRelief(0,500))<4,'open longitudinal valley has no radial rise');
 assert(Math.abs(sadHillRelief(-350,0)-sadHillRelief(350,0))>3,'unequal natural valley shoulders');
 for(let t=0;t<Math.PI*2;t+=.02){const x=Math.cos(t)*500,z=Math.sin(t)*500;assert(Number.isFinite(sadHillRelief(x,z)));assert(sadHillFieldWeight(x,z)>=0&&sadHillFieldWeight(x,z)<=1);}
 report.passed=true;report.textureBytesAdded=0;report.additionalLightPools=0;
 fs.mkdirSync('artifacts/fidelity-execution-2026-11-04',{recursive:true});fs.writeFileSync('artifacts/fidelity-execution-2026-11-04/agent-10-tests.json',JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report));
}finally{renderer.dispose();texture.dispose();}
