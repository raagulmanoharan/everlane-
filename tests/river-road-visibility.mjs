import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {createCountySilhouettes,countyProxyOwner,countyProxyTiles,COUNTY_SILHOUETTES} from '../src/county-silhouettes.js';
import {riverRoadRecognition} from '../src/river-road-recognition.js';
import {countyRoadSurfaceAt} from '../src/county-road-profile.js';

const atlas=readAtlas(),road=atlas.roads.get(atlas.manifest.riverOfHills.roadId),pointsBefore=atlas.points.slice();
const material=name=>Object.assign(new THREE.MeshStandardMaterial(),{name});
const world={county:atlas,scene:new THREE.Scene(),gridSize:11,
 nearCoverage:new THREE.DataTexture(new Uint8Array(484),11,11),nearCoverageOrigin:new THREE.Vector2(),
 branchMaterial:material('road'),paintMaterial:material('white'),centerPaintMaterial:material('yellow'),vergeMaterial:material('gravel'),
 pavements:{asphalt:material('fallback'),concrete:material('concrete')},
 buildingKit:{townWalls:[material('brick'),material('stone'),material('render')],houseColors:[material('village')],limewash:material('limewash'),roof:material('roof')},
 groundHeightAt:(x,z)=>atlas.terrainAt(x,z)};
world.paintMaterial.depthWrite=false;world.centerPaintMaterial.depthWrite=false;
const reserve=createCountySilhouettes(world),measurements=[];
const pose=f=>{const k=(road.start+Math.round((road.count-1)*f))*8;return {x:atlas.points[k],z:atlas.points[k+2]};};
let retained=new Set();
try{
 for(const fraction of [.43,.90,.43]){
  const at=pose(fraction),start=performance.now(),slices=[];
  const step=COUNTY_SILHOUETTES.rebuildStep,wanted=countyProxyTiles(Math.round(at.x/step)*step,Math.round(at.z/step)*step);
  const expectedReused=wanted.filter(t=>retained.has(t.key)).length;
  do{const tick=performance.now();reserve.update(at);slices.push(performance.now()-tick);}while(reserve.state.pending&&slices.length<5000);
  assert(!reserve.state.pending,'Cooperative scenery build completes');
  assert.equal(reserve.state.reusedTiles,expectedReused,'every surviving spatial/ground-detail record is reused');
  assert.equal(reserve.state.builtTiles,wanted.length-expectedReused,'build only newly needed records');
  retained=new Set(wanted.map(t=>t.key));
  const meshes=world.scene.children[0].children;
  assert(reserve.state.groundRoads>600,'The next hills must exist beyond the 288 m detailed reserve');
  assert(reserve.state.triangles<40000&&reserve.state.bytes<7e6,'A road reserve must not load a new detailed district');
  assert(reserve.state.batches<=12&&reserve.state.cacheTiles<=225,'Retain bounded scenery residency');
  const white=meshes.find(m=>m.material.name.endsWith('/ white')),yellow=meshes.find(m=>m.material.name.endsWith('/ yellow'));
  for(const m of [white,yellow]){
   assert(m&&!m.material.depthWrite,'Filtered transparent paint must not stamp the depth buffer');
   const a=m.geometry.attributes;
   assert.equal(a.stripeSpan.count,a.position.count);assert.equal(a.stripeAcross.count,a.position.count);
   assert(a.stripeSpan.array.every(Number.isFinite));
   for(let i=0;i<a.position.count;i++)assert(Math.abs(a.stripeSpan.getY(i)-(m===white?.13:.10))<.001,'Keep physical stripe widths and anti-aliasing metadata');
  }
  const pavement=meshes.find(m=>m.material.name.endsWith('/ road'));
  assert(pavement.geometry.hasAttribute('surfaceRoad'),'Preserve metre-scaled material coordinates');
  const ownerSet=new Set(),owners=pavement.geometry.attributes.proxyOwner;
  for(let i=0;i<owners.count;i++)ownerSet.add(`${owners.getX(i)},${owners.getY(i)}`);
  assert(ownerSet.size>20,'Multiple upcoming crests have exact detailed-owner handoff');
  slices.sort((a,b)=>a-b);
  measurements.push({fraction,elapsedMs:performance.now()-start,updateP95Ms:slices[Math.floor((slices.length-1)*.95)],updateMaxMs:slices.at(-1),...reserve.state});
 }
 assert(measurements[2].reusedTiles>0,'the selected return path must exercise actual retained overlap');
 // No new vertical profile: compare the recognition pavement and paint with
 // the same crown/contact function used by the detailed road and physics.
 let checked=0,maxError=0;
 for(const cell of atlas.cellItemsForRoad(road.id,{profiled:false})){
  if(cell.index%19)continue;
  for(const patch of riverRoadRecognition(world,cell)){
   if(patch.material===world.vergeMaterial)continue;
   for(const p of patch.points){
    const error=Math.abs(p[1]-countyRoadSurfaceAt(cell,p[0],p[2])-(patch.frame?.025:0));
    // Shared join triangulation interpolates crown weights at clipped corners;
    // allow 0.03 mm, well below the atlas Float32 metre-scale tolerance.
    maxError=Math.max(maxError,error);assert(error<.00003,'Far road must not invent a flatter or steeper hill');checked++;
   }
  }
  assert.deepEqual(countyProxyOwner(cell.center.x,cell.center.z),[Math.floor((cell.center.x+32)/64),Math.floor((cell.center.z+32)/64)]);
 }
 assert(checked>1000);assert.deepEqual(atlas.points,pointsBefore,'Collision and measured elevations remain byte-identical');
 reserve.update({x:0,z:0},true);assert.equal(reserve.state.groundRoads,0,'No route meshes retained from the opposite side of the county');
 const report={passed:true,checkedVertices:checked,maxSurfaceError:maxError,measurements,hardwareFPS:false};
 fs.mkdirSync('artifacts/hill-visibility',{recursive:true});fs.writeFileSync('artifacts/hill-visibility/geometry.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}finally{reserve.dispose();world.nearCoverage.dispose();}
