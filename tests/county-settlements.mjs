import assert from 'node:assert/strict';
import * as THREE from 'three';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {countyBuildingMassing,COUNTY_BUILDING_FAMILIES,countyRoofTriangles,countyBuildingElevation,countyElevationColumns,COUNTY_MASONRY_TREATMENTS} from '../src/county-building-massing.js';
import {countyStreetPlan,countyStreetExcludes,countyEntrancePaths} from '../src/county-street-plan.js';
import {createFogTownBuilding} from '../src/fog-town.js';
import {buildCountyStreets} from '../src/county-streets.js';
import {roadIntersection,roadPolygon,polygonArea} from '../src/road-paving.js';

const material=()=>new THREE.MeshStandardMaterial(),kit={townWalls:[material(),material(),material()],townSigns:[material()],townTrim:material(),townGlass:material(),glass:material(),brick:material(),dark:material(),roof:material(),wood:material(),metal:material(),trim:material(),townDamp:material()};
const lot={id:'test:0',fogTown:true,x:0,y:0,z:28,angle:0,width:35,depth:21,height:29.5,floorHeight:2.9,offset:28,floors:10,facadeTone:0,signVariant:0};
const counts=[];
for(const family of COUNTY_BUILDING_FAMILIES)for(const height of [9.2,29.5,58.5]){
  const l={...lot,architectureFamily:family,height},p=countyBuildingMassing(l);assert.deepEqual(p,countyBuildingMassing(l));
  for(const m of p.masses){assert(m.w>0&&m.h>0&&m.d>0);assert(Math.abs(m.x)+m.w/2<=l.width/2+.001);assert(Math.abs(m.z)+m.d/2<=l.depth/2+.001);assert(m.y-m.h/2>=-.001);assert(m.y+m.h/2<=height+.001);}
  for(const r of p.roofs){const vertices=countyRoofTriangles(r);assert.equal(vertices.length,18);assert(vertices.flat().every(Number.isFinite));for(let i=0;i<12;i+=3){const a=new THREE.Vector3(...vertices[i]),b=new THREE.Vector3(...vertices[i+1]),c=new THREE.Vector3(...vertices[i+2]);assert(b.sub(a).cross(c.sub(a)).y>0,'roof slopes face up');}}
  const building=createFogTownBuilding(kit,l);assert(building.children.length<=12,'one draw per shared material, no per-window meshes');
  let triangles=0;for(const mesh of building.children){assert(mesh.geometry);assert([...mesh.geometry.attributes.position.array].every(Number.isFinite));assert([...mesh.geometry.attributes.normal.array].every(Number.isFinite));triangles+=mesh.geometry.index.count/3;mesh.geometry.dispose();}
  assert(triangles<26000,'bounded detailed building triangle budget');counts.push({family,height,draws:building.children.length,triangles});
  const entries=countyEntrancePaths(l,8);assert.equal(entries.length,p.frontages.filter(f=>f.baseY<.05).length);for(const entry of entries)assert(Math.abs(entry.a.z-4.12)<.001,'entry reaches road shoulder');
}

// Real construction systems, not colour/height randomization, distinguish
// adjacent masonry premises while keeping their frozen collider masses.
const subtypeCounts=[];
for(const name of COUNTY_MASONRY_TREATMENTS){
  const l={...lot,architectureFamily:'masonry',height:58.5,angle:.37};
  for(let i=0;i<20;i++){l.id='subtype:'+i;if(countyBuildingElevation(l).name===name)break;}
  const elevation=countyBuildingElevation(l);assert.equal(elevation.name,name);
  assert.deepEqual(elevation,countyBuildingElevation({...l}),'subtype is stable across reloads');
  const building=createFogTownBuilding(kit,l);building.updateMatrixWorld(true);
  const front=-l.depth/2,face=front+(name==='bay-front'?.04:elevation.wallInset),sideOffset=name==='bay-front'?.265:.14,
    sideColumn=countyElevationColumns(l.depth,elevation,true).columns[0].offset,
    backColumn=countyElevationColumns(l.width,elevation).columns[0].offset;
  const targets=[
    {p:[backColumn+.23,l.floorHeight+1.4-.20,face+.06],n:[0,0,-1],material:kit.townGlass},
    {p:[l.width/2+sideOffset,1.35,sideColumn+.23],n:[1,0,0],material:kit.townGlass},
    {p:[-l.width/2-sideOffset,1.35,sideColumn+.23],n:[-1,0,0],material:kit.townGlass},
    {p:[backColumn+.23,1.35,l.depth/2+.14],n:[0,0,1],material:kit.townGlass},
    {p:[0,1.0,front+.27],n:[0,0,-1],material:kit.wood},
  ];
  for(const target of targets){
    const point=building.localToWorld(new THREE.Vector3(...target.p)),normal=new THREE.Vector3(...target.n).transformDirection(building.matrixWorld),ray=new THREE.Raycaster(point.clone().addScaledVector(normal,2),normal.clone().negate(),0,3);
    const hit=ray.intersectObject(building,true)[0]?.object.material;
    assert(hit===target.material,name+' visible opening at '+target.p.join(',')+'; hit '+Object.keys(kit).find(k=>kit[k]===hit));
  }
  // The front step projects beyond the foundation. It must extend into the
  // graded support bed, not leave the former 8.5–10 cm void above the path.
  const stepPoint=building.localToWorld(new THREE.Vector3(0,0,-l.depth/2-.45));
  const stepBottom=new THREE.Raycaster(new THREE.Vector3(stepPoint.x,l.y-.6,stepPoint.z),new THREE.Vector3(0,1,0),0,1).intersectObject(building,true)[0]?.point.y;
  assert(stepBottom!==undefined&&stepBottom<=l.y-.12+.05,name+' projected doorstep base is grounded');
  const triangles=building.children.reduce((sum,m)=>sum+m.geometry.index.count/3,0);assert(triangles<26000);assert(building.children.length<=11);subtypeCounts.push({name,triangles,draws:building.children.length});
  for(const mesh of building.children)mesh.geometry.dispose();
}

// Facade details must be in front of the opaque wall they describe. A side
// window buried in the wall still has valid vertices and the correct budget,
// but disappears in the real renderer. Test actual first-hit visibility.
{
  const l={...lot,architectureFamily:'masonry',height:9.2,angle:.37},building=createFogTownBuilding(kit,l);
  building.updateMatrixWorld(true);
  const elevation=countyBuildingElevation(l),sideColumn=countyElevationColumns(l.depth,elevation,true).columns[0].offset,backColumn=countyElevationColumns(l.width,elevation).columns[0].offset,sideOffset=elevation?.name==='bay-front'?.265:.14;
  const targets=[
    {p:[l.width/2+sideOffset,1.35,sideColumn],n:[1,0,0]},
    {p:[-l.width/2-sideOffset,1.35,sideColumn],n:[-1,0,0]},
    {p:[backColumn,1.35,l.depth/2+.14],n:[0,0,1]},
  ];
  for(const target of targets){
    const point=building.localToWorld(new THREE.Vector3(...target.p)),normal=new THREE.Vector3(...target.n).transformDirection(building.matrixWorld);
    const ray=new THREE.Raycaster(point.clone().addScaledVector(normal,2),normal.clone().negate(),0,3);
    assert.equal(ray.intersectObject(building,true)[0]?.object.material,kit.townGlass,'side/rear window is visible rather than buried inside masonry');
  }
  for(const mesh of building.children)mesh.geometry.dispose();
}

// A crossing street cuts the walk/kerb exactly; a bridge overhead does not.
const roadCell=(id,x1,z1,x2,z2,width=8,deck=false)=>{const dx=x2-x1,dz=z2-z1,n=Math.hypot(dx,dz),nx=dz/n,nz=-dx/n,y=deck?9:0,edge=(x,z,s)=>[x+nx*width/2*s,y,z+nz*width/2*s];return{id,edge:id,width,structure:deck?'deck':'ground',centers:[[x1,y,z1],[x2,y,z2]],center:{x:(x1+x2)/2,y,z:(z1+z2)/2},points:[edge(x1,z1,1),edge(x1,z1,-1),edge(x2,z2,1),edge(x2,z2,-1)]};};
const cells=[roadCell('main',0,-24,0,24),roadCell('cross',-25,0,25,0),roadCell('deck',-25,15,25,15,8,true)];
const county={roads:new Map(cells.map(c=>[c.id,{urban:true,kind:'street',width:8}])),cellsNear:()=>cells,districts:{at:()=>({kind:'city',weight:1}),within:()=>[],barriersNear:()=>[],works:[]}},world={county,groundHeightAt:(x,z)=>x*.008+z*.005,pavements:{concrete:material(),asphalt:material()},roadsideMetal:material(),roadsideLamp:material()};
const plan=countyStreetPlan(world,0,0);assert(!plan.walks.some(w=>w.road==='deck'));assert.equal(countyStreetExcludes(world,5.5,0),false,'no walk mask in crossing carriageway');assert(countyStreetExcludes(world,5.5,15),'walk continues under bridge');assert.equal(countyStreetPlan(world,0,0),plan,'reuse bounded cached plan');
for(const walk of plan.walks)for(const poly of walk.polygons)for(const c of cells.filter(c=>c.structure!=='deck'&&c.edge!==walk.road))assert.equal(roadIntersection(poly,roadPolygon(c)).length,0,'no pavement crossing junction');
const group=new THREE.Group();for(const step of buildCountyStreets(world,group,0,0)){};assert(group.children.length<=2,'all curb/sidewalk pieces batched by material');
let topVertices=0;for(const mesh of group.children){const pos=mesh.geometry.attributes.position,norm=mesh.geometry.attributes.normal;for(let i=0;i<pos.count;i++){assert(Number.isFinite(pos.getY(i)));if(norm.getY(i)>.9){const rise=pos.getY(i)-world.groundHeightAt(pos.getX(i),pos.getZ(i));assert(rise>=.039&&rise<=.151,'walk follows local ground with small curb rise');topVertices++;}}mesh.geometry.dispose();}assert(topVertices>20);

const atlas=readAtlas(),actualWorld={county:atlas},sample=atlas.manifest.districtLots.filter(l=>l.fogTown).filter((_,i)=>i%650===0),timings=[];let walks=0,paths=0;
const visibleIds=['mere-city:lot:10382','mere-city:lot:10383','mere-city:lot:10384','mere-city:lot:10385'],visible=atlas.manifest.districtLots.filter(l=>visibleIds.includes(l.id));
assert.equal(new Set(visible.map(l=>countyBuildingElevation(l)?.name)).size,3,'three source treatments occur in the first 86 m of the admitted city view');
for(const l of atlas.manifest.districtLots.filter(l=>l.fogTown)){
  const masses=countyBuildingMassing(l).masses;assert.equal(masses.length,l.colliders.length);
  for(let i=0;i<masses.length;i++){const m=masses[i],c=l.colliders[i];assert.deepEqual([m.x,m.y,m.z],c.center,'frozen collider centre preserved');assert.deepEqual([m.w/2,m.h/2,m.d/2],c.halfExtents,'frozen collider dimensions preserved');}
}
for(const l of sample){const start=performance.now(),p=countyStreetPlan(actualWorld,Math.floor((l.x+32)/64)*64,Math.floor((l.z+32)/64)*64);timings.push(performance.now()-start);walks+=p.walks.length;paths+=p.paths.length;for(const walk of p.walks)for(const polygon of walk.polygons)assert(Math.abs(polygonArea(polygon))>.025);}
assert(walks>100&&paths>40,'real county streets and doors are planned');
console.log(JSON.stringify({passed:true,familyMeshes:counts,subtypeCounts,streetSamples:sample.length,walks,paths,planP95ms:timings.sort((a,b)=>a-b)[Math.floor(timings.length*.95)]}));
