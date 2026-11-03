import assert from 'node:assert/strict';
import * as THREE from 'three';
import {World} from '../src/world.js';
import {createRoadSignRenderer,ROAD_SIGN_DESIGNS} from '../src/strange-road-signs.js';
const context=new Proxy({}, {get:(o,k)=>k in o?o[k]:()=>{},set:(o,k,v)=>(o[k]=v,true)});
globalThis.document={createElement:()=>({getContext:()=>context,width:0,height:0})};
const w=Object.assign(Object.create(World.prototype),{seed:42,size:64});
const planner=w.roadSigns(),signs=[];
for(let i=-100;i<40;i++){const p=planner.at(i);if(p)signs.push(p);}
assert(signs.length>30,'more county signs along the drive');assert(planner.size<=128);
assert(signs.some(p=>p.index<6));assert(signs.some(p=>p.index>=6));
for(const p of signs){
 assert.deepEqual(p,planner.at(p.cell),'streaming revisits must reproduce sign positions and artwork');
 assert(Math.abs(p.x-w.roadCenter(p.z))-p.width/2>w.roadHalfWidth(p.z)+2,'keep the panel out of the drivable road');
 assert(!w.waterAt(p.x,p.z));assert(!w.branchExcludes(p.x,p.z,6));assert(!w.buildingAccess(p.side,p.z));
 assert(!w.authored().cluesNear(p.z,100).some(c=>Math.abs(c.z-p.z)<100),'keep strange signs apart from navigation clues');
 assert(planner.treeExcludes(p.x,p.z));
 const approach=new THREE.Vector3(w.roadCenter(p.z+45)-p.x,0,45).normalize();
 assert(new THREE.Vector3(Math.sin(p.heading),0,Math.cos(p.heading)).dot(approach)>.999,'county plate must face the road approach, including on bends');
}
// Render every design from its real templates, checking that both print faces
// point outward and the post cannot cover either face.
const renderer=createRoadSignRenderer(w),original=w.roadSigns;
for(let index=0;index<ROAD_SIGN_DESIGNS.length;index++){
 w.roadSigns=()=>({near:()=>[{x:0,y:0,z:0,index,heading:.51}]});const group=new THREE.Group();renderer.populate(group,0,0);
 const root=group.children[0];assert.equal(root.rotation.y,.51,'rotate supports and both print faces together');const faces=root.children.filter(o=>o.geometry.type==='PlaneGeometry'||o.geometry.userData.signFace);
 assert.equal(faces.length,2);assert.equal(faces[0].material,faces[1].material);assert(new THREE.Vector3(0,0,1).applyQuaternion(faces[1].quaternion).z<-.99);
 assert.equal(faces[0].material.side,THREE.FrontSide,'back lettering must use an outward face rather than mirrored double-sided text');
 const pole=root.children.find(o=>o.geometry.type==='CylinderGeometry');pole.geometry.computeBoundingBox();assert(pole.geometry.boundingBox.max.y<faces[0].position.y-faces[0].geometry.parameters.height/2);
}
assert.equal(renderer.state.templates,8);assert.equal(renderer.state.textures,8);renderer.dispose();w.roadSigns=original;
console.log(JSON.stringify({passed:true,signs:signs.length,designs:8,cache:planner.size,checks:['both faces','safe placement','clear sightlines','stable streaming','bounded resources']}));
