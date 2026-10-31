import {neonPlan,neonPower} from './neon-state.js';
import * as THREE from 'three';

// Constant-falloff practicals represent diffuse reflected light, not a second
// luminous bulb. Remove their direct specular lobe so wet pavement cannot show
// a fictitious point-source reflection. The two existing spotlights are reused.
function installDiffuseBounceLighting(){
 const chunk=THREE.ShaderChunk.lights_fragment_begin;
 if(chunk.includes('practicalBounceSpecular'))return;
 const start=chunk.indexOf('#if ( NUM_SPOT_LIGHTS > 0 )'),end=chunk.indexOf('#if ( NUM_DIR_LIGHTS > 0 )',start);
 const call='RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';
 const section=chunk.slice(start,end);
 if(start<0||end<0||!section.includes(call))throw new Error('Unsupported Three.js spotlight shader layout');
 const diffuseOnly=`{
  vec3 practicalBounceSpecular=reflectedLight.directSpecular;
  #ifdef USE_CLEARCOAT
   vec3 practicalBounceClearcoat=clearcoatSpecularDirect;
  #endif
  #ifdef USE_SHEEN
   vec3 practicalBounceSheen=sheenSpecularDirect;
  #endif
  ${call}
  if(spotLight.decay==0.){
   reflectedLight.directSpecular=practicalBounceSpecular;
   #ifdef USE_CLEARCOAT
    clearcoatSpecularDirect=practicalBounceClearcoat;
   #endif
   #ifdef USE_SHEEN
    sheenSpecularDirect=practicalBounceSheen;
   #endif
  }
 }`;
 THREE.ShaderChunk.lights_fragment_begin=chunk.slice(0,start)+section.replace(call,diffuseOnly)+chunk.slice(end);
}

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

/** Diffuse pavement reflection aimed at a nearby lamp-facing facade.
 * The two frontage lights can perform this job when its lit surfaces are nearer than a commercial
 * frontage. Never light a house from an unpowered/distant fixture. */
export function streetBouncePlan(lot,lamps){
 const c=Math.cos(lot.angle||0),s=Math.sin(lot.angle||0),hw=lot.housing?.halfWidth||lot.width/2||8,hd=lot.depth/2;
 let best=null;
 for(const lamp of lamps){
  if(lamp.kind!=='street')continue;
  const dx=lamp.position[0]-lot.x,dz=lamp.position[2]-lot.z,lx=c*dx-s*dz,lz=s*dx+c*dz;
  // The reflection originates at pavement level, so it cannot create a
  // second unexplained pool on the road beneath a floating fill source.
  // Project to the nearest exterior face, including end and rear walls. A
  // light behind a house must never be aimed through it at the front facade.
  if(Math.abs(lx)<=hw&&Math.abs(lz)<=hd)continue;
  const x=THREE.MathUtils.clamp(lx,-hw,hw),z=THREE.MathUtils.clamp(lz,-hd,hd);
  const target=[lot.x+x*c+z*s,lot.y+2.7,lot.z-x*s+z*c],distance=Math.hypot(lamp.position[0]-target[0],lamp.position[2]-target[2]);
  if(distance<2||distance>32)continue;
  if(!best||distance<best.distance)best={role:'bounce',id:`bounce:${lamp.id}`,sourceId:lamp.id,position:[lamp.position[0],lamp.target[1]+.06,lamp.position[2]],target,distance,power:170*(1-THREE.MathUtils.smoothstep(distance,14,36))};
 }
 return best;
}

/** Six constant, unshadowed spotlights: two neon frontages, four practicals.
 * Billboards, campuses and residential streets share the practical pool. */
export function createNightLighting(scene,world){
 installDiffuseBounceLighting();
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
    timer=0;const candidates=[],lamps=[],homes=[];
    for(const chunk of world.chunks.values()){
     for(const lot of chunk.group.userData.buildings||[]){
      if(lot.housing)homes.push(lot);
      if(!['cafe','service','shop','hall','lodge','landmark'].includes(lot.type))continue;
      const distance=Math.hypot(lot.x-position.x,lot.z-position.z);if(distance<135)candidates.push({lot,distance});
     }
     for(const l of chunk.group.userData.streetLamps||[])lamps.push({id:l.id,kind:'street',position:[l.headX,l.headY-.1,l.z],target:[l.headX,l.y,l.z],power:260,range:32,angle:1.12,color:0xffc28b});
     lamps.push(...(chunk.group.userData.practicalLights||[]));
    }
    candidates.sort((a,b)=>a.distance-b.distance);
    for(const l of lamps){l.distance=Math.hypot(l.position[0]-position.x,l.position[2]-position.z);l.score=l.distance*(slots.some(s=>s.source?.id===l.id)?.82:1);}
    const chosen=lamps.filter(l=>l.distance<100).sort((a,b)=>a.score-b.score).slice(0,streets.length);
    // Share the frontage slots with broad, low-energy pavement bounce.
    const bounces=chosen.filter(l=>l.kind==='street').map(lamp=>homes.map(home=>streetBouncePlan(home,[lamp])).filter(Boolean).sort((a,b)=>a.distance-b.distance)[0]).filter(Boolean).sort((a,b)=>Math.hypot(a.target[0]-position.x,a.target[2]-position.z)-Math.hypot(b.target[0]-position.x,b.target[2]-position.z));
    const used=new Set(),receivers=candidates.map(c=>({role:'frontage',id:'frontage:'+(c.lot.id||`${c.lot.x}:${c.lot.z}`),lot:c.lot,score:c.distance*.9}));
    for(const bounce of bounces){if(used.has(bounce.sourceId))continue;used.add(bounce.sourceId);receivers.push({...bounce,score:Math.hypot(bounce.target[0]-position.x,bounce.target[2]-position.z)});}
    // Nearby residential reflection must outrank a commercial facade a block
    // away. The old unconditional commercial reservation starved this street.
    for(const receiver of receivers)if(targets.some(t=>t.id===receiver.id))receiver.score*=.85;
    targets=receivers.sort((a,b)=>a.score-b.score).slice(0,lights.length);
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
    const entry=targets[i];if(!entry){light.intensity=0;return;}
    if(entry.role==='bounce'){
     const parentIndex=slots.findIndex(s=>s.source?.id===entry.sourceId),parent=parentIndex>=0?slots[parentIndex]:null;
     if(!parent){light.intensity=0;return;}
     light.position.fromArray(entry.position);light.target.position.fromArray(entry.target);light.target.updateMatrixWorld();
     light.color.setHex(0xd9bd96);light.decay=0;light.distance=42;light.angle=1.35;light.penumbra=.95;
     const distance=Math.hypot(entry.position[0]-position.x,entry.position[2]-position.z);
     light.intensity=power*entry.power/Math.max(16,entry.distance*entry.distance+7)*parent.level*(1-THREE.MathUtils.smoothstep(distance,55,100));return;
    }
    const lot=entry.lot;light.decay=2;light.distance=36;light.angle=.94;light.penumbra=.75;
    rotation.set(0,lot.angle,0);origin.set(lot.x,lot.y,lot.z);
    point.set(0,3.15,-lot.depth/2-1).applyEuler(rotation).add(origin);light.position.copy(point);
    point.set(0,0,-lot.depth/2-7).applyEuler(rotation).add(origin);light.target.position.copy(point);light.target.updateMatrixWorld();
    light.color.setHex(lot.commercialStyle==='arcade'?0x53bcca:lot.commercialStyle==='diner'?0xff9476:0xffce8b);
    const fade=1-THREE.MathUtils.smoothstep(Math.hypot(lot.x-position.x,lot.z-position.z),95,135);
    const neon=neonPlan(lot);light.intensity=power*fade*(lot.settlement?380:650)*(neon?neonPower(neon.seed,state.elapsed||0):1);
   });
  },
  get state(){return{enabled,capacity:lights.length,active:lights.filter(l=>l.intensity>.001).length,streetCapacity:streets.length,streetActive:streets.filter(l=>l.intensity>1).length,frontageSources:targets.map((t,i)=>({role:t.role,id:t.id||t.lot?.id,intensity:lights[i].intensity,sourceId:t.sourceId,target:t.target})),streetTargets:slots.flatMap(s=>s.source?[s.source.id]:[]),sources:slots.flatMap((s,i)=>s.source?[{id:s.source.id,kind:s.source.kind,position:s.source.position,target:s.source.target,intensity:streets[i].intensity}]:[]),shadowMaps:0};},
  dispose(){for(const light of [...lights,...streets]){scene.remove(light,light.target);light.dispose();}},
 };
}
