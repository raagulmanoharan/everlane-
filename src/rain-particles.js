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
 const material=new THREE.LineBasicMaterial({color:0xbfcbd4,transparent:true,opacity:0,depthWrite:false});
 material.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,uniforms);
  shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
   attribute vec2 rainMotion;uniform float rainTime,rainWind;uniform vec2 rainDrift;uniform vec3 rainAnchor;varying float vRainFade;
  `).replace('#include <begin_vertex>',`#include <begin_vertex>
   float velocity=rainMotion.x,endpoint=rainMotion.y;
   vec3 drift=vec3(rainDrift.x,-rainTime*22.*velocity,rainDrift.y);
   vec3 span=vec3(40.,28.,40.);
   transformed=mod(position+drift-rainAnchor+span*.5,span)-span*.5;
   // Cabin cut-out and soft bounds, instead of pushing drops onto a cylinder.
   float radial=length(transformed.xz),top=abs(transformed.y);
   vRainFade=smoothstep(2.5,4.2,radial)*(1.-smoothstep(14.,20.,radial))*(1.-smoothstep(11.,14.,top));
   vRainFade*=mix(.36,.85,fract(velocity*17.3))*(1.-endpoint*.55);
   float streak=.12+velocity*.19;
   transformed+=vec3(-rainWind*.65,1.,-rainWind*.18)*streak*endpoint;
   transformed+=rainAnchor;
  `);
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying float vRainFade;').replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.a*=vRainFade;');
 };
 material.customProgramCacheKey=()=> 'world-anchored-gpu-rain-v1';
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
