import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createLiminalKit} from '../src/liminal-kit.js';
globalThis.document={createElement(){return {getContext(){return new Proxy({}, {get(target,key){return target[key]??(()=>{});},set(target,key,value){target[key]=value;return true;}});}};}};
const kinds=['tunnel_shell','overpass_deck','dry_fountain','play_structure','strange_billboard','watchtower'];
for(const kind of kinds){
 const element={id:kind,kind,z:0,side:1,offset:kind==='tunnel_shell'?11.8:kind==='overpass_deck'?14:25,width:kind==='tunnel_shell'?23.6:kind==='overpass_deck'?28:8,length:kind==='tunnel_shell'?34:9,clearance:6.8,footprintRadius:10};
 const world={stoneTexture:new THREE.Texture(),roadCenter:()=>0,roadHeight:()=>0,heightAt:()=>0,placesNear:()=>[{elements:[element]}]};
 const kit=createLiminalKit(world),group=new THREE.Group();group.userData.ownedGeometries=[];kit.populate(group,0,0);
 assert(group.children.length>0,`${kind} should render`);assert(group.userData.ownedGeometries.length>0);
 for(const g of group.userData.ownedGeometries){for(const v of g.attributes.position.array)assert(Number.isFinite(v),`${kind} contains non-finite vertices`);g.dispose();}
 const colliders=kit.collidersNear(0,96);assert(colliders.length>0,`${kind} needs collision`);
 if(kind==='tunnel_shell'||kind==='overpass_deck')for(const box of colliders){if(box.y-box.halfExtents[1]<3)assert(Math.abs(box.x)-box.halfExtents[0]>8.1,`${kind} blocks the road`);else assert(box.y-box.halfExtents[1]>6,`${kind} roof clearance too low`);}
 kit.dispose();world.stoneTexture.dispose();
}
console.log(JSON.stringify({passed:true,kinds,checks:['finite chunk geometry','driveable road clearance','landmark colliders','resources disposed']}));
