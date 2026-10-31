import {neonPlan,neonPower} from './neon-state.js';
import * as THREE from 'three';

// A fixed pair of unshadowed lights, reused for the nearest occupied frontage.
// No light is allocated per building, and the shader light count stays constant.
export function createNightLighting(scene,world){
  const lights=Array.from({length:2},()=>{
    const light=new THREE.SpotLight(0xffbc76,0,30,.98,.85,2);
    light.castShadow=false;scene.add(light,light.target);return light;
  });
  // Four reusable street-light sources, independent of the frontage pool.
  const streets=Array.from({length:4},()=>{const l=new THREE.SpotLight(0xffc28b,0,24,.94,.85,2);l.castShadow=false;scene.add(l,l.target);return l;});
  let streetTargets=[];
  let timer=1,targets=[];
  const point=new THREE.Vector3(),origin=new THREE.Vector3(),rotation=new THREE.Euler();
  return {
    update(dt,position,state){
      timer+=dt;
      if(timer>=.25||dt===0){
        timer=0;const candidates=[];
        for(const chunk of world.chunks.values())for(const lot of chunk.group.userData.buildings||[]){
          if(!['cafe','service','shop','hall','lodge','landmark'].includes(lot.type))continue;
          const distance=Math.hypot(lot.x-position.x,lot.z-position.z);
          if(distance<135)candidates.push({lot,distance});
        }
        candidates.sort((a,b)=>a.distance-b.distance);targets=candidates.slice(0,2).map(c=>c.lot);
        const lamps=[];for(const chunk of world.chunks.values())for(const lamp of chunk.group.userData.streetLamps||[]){const distance=Math.hypot(lamp.headX-position.x,lamp.z-position.z);if(distance<75)lamps.push({...lamp,distance});}
        lamps.sort((a,b)=>a.distance-b.distance);streetTargets=lamps.slice(0,streets.length);
      }
      const darkness=1-THREE.MathUtils.clamp(state.daylight??1,0,1);
      const streetNight=1-THREE.MathUtils.smoothstep(state.daylight??1,.08,.42);
      streets.forEach((light,i)=>{const l=streetTargets[i];if(!l){light.intensity=0;return;}light.position.set(l.headX,l.headY-.10,l.z);light.target.position.set(l.headX,l.y,l.z);light.target.updateMatrixWorld();const distance=Math.hypot(l.headX-position.x,l.z-position.z);light.intensity=streetNight*230*(1-THREE.MathUtils.smoothstep(distance,34,75));});
      lights.forEach((light,i)=>{
        const lot=targets[i];if(!lot){light.intensity=0;return;}
        rotation.set(0,lot.angle,0);origin.set(lot.x,lot.y,lot.z);
        point.set(0,3.15,-lot.depth/2-1).applyEuler(rotation).add(origin);light.position.copy(point);
        point.set(0,0,-lot.depth/2-9).applyEuler(rotation).add(origin);light.target.position.copy(point);light.target.updateMatrixWorld();
        light.color.setHex(lot.commercialStyle==='arcade'?0x53bcca:lot.commercialStyle==='diner'?0xff9476:0xffce8b);
        const fade=1-THREE.MathUtils.smoothstep(Math.hypot(lot.x-position.x,lot.z-position.z),95,135);
        const neon=neonPlan(lot);light.intensity=darkness*fade*(lot.settlement?110:250)*(neon?neonPower(neon.seed,state.elapsed||0):1);
      });
    },
    get state(){return {capacity:lights.length,active:lights.filter(l=>l.intensity>1).length,streetCapacity:streets.length,streetActive:streets.filter(l=>l.intensity>1).length,streetTargets:streetTargets.map(l=>l.id),shadowMaps:0};},
    dispose(){for(const light of [...lights,...streets]){scene.remove(light,light.target);light.dispose();}},
  };
}
