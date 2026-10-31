import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createLiminalKit} from '../src/liminal-kit.js';
globalThis.document={createElement(){return {getContext(){return new Proxy({}, {get(t,k){return t[k]??(()=>{});},set(t,k,v){t[k]=v;return true;}})}}}};
const roll=id=>{let h=2166136261;for(const c of String(id))h=Math.imul(h^c.charCodeAt(0),16777619);return (h>>>0)/4294967296};
const ids=Array.from({length:1000},(_,i)=>`place:rural:${i}:detail:0`),yes=ids.find(id=>roll(id)<.3),no=ids.find(id=>roll(id)>=.3);assert(yes&&no);
for(const kind of ['dry_fountain','play_structure','watchtower']){
 const element={id:no,kind,z:0,side:1,offset:25,width:8,height:24,radius:4,footprintRadius:10};
 const world={stoneTexture:new THREE.Texture(),roadCenter:()=>0,roadHeight:()=>0,heightAt:()=>0,placesNear:()=>[{elements:[element]}]},kit=createLiminalKit(world);
 const capture=id=>{element.id=id;const g=new THREE.Group();g.userData.ownedGeometries=[];kit.populate(g,0,0);const verts=g.userData.ownedGeometries.reduce((n,mesh)=>n+mesh.attributes.position.count,0),solids=kit.collidersNear(0).length;g.userData.ownedGeometries.forEach(x=>x.dispose());return{verts,solids}};
 const ordinary=capture(no),special=capture(yes);assert.deepEqual(special,ordinary,`${kind} IDs must not inject unrelated independent discoveries`);assert.deepEqual(capture(yes),special,'same site produces identical detail');kit.dispose();world.stoneTexture.dispose();
}
console.log(JSON.stringify({passed:true,checks:['legacy random detail injection retired','stable historical landmark geometry','matching historical colliders']}));
