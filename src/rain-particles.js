import {rainMaterial} from './render/weather-nodes.js';
import * as THREE from 'three';
import Alea from 'alea';

/** One draw, static 4,200-drop buffer. Only time/anchor/wind/intensity change.
 * Wrap world-space cells around the viewer: drops no longer follow the car. */
export function createRainParticles(seed,count=4200){
 const random=Alea('everwild-gpu-rain',seed),roots=new Float32Array(count*3),motion=new Float32Array(count*4);
 for(let i=0;i<count;i++){
  roots.set([random()*30,random()*18,random()*30],i*3);
  motion.set([.55+random()*.65,random(),random(),random()],i*4);
 }
 // Instanced ribbons give physical widths and tapered exposure profiles instead
 // of one-pixel hardware lines. Two triangles per drop; no CPU particle loop.
 const geometry=new THREE.InstancedBufferGeometry();geometry.instanceCount=count;
 geometry.setAttribute('position',new THREE.Float32BufferAttribute([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0],3));
 geometry.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));geometry.setIndex([0,1,2,0,2,3]);
 geometry.setAttribute('rainRoot',new THREE.InstancedBufferAttribute(roots,3));geometry.setAttribute('rainMotion',new THREE.InstancedBufferAttribute(motion,4));
 const uniforms={observerSpeed:{value:new THREE.Vector3()},rainTime:{value:0},rainWind:{value:0},rainDrift:{value:new THREE.Vector2()},rainAnchor:{value:new THREE.Vector3()}};
 const velocity=new THREE.Vector3();
 let lastTime=null;
 const material=rainMaterial(uniforms);
 const mesh=new THREE.Mesh(geometry,material);mesh.name='Exposure-shaped rain droplets';mesh.frustumCulled=false;mesh.visible=false;
 return {mesh,geometry,material,uniforms,update(time,anchor,wind,amount,light=1){
   const dt=lastTime===null?0:time-lastTime;lastTime=time;
   // Integrate changing wind. Multiplying a new velocity by elapsed world time
   // would teleport every drop whenever the weather changed.
   const speed=uniforms.observerSpeed.value;
   if(dt>0&&dt<.3){
     velocity.subVectors(anchor,uniforms.rainAnchor.value).divideScalar(dt);
     if(velocity.lengthSq()<65*65)speed.lerp(velocity,1-Math.exp(-dt*12));
     else speed.set(0,0,0);
   }else if(dt!==0)speed.set(0,0,0);
   if(dt<0||dt>.5)uniforms.rainDrift.value.set((time*.9)%30,(time*.4)%30);
   else{const d=uniforms.rainDrift.value;d.x=(d.x+dt*wind*4)%30;d.y=(d.y+dt*wind*1.8)%30;}
   uniforms.rainTime.value=time;uniforms.rainAnchor.value.copy(anchor);uniforms.rainWind.value=wind;material.opacity=(.42+.51*light)*amount;mesh.visible=amount>.0001;
 },dispose(){geometry.dispose();material.dispose();}};
}
