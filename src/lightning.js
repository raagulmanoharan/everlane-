import {FlashLight} from './render/practical-lights.js';
import * as THREE from 'three';
/** One reusable distant channel and one unshadowed light; no capture or shadow rebakes. */
export function createLightning(scene){
 const positions=new Float32Array(192*3),geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));geometry.setDrawRange(0,0);
 const material=new THREE.LineBasicMaterial({color:new THREE.Color(3.2,3.7,4.5),transparent:true,opacity:0,depthWrite:false,fog:false});
 const bolt=new THREE.LineSegments(geometry,material);bolt.frustumCulled=false;bolt.visible=false;scene.add(bolt);
 const light=new FlashLight(0xcbdcff,0);light.castShadow=false;scene.add(light,light.target);let lastId=null;
 function build(event,anchor){
  let state=event.seed||1;const random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
  const base=new THREE.Vector3(event.x,anchor.y+8,event.z),up=base.clone().add(new THREE.Vector3((random()-.5)*80,340,0));let used=0;
  const segment=(a,b)=>{if(used+2>192)return;positions.set(a.toArray(),used++*3);positions.set(b.toArray(),used++*3);};
  let previous=up.clone();for(let i=1;i<=22;i++){const t=i/22,next=up.clone().lerp(base,t);next.x+=(random()-.5)*29;next.z+=(random()-.5)*24;segment(previous,next);
   if(i===8||i===14){let branch=next.clone();for(let j=0;j<6;j++){const end=branch.clone().add(new THREE.Vector3((random()-.5)*28,-15-random()*12,(random()-.5)*21));segment(branch,end);branch=end;}}
   previous=next;
  }
  geometry.attributes.position.needsUpdate=true;geometry.setDrawRange(0,used);
 }
 return{light,update(storm,anchor){const event=storm?.event,flash=storm?.flash||0;light.intensity=flash*1.5;bolt.visible=!!event&&!event.cloudOnly&&flash>.008;material.opacity=flash*.9;
   if(event){if(event.id!==lastId){lastId=event.id;if(!event.cloudOnly)build(event,anchor);}light.position.set(event.x,event.y,event.z);light.target.position.copy(anchor);light.target.updateMatrixWorld();}
  },get state(){return{flash:light.intensity/1.5,channelVisible:bolt.visible,lights:1,shadowMaps:0,vertices:geometry.drawRange.count};},dispose(){scene.remove(bolt,light,light.target);geometry.dispose();material.dispose();}};
}
