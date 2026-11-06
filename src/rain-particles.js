import {rainMaterial} from './render/weather-nodes.js';
import * as THREE from 'three';
import Alea from 'alea';

/** One draw, static 2,400-drop buffer. Only time/anchor/wind/intensity change.
 * Wrap world-space cells around the viewer: drops no longer follow the car. */
export function createRainParticles(seed,count=2400){
 const random=Alea('everwild-gpu-rain',seed),position=new Float32Array(count*6),motion=new Float32Array(count*4);
 for(let i=0;i<count;i++){
  const x=random()*40,y=random()*28,z=random()*40,v=.72+random()*.65;
  for(let end=0;end<2;end++){position.set([x,y,z],i*6+end*3);motion.set([v,end],i*4+end*2);}
 }
 const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(position,3));geometry.setAttribute('rainMotion',new THREE.BufferAttribute(motion,2));
 const uniforms={rainTime:{value:0},rainWind:{value:0},rainDrift:{value:new THREE.Vector2()},rainAnchor:{value:new THREE.Vector3()}};
 let lastTime=null;
 const material=rainMaterial(uniforms);
 const mesh=new THREE.LineSegments(geometry,material);mesh.frustumCulled=false;mesh.visible=false;
 return {mesh,geometry,material,uniforms,update(time,anchor,wind,amount){
   const dt=lastTime===null?0:time-lastTime;lastTime=time;
   // Integrate changing wind. Multiplying a new velocity by elapsed world time
   // would teleport every drop whenever the weather changed.
   if(dt<0||dt>.5)uniforms.rainDrift.value.set((time*.9)%40,(time*.4)%40);
   else{const d=uniforms.rainDrift.value;d.x=(d.x+dt*wind*4)%40;d.y=(d.y+dt*wind*1.8)%40;}
   uniforms.rainTime.value=time;uniforms.rainAnchor.value.copy(anchor);uniforms.rainWind.value=wind;material.opacity=.28*amount;mesh.visible=amount>.0001;
 },dispose(){geometry.dispose();material.dispose();}};
}
