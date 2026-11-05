import assert from 'node:assert/strict';
import * as THREE from 'three';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {roadSurfaceCoordinates,junctionMaterialParameters,prepareJunctionMaterialChart,roadMaterialChartState,ROAD_MATERIAL_CHART_LIMITS} from '../src/surfaces.js';
import {createHash} from 'node:crypto';
import {buildAuthoredApproaches,createAuthoredWayfinding} from '../src/authored-approaches.js';
import {configureValleyTrack} from '../src/sad-hill-materials.js';

// This is the actual turn visible in rejected matched-snow capture 07. Its
// ownership mesh is a junction fan, not the regular quad used by older tests.
const atlas=readAtlas(),cells=atlas.cellsNear(-25639,-26577,220);
const ids=[653554,653555,653556,653557,653558,653559,653560,653561,653562];
const fans=ids.map(id=>cells.find(c=>c.id===`county:${id}`));
assert(fans.every(Boolean),'the real rejected junction cells remain available');
let checkedVertices=0,maxJoinError=0;
for(const cell of fans){
 assert(cell.markingPoints,'junction retains its physical lane chart');
 assert.deepEqual(cell.points[0],cell.points[2],'fixture reproduces the collapsed apron chart');
 for(const p of cell.pavement.flat()){
  const [lateral,half]=roadSurfaceCoordinates(cell,p[0],p[2]);
  assert(Number.isFinite(lateral),'all clipped apron vertices receive finite material coordinates');
  assert.equal(half,3.2,'actual fan must never fall back to zero-width/world-X tracks');checkedVertices++;
 }
 const p=cell.markingPoints;
 for(const u of [-.1,0,.125,.25,.5,.75,.875,1,1.1])for(const t of [0,.25,.5,.75,1]){
  const x=(1-t)*(p[0][0]*(1-u)+p[1][0]*u)+t*(p[2][0]*(1-u)+p[3][0]*u);
  const z=(1-t)*(p[0][2]*(1-u)+p[1][2]*u)+t*(p[2][2]*(1-u)+p[3][2]*u);
  const [lateral,half]=roadSurfaceCoordinates(cell,x,z);
  assert(Math.abs(lateral-(1-2*u)*half)<1e-7,'tracks follow the curved lane at interior, edge and shoulder samples');
 }
 const next=cells.find(c=>c.id===`county:${Number(cell.id.split(':')[1])+1}`);
 for(const u of [0,.125,.25,.5,.75,.875,1]){
  const x=p[2][0]*(1-u)+p[3][0]*u,z=p[2][2]*(1-u)+p[3][2]*u;
  const error=Math.abs(roadSurfaceCoordinates(cell,x,z)[0]-roadSurfaceCoordinates(next,x,z)[0]);
  maxJoinError=Math.max(maxJoinError,error);assert(error<1e-7,'adjacent real fan cells retain the same lane coordinate');
 }
}

// The far end joins an ordinary quad in the opposite parameter direction.
// Their baked tangents differ slightly, but tyre positions must agree to 2 mm.
const fanEnd=cells.find(c=>c.id==='county:653579'),ordinary=cells.find(c=>c.id==='county:87825');
assert(fanEnd.markingPoints&&!ordinary.markingPoints);
let maxOrdinaryJoinError=0;
for(const u of [0,.125,.25,.5,.75,.875,1]){
 const p=fanEnd.markingPoints,x=p[2][0]*(1-u)+p[3][0]*u,z=p[2][2]*(1-u)+p[3][2]*u;
 const left=roadSurfaceCoordinates(fanEnd,x,z),right=roadSurfaceCoordinates(ordinary,x,z);
 assert.equal(left[1],right[1]);
 const error=Math.abs(Math.abs(left[0])-Math.abs(right[0]));maxOrdinaryJoinError=Math.max(maxOrdinaryJoinError,error);
 assert(error<.002,'fan-to-ordinary-quad join preserves physical tyre positions');
}

// Malformed/zero-area lane charts still retain a finite local centreline chart
// and width; a disabled attribute must not turn into repeating world stripes.
const degenerate={width:6.4,points:[[0,0,0],[0,0,0],[0,0,0],[0,0,0]],centers:[[0,0,0],[0,0,8]]};
assert.deepEqual(roadSurfaceCoordinates(degenerate,2,4),[2,3.2]);

// Round3 exposed a second, different defect: actual clipped apron borders
// have T subdivisions. Ideal lane-endpoint tests above cannot cover it. Use
// the exact captured camera, real local Float32 geometry and interpolated
// vertex attributes on both sides of the two visible foreground boundaries.
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const sourceBytes=digest(atlas.points),turn=fans.find(c=>c.id==='county:653559');
const rawTurn=[...atlas.cellItemsForRoad(turn.edge,{profiled:false})];
const geometryBefore=JSON.stringify(rawTurn.map(c=>({id:c.id,points:c.points,pavement:c.pavement,centers:c.centers})));
const prep=prepareJunctionMaterialChart(atlas,turn),chartStepWall=[],chartStepCpu=[];
for(;;){const cpu=process.cpuUsage(),start=performance.now(),next=prep.next();chartStepWall.push(performance.now()-start);const used=process.cpuUsage(cpu);chartStepCpu.push((used.user+used.system)/1000);if(next.done)break;}
assert.equal(roadMaterialChartState(atlas).edgeLimits,0);
assert.equal(roadMaterialChartState(atlas).depthLimits,0);
const camera=new THREE.PerspectiveCamera();
camera.position.fromArray([-25645.391122543508,129.04446266581368,-26574.798169894373]);
camera.quaternion.fromArray([-0.10326115790774598,-0.5839384186902472,-0.0752144518478259,0.8016831310925262]);
camera.projectionMatrix.fromArray([1.1275298470446398,0,0,0,0,1.8040477552714238,0,0,0,0,-1.0000018750017576,-1,0,0,-0.0900000843750791,0]);
camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();camera.updateMatrixWorld();
const faces=[],rayMaterial=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
for(const cell of rawTurn)for(const p of cell.pavement||[cell.points]){
 const ox=Math.floor((cell.center.x+32)/64)*64,oz=Math.floor((cell.center.z+32)/64)*64;
 const g=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(p.flatMap(q=>[q[0]-ox,q[1],q[2]-oz]),3));
 g.setIndex(p.length===3?[0,1,2]:[0,1,2,2,1,3]);
 const originalPosition=digest(g.attributes.position.array),originalIndex=digest(g.index.array);
 const before=p.map(q=>{
  const [a,b]=cell.centers,dx=b[0]-a[0],dz=b[2]-a[2],t=Math.max(0,Math.min(1,((q[0]-a[0])*dx+(q[2]-a[2])*dz)/(dx*dx+dz*dz)));
  return [...roadSurfaceCoordinates(cell,q[0],q[2]),cell.finish?cell.finish[0][0]+(cell.finish[1][0]-cell.finish[0][0])*t:0];
 });
 const after=p.map(q=>{const value=junctionMaterialParameters(atlas,cell,q[0],q[2]);return [...value.road,value.finish?.[0]||0];});
 g.setAttribute('before',new THREE.Float32BufferAttribute(before.flat(),3));g.setAttribute('after',new THREE.Float32BufferAttribute(after.flat(),3));
 assert.equal(digest(g.attributes.position.array),originalPosition);assert.equal(digest(g.index.array),originalIndex);
 const mesh=new THREE.Mesh(g,rayMaterial);mesh.position.set(ox,0,oz);mesh.updateMatrixWorld();mesh.userData.id=cell.id;faces.push(mesh);
}
const ray=new THREE.Raycaster(),a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),local=new THREE.Vector3(),bary=new THREE.Vector3();
function pixelMaterial(x,y){
 ray.setFromCamera(new THREE.Vector2((x+.5)/1200*2-1,1-(y+.5)/750*2),camera);
 const hit=ray.intersectObjects(faces)[0];assert(hit,'actual road pixel must intersect the baked turn');
 const geometry=hit.object.geometry,p=geometry.attributes.position;hit.object.worldToLocal(local.copy(hit.point));
 THREE.Triangle.getBarycoord(local,a.fromBufferAttribute(p,hit.face.a),b.fromBufferAttribute(p,hit.face.b),c.fromBufferAttribute(p,hit.face.c),bary);
 const result={cell:hit.object.userData.id,world:hit.point.toArray()};
 for(const key of ['before','after']){const values=geometry.attributes[key].array;result[key]=[0,1,2].map(j=>values[hit.face.a*3+j]*bary.x+values[hit.face.b*3+j]*bary.y+values[hit.face.c*3+j]*bary.z);}
 return result;
}
const clippedBorders=[];
for(const [x,low,high,first,last] of [[50,565,570,'county:653560','county:653559'],[180,565,570,'county:653560','county:653559'],[300,565,572,'county:653560','county:653559'],[100,715,725,'county:653559','county:653558']]){
 let lo=low,hi=high;assert.equal(pixelMaterial(x,lo).cell,first);assert.equal(pixelMaterial(x,hi).cell,last);
 for(let i=0;i<30;i++){const mid=(lo+hi)/2;if(pixelMaterial(x,mid).cell===first)lo=mid;else hi=mid;}
 const left=pixelMaterial(x,lo-1e-5),right=pixelMaterial(x,hi+1e-5),delta=key=>left[key].map((n,i)=>Math.abs(n-right[key][i]));
 assert(delta('before')[0]>.2&&delta('before')[2]>.07,'fixture must reproduce the actual rejected lane and finish seam');
 assert(delta('after')[0]<1e-5,'actual clipped edge keeps lane material distance continuous to 10 micrometres');
 assert(delta('after')[2]<1e-6,'actual clipped edge keeps mud finish continuous to one part per million');
 clippedBorders.push({pixel:[x,(lo+hi)/2],cells:[first,last],oldDelta:delta('before'),newDelta:delta('after')});
}
for(const mesh of faces)mesh.geometry.dispose();rayMaterial.dispose();

// Reversing cell traversal/face winding cannot choose a different value at a
// shared subdivision. Also resume preparation after its first owner disappears.
const reverseCounty={roads:atlas.roads,points:atlas.points,*cellItemsForRoad(){for(const cell of rawTurn.slice().reverse())yield {...cell,pavement:cell.pavement.map(face=>face.slice().reverse())};}};
const abandoned=prepareJunctionMaterialChart(reverseCounty,turn);abandoned.next();abandoned.return();
for(const _ of prepareJunctionMaterialChart(reverseCounty,turn)){}
let maxOppositeOwnershipError=0;
for(const cell of rawTurn.slice().reverse())for(const point of cell.pavement.flat().reverse()){
 const original=junctionMaterialParameters(atlas,cell,point[0],point[2]),reversed=junctionMaterialParameters(reverseCounty,cell,point[0],point[2]);
 const error=Math.max(Math.abs(original.road[0]-reversed.road[0]),Math.abs(original.finish[0]-reversed.finish[0]));
 maxOppositeOwnershipError=Math.max(maxOppositeOwnershipError,error);assert(error<1e-7,'attribute welding is independent of triangle winding and chunk ownership order');
}
assert.equal(roadMaterialChartState(reverseCounty).pending,0,'another chunk resumes an interrupted chart builder');
assert.equal(JSON.stringify(rawTurn.map(c=>({id:c.id,points:c.points,pavement:c.pavement,centers:c.centers}))),geometryBefore,'material preparation never changes source geometry or physics cells');
assert.equal(digest(atlas.points),sourceBytes,'baked point bytes remain unchanged');
const localChartStats=roadMaterialChartState(atlas);
assert(localChartStats.values<=ROAD_MATERIAL_CHART_LIMITS.values);
assert.equal(localChartStats.edgeLimits,0);assert.equal(localChartStats.depthLimits,0);
for(const u of [0,.125,.25,.5,.75,.875,1]){
 const p=fanEnd.markingPoints,x=p[2][0]*(1-u)+p[3][0]*u,z=p[2][2]*(1-u)+p[3][2]*u;
 const canonical=junctionMaterialParameters(atlas,fanEnd,x,z).road,plain=roadSurfaceCoordinates(ordinary,x,z);
 assert(Math.abs(Math.abs(canonical[0])-Math.abs(plain[0]))<.002,'canonical apron and unchanged ordinary road meet at their real lane endpoint');
}

// Exercise finite residency with more named charts than the cache may retain.
const road=atlas.roads.get(turn.edge),boundedCounty={points:atlas.points,roads:new Map(),*cellItemsForRoad(){}};
for(let i=0;i<ROAD_MATERIAL_CHART_LIMITS.charts+5;i++){
 const id=`material-budget-${i}`;boundedCounty.roads.set(id,{...road,id});const cell={...turn,edge:id};
 for(const _ of prepareJunctionMaterialChart(boundedCounty,cell)){}
 for(let j=0;j<ROAD_MATERIAL_CHART_LIMITS.values+3;j++)junctionMaterialParameters(boundedCounty,cell,turn.center.x+j*.01,turn.center.z);
}
const boundedStats=roadMaterialChartState(boundedCounty);
assert.equal(boundedStats.charts,ROAD_MATERIAL_CHART_LIMITS.charts);assert.equal(boundedStats.values,boundedStats.maximumValues);
assert(boundedStats.bytes<=boundedStats.maximumTypedBytes);

// Actual shot 08 is ordinary gravel, not a collapsed junction. Build its
// production tile to verify the attribute survives batching into the material.
const names=['asphalt','concrete','verge','metal','paint','centerPaint','reflector','branch','gravel','dirt','terminal'];
const materials=Object.fromEntries(names.map(n=>[n,new THREE.MeshStandardMaterial({name:n})]));
const world={county:atlas,size:64,seed:atlas.manifest.seedNumber,
 pavements:{asphalt:materials.asphalt,concrete:materials.concrete},vergeMaterial:materials.verge,roadsideMetal:materials.metal,guardrailMaterial:materials.metal,
 paintMaterial:materials.paint,centerPaintMaterial:materials.centerPaint,roadsideReflector:materials.reflector,branchMaterial:materials.branch,roadMaterial:materials.asphalt,
 journeyGravel:materials.gravel,journeyDirt:materials.dirt,terminalRoadMaterial:materials.terminal,authored:()=>({near:()=>[],underpassAt:()=>null}),
 roadCenter:z=>atlas.trunkAt(z).x,roadHalfWidth:z=>atlas.trunkAt(z).halfWidth,roadHeight:z=>atlas.trunkAt(z).y,
 highwayActive:z=>z>=atlas.manifest.trunk.minZ&&z<=atlas.manifest.trunk.maxZ,
 groundHeightAt:(x,z)=>atlas.grade(x,z,atlas.terrainAt(x,z))};
const group=new THREE.Group();group.userData.ownedGeometries=[];
const ox=Math.floor((20648.0556+32)/64)*64,oz=Math.floor((-60741.1325+32)/64)*64;
for(const _ of buildAuthoredApproaches(world,group,ox,oz)){}
let actualGravelVertices=0;
for(const mesh of group.children)if(mesh.material===materials.gravel){
 const g=mesh.geometry,a=g.getAttribute('trackDistance');assert.equal(a?.count,g.getAttribute('position').count);
 for(let i=0;i<a.count;i++){
  assert(Math.abs(a.getY(i)-3.2)<1e-5,'real badlands gravel retains its 6.4 m road chart after merging');
  assert(Number.isFinite(a.getX(i)));actualGravelVertices++;
 }
}
assert(actualGravelVertices>100);
// These are actual pale-rim pixels in the rejected final5 frame, not ideal
// centreline probes. Confirm the merged production mesh binds an ordinary
// 6.4 m gravel chart there; no fan/terminal/snow coordinate fix is involved.
group.position.set(ox,0,oz);group.updateMatrixWorld(true);
camera.position.fromArray([20641.714302216318,132.24380373483288,-60742.96213261131]);
camera.quaternion.fromArray([-.07673442874539688,-.792592012224227,-.10200398768193591,.5962423300139398]);camera.updateMatrixWorld();
const actualRimPixels=[];
for(const [x,y] of [[340,500],[220,620],[130,700]]){
 ray.setFromCamera(new THREE.Vector2((x+.5)/1200*2-1,1-(y+.5)/750*2),camera);
 const hit=ray.intersectObjects(group.children.filter(m=>m.material===materials.gravel))[0];assert(hit,'the actual pale rim belongs to the gravel mesh');
 const g=hit.object.geometry,p=g.attributes.position,t=g.attributes.trackDistance;
 hit.object.worldToLocal(local.copy(hit.point));THREE.Triangle.getBarycoord(local,a.fromBufferAttribute(p,hit.face.a),b.fromBufferAttribute(p,hit.face.b),c.fromBufferAttribute(p,hit.face.c),bary);
 const lateral=t.getX(hit.face.a)*bary.x+t.getX(hit.face.b)*bary.y+t.getX(hit.face.c)*bary.z;
 const half=t.getY(hit.face.a)*bary.x+t.getY(hit.face.b)*bary.y+t.getY(hit.face.c)*bary.z;
 assert(lateral>2.6&&lateral<3.2&&Math.abs(half-3.2)<1e-5,'actual margin keeps a valid lane-space width');
 actualRimPixels.push({pixel:[x,y],world:hit.point.toArray(),lateral,halfWidth:half});
}
const gravelMap=new THREE.Texture(),soilMap=new THREE.Texture(),wetness={value:.8};
for(const dirt of [false,true]){
 const m=dirt?materials.dirt:materials.gravel;m.map=dirt?soilMap:gravelMap;
 configureValleyTrack(m,wetness,{dirt,soilMap,edgeMap:soilMap});
 const shader={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};
 m.onBeforeCompile(shader);
 assert.equal(shader.uniforms.trackSoil.value,soilMap,'both unpaved materials reuse existing loose-soil texture at the damp margin');
 assert(shader.fragmentShader.includes('trackSoilSample(vTrackWorld*.5)*diffuse'),'edge soil respects the actual linear material tint');
 assert(!shader.fragmentShader.includes('float looseRim='),'no uniform pale replacement rim remains');
 assert(shader.fragmentShader.includes('min(.58,max(.02,halfTrack-laneCentre-.82-rutWander-.34-.06))'),'edge erosion is capped outside the existing wheel ruts');
 assert.equal(shader.uniforms.trackWetness,wetness,'wetness remains a live shared uniform');
 assert.equal((shader.fragmentShader.match(/textureGrad\(/g)||[]).length,2,'edge correction retains exactly two existing filtered reads');
}
Object.assign(world,{gravelTexture:gravelMap,forestTexture:soilMap,botanicalSoilTexture:soilMap,surfaceUniforms:{surfaceWetness:wetness}});
const productionWayfinding=createAuthoredWayfinding(world);
for(const material of [world.journeyGravel,world.journeyDirt]){
 const shader={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};material.onBeforeCompile(shader);
 assert.equal(shader.uniforms.trackSoil.value,soilMap,'the actual production factory binds existing soil, not just the test helper');
 assert.equal(material.userData.seasonalSnow,undefined,'the diagnosed rim is not a generic snow overlay');
}
productionWayfinding.dispose();
for(const g of group.userData.ownedGeometries)g.dispose();Object.values(materials).forEach(m=>m.dispose());gravelMap.dispose();soilMap.dispose();
console.log(JSON.stringify({actualFanCells:ids.map(n=>`county:${n}`),checkedVertices,maxJoinError,
 ordinaryJoin:['county:653579','county:87825'],maxOrdinaryJoinError,
 actualBadlandsTile:[ox,oz],actualGravelVertices,actualRimPixels,existingEdgeTextureReads:2,
 clippedBorders,maxOppositeOwnershipError,localChartStats,boundedStats,chartPreparation:{steps:chartStepWall.length,totalWallMs:chartStepWall.reduce((a,b)=>a+b,0),maxStepWallMs:Math.max(...chartStepWall),totalProcessCpuMs:chartStepCpu.reduce((a,b)=>a+b,0),maxStepProcessCpuMs:Math.max(...chartStepCpu)},
 status:'geometry/material-coordinate regression passed; matched-snow visual acceptance still requires capture'},null,2));
