import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import * as THREE from 'three';
import {getPavementCells,pavementQuads,PAVEMENT_HEIGHT} from '../src/paving.js';
import {addVillagePavement} from '../src/surfaces.js';
import {createPhysics} from '../src/physics.js';

const {vehicleConfig}=JSON.parse(readFileSync(new URL('../public/assets/uploaded-car-surfaces.json',import.meta.url),'utf8'));
const terrain={heightAt:(x,z)=>x*.018+z*.025,roadCenter:z=>Math.sin(z/85)*8,
  regionAt:z=>({weights:{village:z<100?1:.3}}),buildingAccess:(side,z)=>side>0&&z>=60&&z<=68,
  concreteMaterial:new THREE.MeshStandardMaterial()};
const group=new THREE.Group();group.userData.ownedGeometries=[];
const ox=12,oz=64;addVillagePavement(terrain,ox,oz,group);
const cells=getPavementCells(terrain,32,96),rendered=group.children[0].geometry.attributes.position.array;
const expected=cells.flatMap(cell=>pavementQuads(cell).flatMap(face=>face.flatMap(([x,y,z])=>[x-ox,y,z-oz])));
assert.equal(rendered.length,expected.length);
for(let i=0;i<rendered.length;i++)assert(Math.abs(rendered[i]-expected[i])<1e-5,'visual and collision descriptors must agree in world space');
for(const cell of cells){
  assert(![cell.z,cell.z+1,cell.z+2].some(z=>terrain.buildingAccess(cell.side,z)),'driveways must contain no pavement');
  for(const [x,y,z] of cell.points){
    assert(Math.abs(y-terrain.heightAt(x,z)-PAVEMENT_HEIGHT)<1e-10,'pavement must stay 11 cm above its own sloping ground');
    assert(Math.abs(x-terrain.roadCenter(z))>=8.63-1e-10,'pavement must not change road height');
  }
}
const adjacent=[...getPavementCells(terrain,-32,32),...getPavementCells(terrain,32,96)];
assert.equal(new Set(adjacent.map(c=>`${c.side}:${c.z}`)).size,adjacent.length,'adjacent chunks must not overlap');
assert.equal(getPavementCells(terrain,104,128).length,0,'countryside must stay unpaved');
group.userData.ownedGeometries.forEach(g=>g.dispose());terrain.concreteMaterial.dispose();

// Exercise the actual uploaded-car wheel track and Rapier raycasts: right wheels
// rest on the sidewalk while left wheels remain on the carriageway.
const flat={heightAt:()=>0,roadCenter:()=>0,regionAt:()=>({weights:{village:1}}),buildingAccess:(_side,z)=>Math.abs(z)<5};
const parked=await createPhysics(flat,8.35,20,vehicleConfig);
for(let i=0;i<600;i++)parked.step(1/60,new Set());
const contacts=vehicleConfig.wheels.map((wheel,i)=>{
  assert(parked.vehicle.wheelIsInContact(i),'all four wheels must settle');
  const point=parked.vehicle.wheelContactPoint(i);
  assert(Math.abs(point.y-(wheel.x>0?PAVEMENT_HEIGHT:0))<1e-5,'wheel must rest on the rendered surface');
  return {wheel:i,x:point.x,y:point.y,z:point.z};
});parked.dispose();

// Turn across the road and drive through the existing driveway opening. A
// misplaced curb/collider would lift, stop or deflect this full-sized chassis.
const crossing=await createPhysics(flat,0,0,vehicleConfig);
crossing.body.setRotation({x:0,y:Math.sin(-Math.PI/4),z:0,w:Math.cos(-Math.PI/4)},true);
for(let i=0;i<240;i++)crossing.step(1/60,new Set());
let maxContactHeight=0,minClearance=Infinity,samplesInOpening=0;
// Allow the combustion drivetrain its launch ramp; crossing is distance-based.
for(let i=0;i<240&&crossing.body.translation().x<13;i++){
  crossing.step(1/60,new Set(['gas']));
  const p=crossing.body.translation();minClearance=Math.min(minClearance,p.y);
  for(let w=0;w<4;w++)if(crossing.vehicle.wheelIsInContact(w)){
    const point=crossing.vehicle.wheelContactPoint(w);
    if(point.x>8.63&&point.x<10.00){samplesInOpening++;maxContactHeight=Math.max(maxContactHeight,Math.abs(point.y));}
  }
}
const finish={...crossing.body.translation()};crossing.dispose();
assert(finish.x>12&&Math.abs(finish.z)<.05,'car must cross the open driveway without being blocked or deflected');
assert(samplesInOpening>10&&maxContactHeight<1e-5,'opening raycasts must hit ground, not an invisible sidewalk');
assert(minClearance>.8,'crossing must retain wheel support');
const result={passed:['shared visual/collider slabs','sloped sidewalk height','driveway exclusions','chunk boundaries without overlap','actual car wheel contacts on sidewalk','actual car crossing open driveway'],contacts,driveway:{finish,samplesInOpening,maxContactHeight,minClearance}};
writeFileSync(new URL('../artifacts/pavement-physics-results.json',import.meta.url),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify(result,null,2));
