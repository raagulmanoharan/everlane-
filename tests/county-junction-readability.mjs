import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {countyInterchanges,interchangeSigns,interchangePaint,countyInterchangePaintForTile,COUNTY_GUIDE_PRINT,countyGuideTitle,sampleCountyRoad} from '../src/county-interchanges.js';
import {clipCountyExterior} from '../src/county-road-envelope.js';
import {polygonArea} from '../src/road-paving.js';
import {buildAuthoredApproaches} from '../src/authored-approaches.js';

const atlas=readAtlas(),approaches=countyInterchanges(atlas).approaches,signs=interchangeSigns(atlas);
assert.equal(approaches.length,16,'cover physical mouths throughout the four interchanges');
assert.equal(approaches.filter(a=>a.exit).length,8);
assert.equal(approaches.filter(a=>!a.exit).length,8);
assert.equal(new Set(approaches.map(a=>a.number)).size,4);
assert.equal(signs.length,32,'each exit has early, pre-decision and confirmation boards; opposing entry has no-entry');
assert.equal(new Set(signs.map(s=>s.id)).size,signs.length);
assert.deepEqual(signs,interchangeSigns(atlas),'sign placement is independent of streaming order');
const finite=p=>p.every(Number.isFinite),allPaint=[],tags={},ownedTiles=new Set();
let minimumPanelClearance=Infinity,minimumFacing=1,paintVertices=0,minimumGuideCapPixels=Infinity,minimumDecisionCapPixels=Infinity;
const printKey=s=>JSON.stringify([!!s.highway,s.title,s.subtitle,s.footer,s.arrow,!!s.restricted]);
const existingPrints=new Set(signs.filter(s=>!s.id.startsWith('interchange-decision:')).map(printKey));
assert(signs.filter(s=>s.id.startsWith('interchange-decision:')).every(s=>existingPrints.has(printKey(s))),'intermediate boards reuse existing guide prints rather than increasing texture cardinality');
for(const a of approaches){
  assert(Math.hypot(a.node.x-a.fork.x,a.node.z-a.fork.z)>200,'graph fork is not the physical departure');
  assert.equal(a.exit,a.flow===a.departureTravel);
  const local=signs.filter(s=>s.id.endsWith(a.id));
  assert.equal(local.length,a.exit?3:1);
  if(!a.exit){assert(local[0].restricted);assert.equal(local[0].arrow,'','opposing entry cannot display an exit invitation');}
  else assert(local.every(s=>s.arrow===local[0].arrow),'all advance and confirmation boards agree on the departure direction');
  for(const s of local){
    let eye;
    if(s.id.startsWith('interchange-advance:')){
      const z=s.routeZ-a.flow*45,t=atlas.trunkAt(z);eye={x:t.x,z};
      assert((a.fork.z-s.routeZ)*a.flow>65,'advance board precedes the lane-selection taper');
      assert(s.width>=5&&s.height>=2,'highway destination is readable at driving distance');
    }else if(s.id.startsWith('interchange-decision:')){
      const z=a.node.z-a.flow*80,t=atlas.trunkAt(z);eye={x:t.x,z};
      const fromSplit=(a.node.z-s.routeZ)*a.flow;
      assert(fromSplit>45&&fromSplit<56,'intermediate cue sits before the final50m of the actual taper');
    }else{
      const z=a.node.z-(a.exit?a.flow*45:a.departureTravel*35),t=atlas.trunkAt(z);eye={x:t.x,z};
    }
    const dx=eye.x-s.x,dz=eye.z-s.z,facing=(Math.sin(s.heading)*dx+Math.cos(s.heading)*dz)/Math.hypot(dx,dz);
    minimumFacing=Math.min(minimumFacing,facing);assert(facing>.94,'printed face looks toward the incoming carriageway');
    for(const u of [-.5,0,.5]){
      const x=s.x+Math.cos(s.heading)*s.width*u,z=s.z-Math.sin(s.heading)*s.width*u;
      let clearance;
      if(s.road==='trunk'){
        const t=atlas.trunkAt(z);clearance=Math.abs(x-t.x)-t.halfWidth;
      }else{const q=atlas.nearest(x,z,{ground:true,radius:20});clearance=q.distance-q.width/2;}
      minimumPanelClearance=Math.min(minimumPanelClearance,clearance);
      assert(clearance>.85,`full sign panel stays outside the drivable envelope: ${s.id}`);
    }
    if(s.id.startsWith('interchange-exit:')||s.id.startsWith('interchange-decision:')){
      const decision=s.id.startsWith('interchange-decision:'),z=a.node.z-a.flow*(decision?80:45),t=atlas.trunkAt(z),ahead=atlas.trunkAt(z+2),behind=atlas.trunkAt(z-2),camera=new THREE.PerspectiveCamera(58,1200/750,.045,48000);
      camera.position.set(t.x+a.side*t.halfWidth*.3,t.y+3.2,z);
      camera.lookAt(camera.position.x+(ahead.x-behind.x)*a.flow*10,camera.position.y,camera.position.z+4*a.flow*10);camera.updateMatrixWorld(true);
      const y=atlas.grade(s.x,s.z,atlas.terrainAt(s.x,s.z))+s.center,cap=s.height*COUNTY_GUIDE_PRINT.titleFont*.73/COUNTY_GUIDE_PRINT.height;
      const lower=new THREE.Vector3(s.x,y,s.z).project(camera),upper=new THREE.Vector3(s.x,y+cap,s.z).project(camera),pixels=Math.abs(upper.y-lower.y)*375;
      if(decision)minimumDecisionCapPixels=Math.min(minimumDecisionCapPixels,pixels);
      else minimumGuideCapPixels=Math.min(minimumGuideCapPixels,pixels);
      assert(pixels>(decision?7:8),'physical destination letters stay readable in the80m decision and close split views at1200×750');
      assert(Math.abs(lower.x)<.9&&Math.abs(lower.y)<.8,'confirmation cue lies in the normal forward view');
      assert(countyGuideTitle(s.title).length<=12,'primary destination stays short enough to read as one line');
      const start=a.bend.connections[0].node===a.node.id,downstream=sampleCountyRoad(atlas,a.bend,start?90:a.bend.length-90),trunk=atlas.trunkAt(downstream.z);
      const branchScreen=new THREE.Vector3(downstream.x,t.y,downstream.z).project(camera),throughScreen=new THREE.Vector3(trunk.x,t.y,downstream.z).project(camera);
      assert.equal(s.arrow,branchScreen.x<throughScreen.x?'↖':'↗','sign follows the actual branch side in the driver view, not a hardcoded turn');
    }
  }
  const plannedPaint=interchangePaint(atlas,a);
  assert.equal(plannedPaint.filter(m=>m.tag==='auxiliary-turn').length,a.exit?3:0,'only legal widening exit lanes receive a bend arrow');
  for(const m of plannedPaint){
    assert(m.points.every(finite));tags[m.tag]=(tags[m.tag]||0)+1;allPaint.push(m);
    const polygon=m.points.length===4?[m.points[0],m.points[1],m.points[3],m.points[2]]:m.points;
    assert(Math.abs(polygonArea(polygon))>.001,'paint never collapses to a zero-area ribbon');
    const centroid=polygon.reduce((q,p)=>q.map((v,k)=>v+p[k]/polygon.length),[0,0,0]);
    for(const [x,,z]of [...polygon,centroid]){
      const trunk=atlas.trunkAt(z);
      if(Math.abs(x-trunk.x)>trunk.halfWidth+.05){
        const q=atlas.nearest(x,z,{ground:true,radius:12});
        assert(q&&q.distance<=q.width/2+.07,`gore/arrows stay on existing pavement, not a fake triangle over grass: ${a.id} ${m.tag}`);
      }
      paintVertices++;
    }
    if(m.tag==='auxiliary-turn')for(const [x,,z]of [...polygon,centroid]){
      const t=atlas.trunkAt(z),q=atlas.nearest(x,z,{ground:true,radius:12});
      assert(Math.abs(x-t.x)>t.halfWidth+.3,'exit arrow never instructs a through lane to leave');
      assert(q.edge===a.taper.id&&q.distance<q.width/2-.25,'turn arrow stays inside real auxiliary asphalt with an edge margin');
    }
    const tx=Math.floor((centroid[0]+32)/64),tz=Math.floor((centroid[2]+32)/64);ownedTiles.add(`${tx},${tz}`);
    if(m.tag.endsWith('-arrow')&&m.points.length===3){
      const [l,r,tip]=m.points,dx=tip[0]-(l[0]+r[0])/2,dz=tip[2]-(l[2]+r[2])/2;
      if(m.tag==='through-arrow')assert(dz*a.flow>1.7,'through arrow follows existing county traffic');
      else{
        const q=atlas.nearest(centroid[0],centroid[2],{ground:true,radius:12});
        const away=a.bend.connections[0].node===a.node.id?1:-1,direction=away*(a.exit?1:-1);
        assert((dx*q.tx+dz*q.tz)*direction>2,'entry arrow points into trunk; exit arrow points away');
      }
    }
  }
}
const streamed=[];
for(const key of ownedTiles){const [x,z]=key.split(',').map(Number);streamed.push(...countyInterchangePaintForTile(atlas,x*64,z*64));}
assert.equal(streamed.length,allPaint.length,'each paint polygon has exactly one streaming owner');
assert.equal(new Set(streamed).size,streamed.length);
for(const tag of ['auxiliary-guide','gore-outline','gore-hatch','entry-arrow','exit-arrow','through-arrow','auxiliary-turn'])assert(tags[tag]>0);
assert(allPaint.length<1000,'static lane guidance remains bounded for the finite county');

// The external gravel band is removed at a same-grade crossing, including
// fragments with the same parent road; an overhead deck must not erase it.
const base={id:'county:0',edge:'a',width:10,center:{x:0,y:.055,z:0},points:[[-10,.055,-5],[-10,.055,5],[10,.055,-5],[10,.055,5]]};
const cutter={id:'county:1',edge:'b',points:[[4,.055,-10],[-4,.055,-10],[4,.055,10],[-4,.055,10]]};
const shoulder=[[-10,.03,5],[-10,.03,6],[10,.03,5],[10,.03,6]],area=faces=>faces.reduce((s,p)=>s+Math.abs(polygonArea(p)),0);
const fixture={county:{cellsNear:()=>[base,cutter]},highwayActive:()=>false};
assert(Math.abs(area(clipCountyExterior(fixture,base,[shoulder]))-12)<.001,'no internal gravel stripe through a junction');
const elevated={...cutter,points:cutter.points.map(([x,y,z])=>[x,y+9,z])};fixture.county.cellsNear=()=>[base,elevated];
assert(Math.abs(area(clipCountyExterior(fixture,base,[shoulder]))-20)<.001,'grade-separated roads keep independent shoulders');

// Build the production approach generator at all 16 actual ramp mouths. This
// catches attribute incompatibility in merged geometry, not just plan math.
const names=['asphalt','concrete','verge','metal','paint','centerPaint','reflector','branch','gravel','dirt','terminal'],materials=Object.fromEntries(names.map(n=>[n,new THREE.MeshStandardMaterial({name:n})]));
const emptyAuthored={near:()=>[],underpassAt:()=>null};
const world={county:atlas,size:64,seed:atlas.manifest.seedNumber,
  pavements:{asphalt:materials.asphalt,concrete:materials.concrete},vergeMaterial:materials.verge,roadsideMetal:materials.metal,guardrailMaterial:materials.metal,
  paintMaterial:materials.paint,centerPaintMaterial:materials.centerPaint,roadsideReflector:materials.reflector,branchMaterial:materials.branch,roadMaterial:materials.asphalt,
  journeyGravel:materials.gravel,journeyDirt:materials.dirt,terminalRoadMaterial:materials.terminal,authored:()=>emptyAuthored,
  roadCenter:z=>atlas.trunkAt(z).x,roadHalfWidth:z=>atlas.trunkAt(z).halfWidth,roadHeight:z=>atlas.trunkAt(z).y,
  highwayActive:z=>z>=atlas.manifest.trunk.minZ&&z<=atlas.manifest.trunk.maxZ,
  groundHeightAt:(x,z)=>atlas.grade(x,z,atlas.terrainAt(x,z))};
let meshes=0,vertices=0,crownedMaterialVertices=0,buildMs=0;
for(const a of approaches){
  const ox=Math.floor((a.node.x+32)/64)*64,oz=Math.floor((a.node.z+32)/64)*64,group=new THREE.Group();group.userData.ownedGeometries=[];
  const began=performance.now();for(const _ of buildAuthoredApproaches(world,group,ox,oz)){}buildMs+=performance.now()-began;
  for(const mesh of group.children){
    assert(mesh.geometry,'merge succeeded');const g=mesh.geometry,position=g.getAttribute('position');assert(position);
    assert([...position.array].every(Number.isFinite));assert([...g.getAttribute('normal').array].every(Number.isFinite));
    if([materials.branch,materials.verge].includes(mesh.material)){
      const context=g.getAttribute('surfaceRoad');assert.equal(context?.count,position.count,'all surfaces use matching road-local material coordinates');
      for(let i=0;i<context.count;i++)if(context.getY(i)>0)crownedMaterialVertices++;
    }
    meshes++;vertices+=position.count;
  }
  for(const g of group.userData.ownedGeometries)g.dispose();
}
Object.values(materials).forEach(m=>m.dispose());assert(crownedMaterialVertices>1000);
const result={passed:true,physicalMouths:approaches.length,exitMouths:8,entryMouths:8,signs:signs.length,decisionGuideBoards:8,additionalGuideTextures:0,minimumPanelClearance,minimumFacing,minimumGuideCapPixels,minimumDecisionCapPixels,paintPolygons:allPaint.length,paintVertices,paintTags:tags,paintOwnerTiles:ownedTiles.size,meshes,vertices,crownedMaterialVertices,buildMs:Number(buildMs.toFixed(2)),note:'Build timing is local Node geometry work, not browser FPS or normal-cadence streaming proof. Letter-size projections are geometry checks, not human legibility/contrast proof.'};
const artifactDirectory=process.env.FIDELITY_ARTIFACT_DIR||'artifacts/fidelity-execution-2026-11-04';
fs.mkdirSync(artifactDirectory,{recursive:true});
fs.writeFileSync(`${artifactDirectory}/agent-04-tests.json`,JSON.stringify(result,null,2));
console.log(JSON.stringify(result,null,2));
