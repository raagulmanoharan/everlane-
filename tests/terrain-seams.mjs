import assert from 'node:assert/strict';
import {World} from '../src/world.js';
let seed=2166136261;for(const c of 'evergreen')seed=Math.imul(seed^c.charCodeAt(0),16777619);
const make=()=>Object.assign(Object.create(World.prototype),{seed:seed|0,size:64,treeCache:new Map(),buildingCache:new Map()});
for(const oz of [192,-2688,-5632]){
 const world=make(),left=world.terrainGeometry(0,oz,64,16),right=world.terrainGeometry(64,oz,64,16),a=left.attributes.position,b=right.attributes.position;
 const edge=new Map();for(let i=0;i<a.count;i++)if(Math.abs(a.getX(i)-32)<1e-5)edge.set(a.getZ(i).toFixed(4),a.getY(i));let matched=0;
 for(let i=0;i<b.count;i++)if(Math.abs(b.getX(i)+32)<1e-5){const y=edge.get(b.getZ(i).toFixed(4));assert.notEqual(y,undefined);assert(Math.abs(y-b.getY(i))<1e-5,'shared chunk boundary heights must match');matched++;}
 assert.equal(matched,17);left.dispose();right.dispose();
 const other=make();for(let z=oz-32;z<=oz+32;z+=4){const a=world.heightAt(32,z),b=other.heightAt(32,z);assert.equal(a,b,'same seed and world coordinate reproduce terrain regardless of chunk creation order');}
}
console.log(JSON.stringify({passed:true,checks:['shared chunk edge heights','different regions','seeded terrain reproducibility']}));
