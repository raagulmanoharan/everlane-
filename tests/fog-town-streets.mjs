import assert from 'node:assert/strict';
import * as THREE from 'three';
import {addFogTownStreets,fogTownFixtures} from '../src/fog-town-streets.js';
const concrete=new THREE.MeshStandardMaterial(),metal=new THREE.MeshStandardMaterial(),glow=new THREE.SpriteMaterial();
const world={fogTownAt:()=>1,roadCenter:z=>Math.sin(z/100)*2,roadHalfWidth:()=>4.9,groundHeightAt:(x,z)=>x*.04+z*.015,concreteMaterial:concrete,roadsideDark:metal,roadsideMetal:metal,roadsideRoof:metal,roadsideLamp:metal,roadsideGlow:glow};
const group=new THREE.Group();group.userData.ownedGeometries=[];addFogTownStreets(world,0,64,group);
const paving=group.children.find(m=>m.material===concrete).geometry;
for(let i=0;i<paving.attributes.position.count;i++){
 const p=paving.attributes.position,n=paving.attributes.normal,x=p.getX(i),z=p.getZ(i)+64;
 assert(Math.abs(p.getY(i)-world.groundHeightAt(x,z)-.025)<1e-5);assert(n.getY(i)>.9);assert(Math.abs(x-world.roadCenter(z))>6.6);
}
const fixtures=fogTownFixtures(world,64);assert.equal(fixtures.length,3);
assert.equal(group.userData.streetLamps.length,1,'town pole must register a real light');
const source=group.userData.streetLamps[0];assert.equal(source.id,fixtures[0].id);assert.equal(source.headX,fixtures[0].x-1.25);assert(Math.abs(source.headY-world.groundHeightAt(source.x,source.z)-6.54)<1e-10);
for(const f of fixtures){assert(Math.abs(f.x-world.roadCenter(f.z))-f.halfExtents[0]>world.roadHalfWidth(f.z)+2);assert(Math.abs(f.y-f.halfExtents[1]-world.groundHeightAt(f.x,f.z))<1e-10);}
assert.deepEqual(fogTownFixtures(world,64),fixtures);assert.deepEqual(fogTownFixtures({...world,fogTownAt:()=>0},64),[]);
for(const g of group.userData.ownedGeometries)g.dispose();concrete.dispose();metal.dispose();glow.dispose();
console.log(JSON.stringify({passed:true,upwardPaving:true,groundContact:true,fixtureClearance:true,stableFixtures:fixtures.length}));
