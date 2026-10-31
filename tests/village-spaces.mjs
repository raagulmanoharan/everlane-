import assert from 'node:assert/strict';
import * as THREE from 'three';
import {addVillageSpaces} from '../src/village-spaces.js';
import {World} from '../src/world.js';
import {getBarrierCells} from '../src/roadside.js';

// Mirrored, sloping commons must retain upward faces and follow the terrain.
for(const side of [-1,1])for(const form of ['green','market_square','forecourt']){
  const paving=new THREE.MeshStandardMaterial(),other=new THREE.MeshStandardMaterial();
  const group=new THREE.Group();group.userData.ownedGeometries=[];
  const c={id:'commons',z:64,side,near:7.15,far:24.8,halfLength:12.2,form};
  const world={placesNear:()=>[{id:'place:v',commons:c}],roadCenter:z=>Math.sin(z/90)*3,
    roadHalfWidth:()=>4.9,groundHeightAt:(x,z)=>x*.03+z*.02,
    buildingLotsNear:()=>[{type:'hall',villageId:'v',offset:30,depth:8}],
    concreteMaterial:paving,roadsideDark:other,roadsideMetal:other,roadsideRoof:other,roadsideLamp:other};
  addVillageSpaces(world,0,64,group);
  assert.equal(group.userData.villageSpaces.length,1);
  let surfaceVertices=0;
  for(const mesh of group.children){
    const p=mesh.geometry.attributes.position,n=mesh.geometry.attributes.normal;
    for(let i=0;i<p.count;i++)if(mesh.material===paving&&Math.abs(n.getY(i))>.9&&Math.abs(p.getY(i)-world.groundHeightAt(p.getX(i),p.getZ(i)+64)-.045)<1e-4){
      assert(n.getY(i)>.9,'mirrored paving must face upward');surfaceVertices++;
      assert(Math.abs(p.getX(i)-world.roadCenter(p.getZ(i)+64))>6.5,'public space must clear carriageway');
    }
  }
  assert(surfaceVertices>100);
  let disposed=0;for(const g of group.userData.ownedGeometries)g.addEventListener('dispose',()=>disposed++);
  World.prototype.release.call({scene:new THREE.Scene()}, {group});
  assert.equal(disposed,group.userData.ownedGeometries.length);
  paving.dispose();other.dispose();
}
let seed=2166136261;for(const c of 'evergreen')seed=Math.imul(seed^c.charCodeAt(0),16777619);
const world=Object.assign(Object.create(World.prototype),{seed:seed|0,size:64,treeCache:new Map(),buildingCache:new Map()});
const village=world.placesNear(-1445,200).find(p=>p.type==='village'),c=village.commons;
assert(!getBarrierCells(world,c.z-c.halfLength,c.z+c.halfLength).some(cell=>cell.side===c.side),'commons frontage must remain open');
assert(world.villageSpaceAt(world.roadCenter(c.z)+c.side*(c.near+c.far)/2,c.z),'vegetation must not invade the common');
console.log(JSON.stringify({passed:true,forms:3,sides:2,groundContact:true,openFrontage:true,ownedGeometryDisposed:true}));
