import assert from 'node:assert/strict';
import * as THREE from 'three';
import {World} from '../src/world.js';
import {advanceAuthoredSites} from '../src/authored-site-streaming.js';
import {indexRoadNetwork} from '../src/destination-road-network.js';
import {authoredRoadCellsForTile,authoredRoadCellsNear} from '../src/authored-road-surfaces.js';
import {buildAuthoredApproaches} from '../src/authored-approaches.js';
import {collectLightFixtures} from '../src/light-fixtures.js';
import {fogTownFixtures,addFogTownStreets} from '../src/fog-town-streets.js';

// Exercise the actual rendered pavement, not only its centreline data: a flipped
// triangle can pass every graph test while making the driving surface invisible.
const plan={id:'integration-fixture',x:0,y:0,z:0,c:1,s:0,angle:0,width:200,depth:200,approach:{width:8},journey:{stops:[],junctions:[],edges:[
 {id:'main',role:'main',width:8,surface:'asphalt',length:20,points:[{x:24,y:0,z:-10,s:0,structure:'ground'},{x:24,y:0,z:10,s:20,structure:'ground'}]},
 {id:'upper',role:'exit',width:8,surface:'asphalt',length:20,deckThickness:1.2,points:[{x:-10,y:9,z:24,s:0,structure:'deck'},{x:10,y:9,z:24,s:20,structure:'deck'}]},
]}};
indexRoadNetwork(plan.journey);
const asphalt=new THREE.MeshStandardMaterial(),concrete=new THREE.MeshStandardMaterial(),metal=new THREE.MeshStandardMaterial(),paint=new THREE.MeshStandardMaterial(),verge=new THREE.MeshStandardMaterial();
const world={authored:()=>({near:()=>[plan]}),roadCenter:()=>0,roadHalfWidth:()=>8,groundHeightAt:()=>0,roadMaterial:asphalt,paintMaterial:paint,vergeMaterial:verge,pavements:{asphalt,concrete},roadsideMetal:metal,buildingKit:{},size:64};
const group=new THREE.Group();group.userData.ownedGeometries=[];
for(const _ of buildAuthoredApproaches(world,group,0,0)){}
const pavement=group.children.find(o=>o.material===asphalt);
assert(pavement,'the road surface must actually be published');
const normals=pavement.geometry.attributes.normal;
for(let i=0;i<normals.count;i++)assert(normals.getY(i)>.99,'pavement faces must point upward and be visible from the car');
const paintMesh=group.children.find(o=>o.material===paint);assert(paintMesh,'continuous lane boundaries must be visible');
for(let i=0;i<paintMesh.geometry.attributes.normal.count;i++)assert(paintMesh.geometry.attributes.normal.getY(i)>.99,'paint strips must also face upward');
const visible=authoredRoadCellsForTile(world,0,0),physical=authoredRoadCellsNear(world,0,0,32);
assert.equal(visible.length,2);assert.deepEqual(physical.map(c=>c.id).sort(),visible.map(c=>c.id).sort());
for(const cell of visible)assert.equal(physical.find(c=>c.id===cell.id),cell,'render and collision reuse exactly the same sampled cells');
for(const geometry of group.userData.ownedGeometries)geometry.dispose();
for(const material of [asphalt,concrete,metal,paint,verge])material.dispose();

// A campus remains resident even after its centre is outside the normal terrain
// retention radius. Its fixtures participate in the same bounded light pools.
const scene=new THREE.Scene(),shared=new THREE.BoxGeometry(),material=new THREE.MeshBasicMaterial();
let released=0,sharedDisposals=0;shared.addEventListener('dispose',()=>sharedDisposals++);
const campus={id:'large-campus',x:0,y:0,z:0,c:1,s:0,angle:0,width:800,depth:800};
const w=Object.assign(Object.create(World.prototype),{scene,streamRevision:0,chunks:new Map(),authored:()=>({near:()=>[campus]}),
 authoredRenderer:{build(){const g=new THREE.Group();g.add(new THREE.Mesh(shared,material));g.userData.practicalLights=[{kind:'campus',position:[0,4,0],target:[0,0,0]}];return g;}},
 release(instance){scene.remove(instance.group);released++;},
});
const arrival=new THREE.Vector3();w.updateAuthoredSites(arrival);
// Residency and pooled-fixture assertions start after cooperative preparation,
// as they do after the real world's initial preload.
advanceAuthoredSites(w,arrival,Infinity);
const instance=w.authoredSiteInstances.get(campus.id);assert(instance);
w.updateAuthoredSites(new THREE.Vector3(600,0,0));assert.equal(w.authoredSiteInstances.get(campus.id),instance,'retain the same campus beyond its centre tile');
assert.equal(collectLightFixtures(w).lamps.length,1,'independent site fixtures must remain illuminated');
w.updateAuthoredSites(new THREE.Vector3(1400,0,0));assert.equal(w.authoredSiteInstances.size,0);assert.equal(released,1);
assert.equal(collectLightFixtures(w).lamps.length,0,'evicted campuses release their fixture descriptions');
assert.equal(sharedDisposals,0,'site retirement must preserve shared template buffers');
shared.dispose();material.dispose();

// A filtered pole must not turn the first surviving parking meter into a lamp,
// or leave wires suspended from a pole that the road reservation removed.
const fixtureMaterial=new THREE.MeshBasicMaterial(),glow=new THREE.SpriteMaterial();
const town={fogTownAt:()=>1,roadCenter:()=>0,roadHalfWidth:()=>8,groundHeightAt:()=>0,
 authoredExcludes:(_x,z)=>((z%64)+64)%64===8,concreteMaterial:fixtureMaterial,roadsideDark:fixtureMaterial,roadsideMetal:fixtureMaterial,roadsideRoof:fixtureMaterial,roadsideLamp:fixtureMaterial,roadsideGlow:glow};
assert(fogTownFixtures(town,0).every(f=>f.kind==='meter'));
const street=new THREE.Group();street.userData.ownedGeometries=[];addFogTownStreets(town,0,0,street);
assert.equal(street.userData.streetLamps?.length||0,0,'an excluded pole has no fixture or suspended wires');
street.traverse(o=>{if(o.geometry)for(let i=0;i<o.geometry.attributes.position.count;i++)assert(o.geometry.attributes.position.getY(i)<2,'surviving meters retain their own low geometry');});
for(const g of street.userData.ownedGeometries)g.dispose();
town.authoredExcludes=()=>true;const empty=new THREE.Group();empty.userData.ownedGeometries=[];addFogTownStreets(town,0,0,empty);
assert.equal(empty.children.length,0,'road reservations clear both town fixtures and overlaid sidewalk triangles');
fixtureMaterial.dispose();glow.dispose();
const reserved=Object.assign(Object.create(World.prototype),{authoredExcludes:(x,_z,margin=0)=>Math.abs(x)<4+margin});
const compound={x:110,z:0,angle:0,width:20,depth:30,colliders:[{center:[-105,1,0],halfExtents:[.2,1,65]}]};
assert(reserved.buildingConflictsWithAuthored(compound),'a distant campus fence must reserve the road even when the GLB origin is clear');
assert(!reserved.buildingConflictsWithAuthored({x:110,z:0,angle:0,width:20,depth:30,colliders:[{center:[0,4,0],halfExtents:[8,4,10]}]}),'unrelated roadside buildings remain available');
console.log(JSON.stringify({passed:true,upwardPavement:true,sharedRoadCells:true,extentAwareResidency:true,pooledCampusFixtures:true,sharedTownFixtureExclusion:true,compoundBoundsReservations:true}));
