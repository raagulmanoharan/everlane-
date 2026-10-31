import {neonPlan,neonPower} from './neon-state.js';
import * as THREE from 'three';

// Photocell response shared by visible lenses and their actual surface lights.
export function practicalLightLevel(state={}){
 const night=1-THREE.MathUtils.smoothstep(state.daylight??1,.08,.65);
 const overcast=THREE.MathUtils.smoothstep(state.cloudCover??0,.65,.98)*.30+THREE.MathUtils.clamp(state.mist??0,0,1)*.14;
 return THREE.MathUtils.clamp(Math.max(night,overcast),0,1);
}

/** Attach local-space fixture descriptions to a streamed world chunk. No lights
 * are created here; transformed fixtures enter the same four-source pool. */
export function registerPracticalLights(group,object,origin){
 const c=Math.cos(origin.angle||0),s=Math.sin(origin.angle||0);
 const transform=([x,y,z])=>[origin.x+x*c+z*s,origin.y+y,origin.z-x*s+z*c];
 for(const [i,lamp]of (object.userData.practicalLights||[]).entries()){
  (group.userData.practicalLights||=[]).push({...lamp,id:`${origin.id}:light:${i}`,position:transform(lamp.position),target:transform(lamp.target)});
 }
}

/** Six constant, unshadowed spotlights: two neon frontages, four practicals.
 * Billboards, campuses and residential streets share the practical pool. */
export function createNightLighting(scene,world){
 const make=()=>{const l=new THREE.SpotLight(0xffc28b,0,36,.94,.75,2);l.castShadow=false;scene.add(l,l.target);return l;};
 const lights=Array.from({length:2},make),streets=Array.from({length:4},make);
 const slots=streets.map(()=>({source:null,pending:null,level:0}));
 let timer=1,targets=[],enabled=true;
 const point=new THREE.Vector3(),origin=new THREE.Vector3(),rotation=new THREE.Euler();
 return {
  setEnabled(value){enabled=!!value;},
  update(dt,position,state){
   timer+=dt;
   if(timer>=.25||dt===0){
    timer=0;const candidates=[],lamps=[];
    for(const chunk of world.chunks.values()){
     for(const lot of chunk.group.userData.buildings||[]){
      if(!['cafe','service','shop','hall','lodge','landmark'].includes(lot.type))continue;
      const distance=Math.hypot(lot.x-position.x,lot.z-position.z);if(distance<135)candidates.push({lot,distance});
     }
     for(const l of chunk.group.userData.streetLamps||[])lamps.push({id:l.id,kind:'street',position:[l.headX,l.headY-.1,l.z],target:[l.headX,l.y,l.z],power:260,range:32,angle:.94,color:0xffc28b});
     lamps.push(...(chunk.group.userData.practicalLights||[]));
    }
    candidates.sort((a,b)=>a.distance-b.distance);targets=candidates.slice(0,2).map(c=>c.lot);
    for(const l of lamps){l.distance=Math.hypot(l.position[0]-position.x,l.position[2]-position.z);l.score=l.distance*(slots.some(s=>s.source?.id===l.id)?.82:1);}
    const chosen=lamps.filter(l=>l.distance<100).sort((a,b)=>a.score-b.score).slice(0,streets.length);
    const retained=new Set();
    for(const slot of slots){const match=chosen.find(l=>l.id===slot.source?.id);if(match){slot.source=match;slot.pending=match;retained.add(match.id);}else slot.pending=null;}
    const waiting=chosen.filter(l=>!retained.has(l.id));
    for(const slot of slots)if(!slot.pending)slot.pending=waiting.shift()||null;
   }
   const power=enabled?practicalLightLevel(state):0;
   streets.forEach((light,i)=>{
    const slot=slots[i],switching=slot.source?.id!==slot.pending?.id;
    if(dt===0){slot.source=slot.pending;slot.level=slot.source?1:0;}
    else if(switching){slot.level=Math.max(0,slot.level-dt*5);if(slot.level===0)slot.source=slot.pending;}
    else slot.level=Math.min(1,slot.level+dt*3);
    const l=slot.source;if(!l){light.intensity=0;return;}
    light.position.fromArray(l.position);light.target.position.fromArray(l.target);light.target.updateMatrixWorld();
    light.color.setHex(l.color??0xffc28b);light.distance=l.range??36;light.angle=l.angle??.94;light.penumbra=l.penumbra??.75;
    const distance=Math.hypot(l.position[0]-position.x,l.position[2]-position.z);
    light.intensity=power*(l.power??1000)*slot.level*(1-THREE.MathUtils.smoothstep(distance,55,100));
   });
   lights.forEach((light,i)=>{
    const lot=targets[i];if(!lot){light.intensity=0;return;}
    rotation.set(0,lot.angle,0);origin.set(lot.x,lot.y,lot.z);
    point.set(0,3.15,-lot.depth/2-1).applyEuler(rotation).add(origin);light.position.copy(point);
    point.set(0,0,-lot.depth/2-7).applyEuler(rotation).add(origin);light.target.position.copy(point);light.target.updateMatrixWorld();
    light.color.setHex(lot.commercialStyle==='arcade'?0x53bcca:lot.commercialStyle==='diner'?0xff9476:0xffce8b);
    const fade=1-THREE.MathUtils.smoothstep(Math.hypot(lot.x-position.x,lot.z-position.z),95,135);
    const neon=neonPlan(lot);light.intensity=power*fade*(lot.settlement?380:650)*(neon?neonPower(neon.seed,state.elapsed||0):1);
   });
  },
  get state(){return{enabled,capacity:lights.length,active:lights.filter(l=>l.intensity>1).length,streetCapacity:streets.length,streetActive:streets.filter(l=>l.intensity>1).length,streetTargets:slots.flatMap(s=>s.source?[s.source.id]:[]),sources:slots.flatMap((s,i)=>s.source?[{id:s.source.id,kind:s.source.kind,position:s.source.position,target:s.source.target,intensity:streets[i].intensity}]:[]),shadowMaps:0};},
  dispose(){for(const light of [...lights,...streets]){scene.remove(light,light.target);light.dispose();}},
 };
}
