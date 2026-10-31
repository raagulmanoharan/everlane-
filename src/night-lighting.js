import {neonPlan,neonPower} from './neon-state.js';
import * as THREE from 'three';

const nightAmount=daylight=>1-THREE.MathUtils.smoothstep(daylight??1,.08,.48);
const fade=(distance,near,far)=>1-THREE.MathUtils.smoothstep(distance,near,far);

/** Fixed source pools: streaming never adds lights or recompiles material light counts. */
export function createNightLighting(scene,world){
  function spot(color,range,angle){const l=new THREE.SpotLight(color,0,range,angle,.75,2);l.castShadow=false;scene.add(l,l.target);return l;}
  const lights=Array.from({length:2},()=>spot(0xffce8b,24,1.22));
  const streets=Array.from({length:4},()=>spot(0xffc28b,32,1.02));
  const spill=Array.from({length:4},()=>{const l=new THREE.PointLight(0xffffff,0,24,2);scene.add(l);return l;});
  const beacons=Array.from({length:2},()=>spot(0xffe4b6,400,.095));
  let streetTargets=[],targets=[],emitters=[],beacon=null,timer=1,revision=-1,lastPosition=new THREE.Vector3(Infinity,0,0);
  const origin=new THREE.Vector3(),point=new THREE.Vector3(),rotation=new THREE.Euler();
  const beaconOrigin=new THREE.Vector3(),beaconDirection=new THREE.Vector3(1,0,0);
  const atmosphere={origin:beaconOrigin,direction:beaconDirection,strength:0,range:400,angle:.095};
  function local(lot,x,y,z){return point.set(x,y,z).applyEuler(rotation.set(0,lot.angle||0,0)).add(origin.set(lot.x,lot.y,lot.z));}
  // Retain assignments while their source remains selected. Sorting must not swap
  // the physical light positions every frame as a car crosses a midpoint.
  function stable(previous,candidates,count){const chosen=candidates.slice(0,count),ids=new Set(chosen.map(c=>c.id));const slots=previous.map(p=>p&&ids.has(p.id)?p:null);const used=new Set(slots.filter(Boolean).map(p=>p.id));for(let i=0;i<count;i++)if(!slots[i]){slots[i]=chosen.find(c=>!used.has(c.id));if(slots[i])used.add(slots[i].id);}return slots;}
  return {
    atmosphere,enabled:true,
    get dustSources(){return [...lights,...streets,...spill];},
    update(dt,position,state){
      timer+=dt;
      if(timer>=.2||dt===0||revision!==world.streamRevision||position.distanceToSquared(lastPosition)>64){
        timer=0;revision=world.streamRevision;lastPosition.copy(position);
        const candidates=[],lamps=[],sources=[],beaconSources=[];
        for(const chunk of world.chunks.values()){
          for(const lot of chunk.group.userData.buildings||[]){
            if(!['cafe','service','shop','hall','lodge','landmark'].includes(lot.type))continue;
            const p=local(lot,0,2.4,-lot.depth/2-.5).clone(),distance=p.distanceTo(position);
            if(distance<110)candidates.push({id:lot.id??`front:${lot.x}:${lot.z}`,lot,distance});
            const n=neonPlan(lot);if(!n)continue;
            // Sources sit outside the visible tubes, never at the building centre.
            const front=local(lot,0,2.65,-lot.depth/2-.75).clone();
            sources.push({id:n.id+':facade',x:front.x,y:front.y,z:front.z,color:0xff4224,power:140,seed:n.seed+11});
            const lower=local(lot,n.localX,3.24,n.localZ-.75).clone();
            sources.push({id:n.id+':pylon',x:lower.x,y:lower.y,z:lower.z,color:0x25d9c5,power:70,seed:n.seed+19});
          }
          for(const lamp of chunk.group.userData.streetLamps||[]){const distance=Math.hypot(lamp.headX-position.x,lamp.z-position.z);if(distance<95)lamps.push({...lamp,distance});}
          for(const source of chunk.group.userData.localLights||[]){if(source.kind==='beacon')beaconSources.push(source);else sources.push(source);}
        }
        candidates.sort((a,b)=>a.distance-b.distance||a.id.localeCompare(b.id));targets=stable(targets,candidates,lights.length);
        lamps.sort((a,b)=>a.distance-b.distance||a.id.localeCompare(b.id));streetTargets=stable(streetTargets,lamps,streets.length);
        for(const s of sources)s.distance=Math.hypot(s.x-position.x,s.y-position.y,s.z-position.z);
        sources.sort((a,b)=>a.distance-b.distance||a.id.localeCompare(b.id));emitters=stable(emitters,sources.filter(s=>s.distance<160),spill.length);
        beaconSources.sort((a,b)=>Math.hypot(a.x-position.x,a.z-position.z)-Math.hypot(b.x-position.x,b.z-position.z));beacon=beaconSources[0];
      }
      const night=this.enabled?nightAmount(state.daylight):0,elapsed=state.elapsed||0;
      streets.forEach((l,i)=>{const s=streetTargets[i];if(!s){l.intensity=0;return;}l.position.set(s.headX,s.headY-.13,s.z);l.target.position.set(s.headX+(s.inside||0)*1.5,s.y,s.z);l.target.updateMatrixWorld();l.color.setHex(s.color||0xffc28b);l.intensity=night*500*Math.pow(THREE.MathUtils.clamp((s.headY-s.y)/6,.4,1.4),2)*fade(Math.hypot(s.headX-position.x,s.z-position.z),55,95);});
      lights.forEach((l,i)=>{const s=targets[i];if(!s){l.intensity=0;return;}const lot=s.lot;
        const side=((position.x-lot.x)*Math.cos(lot.angle||0)-(position.z-lot.z)*Math.sin(lot.angle||0))<0?-1:1;
        const x=lot.settlement?0:side*Math.max(0,(lot.width||2.4)/2-1.2);
        l.position.copy(local(lot,x,2.42,-lot.depth/2-.48));l.target.position.copy(local(lot,x,.05,-lot.depth/2-2.8));l.target.updateMatrixWorld();
        l.intensity=night*300*fade(l.position.distanceTo(position),70,110);
      });
      spill.forEach((l,i)=>{const s=emitters[i];if(!s){l.intensity=0;return;}l.position.set(s.x,s.y,s.z);l.color.setHex(s.color||0xffce8b);l.intensity=night*(s.power||180)*fade(l.position.distanceTo(position),110,160)*(s.seed===undefined?1:neonPower(s.seed,elapsed));});
      atmosphere.strength=0;
      beacons.forEach((l,i)=>{
        if(!beacon){l.intensity=0;return;}
        // One full revolution in twelve seconds; the two Fresnel lobes share
        // exactly the same origin, rotation and aperture as the fog integration.
        const angle=elapsed*Math.PI/6+(beacon.angle||0)+i*Math.PI;
        l.position.set(beacon.x,beacon.y,beacon.z);l.target.position.copy(l.position).add(point.set(Math.cos(angle),0,Math.sin(angle)).normalize().multiplyScalar(400));l.target.updateMatrixWorld();
        const distance=Math.hypot(beacon.x-position.x,beacon.z-position.z);l.intensity=night*85000*fade(distance,450,700);
        if(i===0){beaconOrigin.copy(l.position);beaconDirection.subVectors(l.target.position,l.position).normalize();atmosphere.strength=night*THREE.MathUtils.clamp(state.mist??0,0,1)*fade(distance,450,700);}
      });
    },
    get state(){return {capacity:lights.length,active:lights.filter(l=>l.intensity>1).length,streetCapacity:streets.length,streetActive:streets.filter(l=>l.intensity>1).length,streetTargets:streetTargets.filter(Boolean).map(l=>l.id),spillCapacity:spill.length,spillActive:spill.filter(l=>l.intensity>1).length,spillTargets:emitters.filter(Boolean).map(s=>s.id),beaconActive:beacons.filter(l=>l.intensity>1).length,beaconScatter:atmosphere.strength,totalCapacity:12,shadowMaps:0};},
    dispose(){for(const l of [...lights,...streets,...spill,...beacons]){scene.remove(l);if(l.target)scene.remove(l.target);l.dispose();}},
  };
}
