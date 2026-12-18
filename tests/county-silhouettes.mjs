import assert from 'node:assert/strict';
import {materialNodes,nodeTextures} from './helpers/node-graph.mjs';
import * as THREE from 'three';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {COUNTY_SILHOUETTES,countyProxyOwner,countyProxyTiles,createCountySilhouettes} from '../src/county-silhouettes.js';
import {countyBuildingMassing} from '../src/county-building-massing.js';
import {installHeightFog} from '../src/atmosphere.js';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';

const sourceMaterials=[];
const material=name=>{const m=new THREE.MeshStandardMaterial({color:0x626971});m.name=name;sourceMaterials.push(m);return m;};
function world(county){
  return {county,scene:new THREE.Scene(),nearCoverage:new THREE.DataTexture(new Uint8Array(11*11*4),11,11),nearCoverageOrigin:new THREE.Vector2(-5,-5),gridSize:11,
    pavements:{asphalt:material('asphalt'),concrete:material('concrete')},journeyGravel:material('gravel'),
    buildingKit:{townWalls:[material('brick'),material('stone'),material('render')],houseColors:[material('village')],limewash:material('limewash'),roof:material('roof')},
    groundHeightAt:(x,z)=>county.terrainAt?.(x,z)||0};
}
const lot={id:'boundary-building',x:31,y:10,z:0,width:80,depth:24,height:32,angle:.31,fogTown:true,architectureFamily:'stepped',facadeTone:0};
const deck={id:'crossing',center:{x:200,y:20,z:28},width:20,structure:'deck',deckThickness:1.2,county:true,points:[[190,20,0],[210,20,0],[190,20,56],[210,20,56]],rails:[true,true]};
const ground={id:'village-street',edge:'village-street',center:{x:0,y:10,z:0},width:8,structure:'ground',surface:'gravel',county:true,points:[[-4,10,-20],[4,10,-20],[-4,10,20],[4,10,20]]};
const pier={x:200,y:9.4,z:28,height:18.8,halfExtents:[1,9.4,1],rotationY:0,cap:{x:200,y:18.2,z:28,halfExtents:[9.5,.5,1.1]}};
let queries=0;
const near=(x,z,r,p)=>Math.abs(p.x-x)<=r+12&&Math.abs(p.z-z)<=r+12;
const county={
  // Reading the full manifest in a render update is not a local spatial query.
  manifest:{get roads(){throw Error('proxy must not scan the whole county');}},
  cellsNear(x,z,r,owned,options){queries++;assert(r<=152);assert.equal(options.profiled,false);return [...(near(x,z,r,deck.center)?[deck]:[]),...(!options.decksOnly&&near(x,z,r,ground.center)?[ground]:[])];},
  supportsNear(x,z,r){assert(r<=152);return near(x,z,r,pier)?[pier]:[];},
  districts:{within(x,z,r){assert(r<=128);return near(x,z,r,lot)?[lot]:[];}}
};
const w=world(county),proxy=createCountySilhouettes(w);
const sourceReleased=new Set();sourceMaterials.forEach(m=>m.addEventListener('dispose',()=>sourceReleased.add(m)));
try{
  proxy.update({x:0,z:0},true);
  assert.equal(proxy.state.buildings,1);assert.equal(proxy.state.roads,2);assert.equal(proxy.state.groundRoads,1);assert.equal(proxy.state.supports,1);
  assert.equal(w.scene.children.length,1);assert(proxy.state.cacheTiles<=225);assert(queries<=225);
  const group=w.scene.children[0],wall=group.children.find(m=>m.material.name.includes('brick'));
  assert(wall,'shared massing wall material represented');
  assert.equal(wall.material.map,w.buildingKit.townWalls[0].map,'proxy never creates private texture copies');
  const geometry=wall.geometry,positions=geometry.attributes.position,owners=geometry.attributes.proxyOwner;
  assert.equal(positions.count,owners.count);
  assert(positions.array.every(Number.isFinite));
  for(let i=0;i<owners.count;i++)assert.deepEqual([owners.getX(i),owners.getY(i)],[0,0],'a lot straddling tiles retains its one detailed owner');
  assert([...positions.array].some((v,i)=>i%3===0&&v>32),'fixture actually crosses the owner boundary');
  const expected=new THREE.Box3(),co=Math.cos(lot.angle),si=Math.sin(lot.angle);
  for(const m of countyBuildingMassing(lot).masses)for(const sx of [-1,1])for(const sy of [-1,1])for(const sz of [-1,1]){
    const x=m.x+sx*m.w/2,z=m.z+sz*m.d/2;
    expected.expandByPoint(new THREE.Vector3(lot.x+co*x+si*z,lot.y+m.y+sy*m.h/2,lot.z-si*x+co*z));
  }
  assert(geometry.boundingBox.min.distanceTo(expected.min)<.0001&&geometry.boundingBox.max.distanceTo(expected.max)<.0001,'occupied near masses and proxy envelope agree, including setbacks');
  const road=group.children.find(m=>m.material.name.includes('asphalt'));
  assert.equal(road.geometry.boundingBox.min.y,20);assert.equal(road.geometry.boundingBox.max.y,20);
  const villageRoad=group.children.find(m=>m.material.name.includes('gravel'));
  assert(villageRoad?.material.userData.countyRoadFallback,'near village has a pavement fallback before detailed terrain');
  assert.equal(villageRoad.geometry.boundingBox.min.y,10);assert.equal(villageRoad.geometry.boundingBox.max.y,10);
  assert.equal(villageRoad.geometry.attributes.trackDistance.count,villageRoad.geometry.attributes.position.count,'unpaved fallback keeps the real track shader inputs');
  assert.equal(villageRoad.geometry.attributes.surfaceRoad.count,villageRoad.geometry.attributes.position.count);
  assert(nodeTextures(villageRoad.material).has(w.nearCoverage),'fallback hides with its exact detailed owner');
  const concrete=group.children.find(m=>m.material.name.includes('concrete'));
  assert(concrete.geometry.boundingBox.min.y<=.0001,'piers meet the exact shared ground envelope');
  assert(concrete.geometry.boundingBox.max.y>21,'continuous real parapets survive detail range');

  const nodes=materialNodes(wall.material);
  assert(nodeTextures(wall.material).has(w.nearCoverage),'native mask borrows exact published coverage texture');
  assert(nodes.some(n=>n.object?.value===w.nearCoverageOrigin),'coverage origin remains a live reference');
  assert(nodes.some(n=>n.getAttributeName?.()==='proxyOwner'),'handoff uses primitive owner data');
  assert(wall.material.maskNode?.isNode&&wall.material.opacityNode?.isNode);
  const stockFog=THREE.ShaderChunk.fog_fragment;
  const atmosphere=new THREE.Scene();atmosphere.fog=new THREE.FogExp2(0x5b6873,.008);installHeightFog(atmosphere);assert(atmosphere.fogNode?.isNode);assert.equal(THREE.ShaderChunk.fog_fragment,stockFog,'native atmosphere cannot mutate global GLSL');

  // Deterministic small work slices test the publication transaction rather
  // than an elapsed-time threshold that would flake under shared CI load.
  const realClock=globalThis.performance;let clock=0,disposedOld=0;
  group.children.forEach(m=>m.geometry.addEventListener('dispose',()=>disposedOld++));
  try{
    globalThis.performance={now:()=>clock+=.3};
    proxy.update({x:128,z:0});assert(proxy.state.pending);assert.equal(w.scene.children[0],group,'old complete reserve survives while its replacement is building');
    let turns=0;while(proxy.state.pending&&turns++<5000)proxy.update({x:128,z:0});
    assert(turns<5000);assert.equal(proxy.state.builds,2);assert.equal(disposedOld,group.children.length);
    assert(proxy.state.reusedTiles>150,'moving one cell reuses most immutable geometry records');
    assert(proxy.state.builtTiles<25,'ordinary travel cannot regenerate the whole city reserve');
    assert.equal(w.scene.children.length,1);

    // Cancel after a replacement allocates attributes: all unpublished
    // geometry must release, while current visible geometry stays resident.
    const allocated=[],oldSet=THREE.BufferGeometry.prototype.setAttribute;
    THREE.BufferGeometry.prototype.setAttribute=function(name,a){if(name==='position'){let releases=0;this.addEventListener('dispose',()=>releases++);allocated.push({geometry:this,get releases(){return releases;}});}return oldSet.call(this,name,a);};
    try{
      turns=0;do{proxy.update({x:256,z:0});}while(!allocated.length&&turns++<5000);
      assert(allocated.length>0&&proxy.state.pending,'test reaches a partially allocated replacement');
      proxy.update({x:20000,z:20000});assert.equal(allocated[0].releases,1,'cancelling an uncommitted replacement releases partial geometry');
      assert(proxy.state.cacheTiles<=225,'teleports cannot retain old tile caches');
      proxy.update({x:20000,z:20000},true);assert.equal(proxy.state.buildings,0);assert.equal(proxy.state.roads,0);assert.equal(w.scene.children.length,1);
    }finally{THREE.BufferGeometry.prototype.setAttribute=oldSet;}
  }finally{globalThis.performance=realClock;}
  const finalMaterials=w.scene.children.flatMap(g=>g.children.map(m=>m.material));
  proxy.dispose();assert.equal(w.scene.children.length,0);assert.equal(proxy.state.cacheTiles,0);assert.equal(proxy.state.materialCount,0);assert.equal(proxy.state.enabled,false);assert.equal(proxy.state.bytes,0);
  assert.equal(sourceReleased.size,0,'proxy disposal must preserve source building/road materials');
  assert(finalMaterials.every(m=>!sourceMaterials.includes(m)));
}finally{proxy.dispose();w.nearCoverage.dispose();}

for(const [x,z]of [[0,0],[1,1],[-31,-33],[50000,-60000]]){
  const tiles=countyProxyTiles(x,z);assert(tiles.length<=225);assert.equal(new Set(tiles.map(t=>`${t.ix},${t.iz}`)).size,tiles.length);
  assert(tiles.every(t=>Math.hypot(t.x-x,t.z-z)<COUNTY_SILHOUETTES.radius+Math.SQRT2*128+.001));
  assert(tiles.filter(t=>t.ground).length<=36,'near road reserve cannot expand to the whole horizon');
}
assert.deepEqual(countyProxyOwner(-32,-32),[0,0]);assert.deepEqual(countyProxyOwner(-32.01,32),[-1,1]);

// Representative actual city and viaduct data. These assert real residency and
// geometry budgets; timing is reported as CPU evidence, never desktop FPS.
const atlas=readAtlas(),actual=world(atlas),terrainWorld=Object.assign(Object.create(World.prototype),{county:atlas,seed:atlas.manifest.seedNumber,size:64,route:createCountyRoute(atlas)});
// Actual World.ready prepares the authored site plans before streaming starts.
terrainWorld.authored().all();
actual.groundHeightAt=(x,z)=>terrainWorld.groundHeightAt(x,z);
const reserve=createCountySilhouettes(actual),measurements=[];
let staged,transferred,largest,peak;
actual.stageScenery=(geometry,attribute)=>{
  assert(!staged.has(attribute),'no repeated upload of an immutable buffer');
  staged.add(attribute);
  transferred+=attribute.array.byteLength;
  largest=Math.max(largest,attribute.array.byteLength);
};
for(const [name,p]of [['viaduct',{x:25350,z:-27000}],['city-cold',{x:-8087,z:-21140}],['city-forward',{x:-7960,z:-21140}],['city-reverse',{x:-8087,z:-21140}]]){
  const start=performance.now(),calls=[],outliers=[];let frames=0,processCpuMs=0;
  staged=new Set();peak=largest=0;
  do{transferred=0;const cpuStart=process.cpuUsage(),tick=performance.now();reserve.update(p);peak=Math.max(peak,transferred);const elapsed=performance.now()-tick,cpu=process.cpuUsage(cpuStart),cpuMs=(cpu.user+cpu.system)/1000;calls.push(elapsed);processCpuMs+=cpuMs;if(elapsed>3)outliers.push({updateElapsedMs:elapsed,processCpuMs:cpuMs});frames++;}while(reserve.state.pending&&frames<2000);
  const totalCpuMs=performance.now()-start;
  for(const mesh of actual.scene.children[0].children)
    for(const attribute of Object.values(mesh.geometry.attributes))assert(staged.has(attribute));
  assert(peak<=Math.max(768*1024,largest),'large attributes arrive alone');
  assert(peak<reserve.state.bytes/2,'no full skyline burst');
  assert(!reserve.state.pending);assert(reserve.state.batches<=10);assert(reserve.state.triangles<220000);assert(reserve.state.bytes<28e6);assert(reserve.state.cacheTiles<=225);
  if(name==='viaduct')assert(reserve.state.roads>200&&reserve.state.supports>20,'whole connected viaduct reserve must exist beyond detail radius');
  if(name==='city-cold')assert(reserve.state.buildings>1000,'city skyline must not collapse to its few local chunks');
  if(name==='city-forward'||name==='city-reverse')assert(reserve.state.reusedTiles>150);
  for(const group of actual.scene.children)for(const m of group.children){assert(Number.isFinite(m.geometry.boundingSphere.radius));assert(m.geometry.attributes.position.array.every(Number.isFinite));}
  calls.sort((a,b)=>a-b);
  measurements.push({name,peakUploadBytes:peak,totalElapsedMs:+totalCpuMs.toFixed(2),processCpuMs,updateP50Ms:calls[Math.floor(calls.length*.50)],updateP95Ms:calls[Math.min(calls.length-1,Math.floor(calls.length*.95))],outliers,slices:frames,...reserve.state});
}
reserve.dispose();actual.nearCoverage.dispose();sourceMaterials.forEach(m=>m.dispose());
console.log(JSON.stringify({result:'PASS',checks:'owner handoff, exact masses, complete decks, partial cancellation, disposal, bounded cached work, forward/reverse atlas coverage',measurements},null,2));
