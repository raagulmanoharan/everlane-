import {attribute,vec4} from 'three/tsl';
import {silhouetteFade} from './render/detail-nodes.js';
import {MeshBasicNodeMaterial} from 'three/webgpu';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {AUTHORED_DISCOVERIES} from './authored-discovery-plans.js';

// Lightweight recognition shells. Interiors, windows, cables and equipment
// are intentionally absent: never duplicate a whole detailed campus at distance.
// These dimensions follow the actual authored structures, not catalogue bounds.
// The complete shell owns distance only while its detailed site is absent.
// Atmosphere must never turn either representation into a dotted stencil.
function silhouetteGeometry(p,lanternFinish=false){
 const parts=[],add=(g,tone=0x20272d)=>{const source=g.index?g.toNonIndexed():g,part=new THREE.BufferGeometry();part.setAttribute('position',source.getAttribute('position').clone());
  if(lanternFinish){
   const c=new THREE.Color(tone);
   if(tone===0xe2bc81)c.multiplyScalar(3.4); // Lamp glass, not a new light.
   const colors=new Float32Array(part.attributes.position.count*3);
   for(let i=0;i<colors.length;i+=3){colors[i]=c.r;colors[i+1]=c.g;colors[i+2]=c.b;}
   part.setAttribute('color',new THREE.BufferAttribute(colors,3));
  }
  parts.push(part);if(source!==g)source.dispose();g.dispose();};
 const box=(x,y,z,w,h,d)=>{const g=new THREE.BoxGeometry(w,h,d);g.translate(x,y,z);add(g);};
 const cyl=(x,y,z,rt,rb,h,tone)=>{const g=new THREE.CylinderGeometry(rt,rb,h,16);g.translate(x,y,z);add(g,tone);};
 const dome=(x,y,z,r,h)=>{const g=new THREE.SphereGeometry(1,24,10,0,Math.PI*2,0,Math.PI/2);g.scale(r,h,r);g.translate(x,y,z);add(g);};
 const beam=(a,b,r=.2)=>{const u=new THREE.Vector3(...a),v=new THREE.Vector3(...b),delta=v.clone().sub(u),g=new THREE.CylinderGeometry(r,r,delta.length(),5);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize()));g.translate((u.x+v.x)/2,(u.y+v.y)/2,(u.z+v.z)/2);add(g);};
 const records=(x,z)=>{box(x-3,4.9,z+1,21,9.8,21);box(x+10,9.6,z+3,6.8,19.2,10);};
 const hall=h=>{
  const {x,z,width:w,depth:d,height:H,portalWidth:pw,portalHeight:ph}=h;
  for(const s of [-1,1])box(x+s*(w/2-.6),H/2,z,1.2,H,d);
  for(const zz of [z-d/2,z+d/2]){const wing=(w-pw)/2;for(const s of [-1,1])box(x+s*(pw/2+wing/2),H/2,zz,wing,H,1.25);box(x,(H+ph)/2,zz,w,H-ph,1.25);}
  box(x,H+.28,z,w+1.6,.65,d+1.6);
 };
 if(p.campus?.hall)hall(p.campus.hall);
 switch(p.id){
  // Keep the documented limewashed shaft and warm lamp present in the
  // cheapest silhouette, not only after the nearby mesh has streamed in.
  case'keeper_pier':cyl(14,28,79,4.8,7.3,55,0x6f7a76);cyl(14,59.1,79,3.8,3.8,4.4,0xe2bc81);cyl(14,63.1,79,0,5.2,3.2,0x343b3a);box(-1,2.8,67,14,5.6,11);box(0,-.44,22,7.5,1.12,112);break;
  case'north_observatory':cyl(0,11.8,25,28,28,22.4);dome(0,23.7,25,28,29);box(0,4.9,-13,24,9.8,22);records(-45,80);records(57,25);cyl(-45,10.9,58,2.6,2.6,21.8);dome(-45,22.2,58,4,4);box(-54,13.8,25,32,6.9,13);break;
  case'last_mile_overlook':
   for(const [x,z,w,h]of[[-35,22,28,58],[36,35,22,46]]){for(const s of[-1,1])box(x+s*(w/2+2),h/2,z,5,h,8);box(x,h-1.8,z,w+9,4.5,8);}
   for(const x of[-69,69]){for(let z=-14;z<=60;z+=18)box(x,10.5,z,2.8,21,3);box(x,22,22,11,.8,91);}records(-63,-49);break;
  case'reservoir_steps':box(20,22.4,48,18,46.8,20);box(-36,6.2,-6,58,12.4,27);for(const x of[-48,-30,-12,6]){for(const s of[-1,1])box(x+s*7.8,9.7,34,1.9,19.4,4.8);box(x,21.2,34,19,1.2,7);}break;
  case'orchard_screen':box(0,22,82,82,42,1.2);for(const x of[-38,-19,0,19,38])beam([x,.5,94],[x,42.5,82.7],.25);box(-67,3,-43,19,6,14);break;
  case'departure_court':box(0,9.5,61,142,19,34);box(0,12.3,2,151,.3,74);for(const x of[-70,-50,-30,-10,10,30,50,70])for(const z of[-30,29])box(x,5.5,z,.95,11,1.15);box(76,17,60,8,34,10);break;
  case'relay_garden':
   for(const[x,z,h]of[[2,56,82],[-63,43,51]]){for(const[dx,dz]of[[-2,-2],[2,-2],[2,2],[-2,2]])beam([x+dx,0,z+dz],[x+dx*.12,h,z+dz*.12],.16);for(let y=0;y<h-5;y+=10){const r=2*(1-y/h*.88);for(const s of[-1,1])beam([x-r,y,z+s*r],[x+r,y+10,z+s*r],.09);}}
   for(const[x,z,r,h]of[[39,55,16,24],[-48,52,12,18]]){const pts=Array.from({length:6},(_,i)=>new THREE.Vector2(r*i/5,(i/5)**2*r*.28)),g=new THREE.LatheGeometry(pts,20);g.rotateX(-Math.PI*.68);g.translate(x,h,z);add(g);for(const s of[-1,1])beam([x+s*5,.2,z-5],[x,h,z],.3);}
   records(-40,12);box(29,4.9,22,40,9.8,26);break;
  case'blue_hour_lido':box(0,7.2,70,142,14.4,24);for(const x of[-58,58])box(x,1.5,16,20,3,52);break;
  case'echo_underpass':box(0,15,12,146,1.6,43);for(const x of[-65,-44,-22,22,44,65])box(x,6.8,12,1.7,13.6,3.4);for(const x of[-53,-32,-12,12,32,53])box(x,2.1,6,3.7,3.7,7);records(-60,68);break;
  case'winter_conservatory':cyl(0,9,24,24,24,16.5);dome(0,17.3,24,24,22);for(const x of[-49,49])box(x,6.2,27,50,12.4,31);box(0,4.8,-5,17,9.6,17);box(-78,8.25,65,26,16.5,22);for(const x of[97,115])for(let z=-18;z<56;z+=10)box(x,5.5,z,.7,11,.7);box(106,11,18,19,.4,78);break;
 }
 const g=mergeGeometries(parts,false);parts.forEach(part=>part.dispose());g.computeBoundingSphere();return g;
}
export function createDiscoverySilhouettes(world){
 const material=new MeshBasicNodeMaterial({color:0x20272d,fog:true,side:THREE.DoubleSide,transparent:true,depthWrite:true});
 material.forceSinglePass=true;
 material.defines={PERSISTENT_SCENERY:1};
 silhouetteFade(material,800,1100);
 const entries=[];let disposed=false,lanternMaterial;
 return{
  async prepare(){for(const {id}of AUTHORED_DISCOVERIES){
   if(disposed)return;
   // Native forest impostors already own every tree at NS-11.
   if(id==='hollow_grove'||id==='sad_hill')continue;
   const p=world.authored().plan(id),lanternFinish=Boolean(world.coastalPilot&&id==='keeper_pier');
   if(lanternFinish&&!lanternMaterial){
    lanternMaterial=new MeshBasicNodeMaterial({fog:true,side:THREE.DoubleSide,transparent:true,depthWrite:true});
    lanternMaterial.forceSinglePass=true;lanternMaterial.defines={PERSISTENT_SCENERY:1};
    lanternMaterial.colorNode=vec4(attribute('color','vec3'),1);
    silhouetteFade(lanternMaterial,800,1100);
   }
   const g=silhouetteGeometry(p,lanternFinish),mesh=new THREE.Mesh(g,lanternFinish?lanternMaterial:material);mesh.position.set(p.x,p.y,p.z);mesh.rotation.y=p.angle;mesh.visible=false;mesh.name='Distant '+p.name;world.scene.add(mesh);entries.push({p,mesh});
   await new Promise(resolve=>setTimeout(resolve,0));
  }},
  update(position){for(const {p,mesh}of entries){
   const distance=Math.hypot(position.x-p.x,position.z-p.z);
   // Use the same real residency event as the entire detailed campus. A proxy
   // must not show through its windows, or vanish before the hero is admitted.
   mesh.visible=!world.authoredSiteInstances?.has(p.id)&&distance<1100+mesh.geometry.boundingSphere.radius;
  }},
  get state(){return{batches:entries.length,visible:entries.filter(e=>e.mesh.visible).length,triangles:entries.reduce((n,e)=>n+e.mesh.geometry.attributes.position.count/3,0),detailOwnership:'complete authored site'};},
  dispose(){disposed=true;for(const {mesh}of entries){world.scene.remove(mesh);mesh.geometry.dispose();}entries.length=0;material.dispose();lanternMaterial?.dispose();}
 };
}
