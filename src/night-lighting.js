import {createLanternOptics} from './lantern-optics.js';
import {PracticalSpotLight,PracticalPointLight,groupPracticalLights} from './render/practical-lights.js';
import {collectLightFixtures} from './light-fixtures.js';
import {neonPower} from './neon-state.js';
import {transformRedFillZone,redFillReceivers,redFillWeight} from './campus-red-fill.js';
import * as THREE from 'three';

// Photocell response shared by visible lenses and their actual surface lights.
// Only the resident lamp pools and their shared lenses follow this cue.
// No change to cabin lights, sunlight, brake lamps or either headlamp.
export function circuit(state,kind){
 const t=state.countyClosing;
 if(!t)return 1;
 const at=kind==='quay'?3280:kind==='beacon'?3292:3286;
 return 1-THREE.MathUtils.smoothstep(t,at,at+4);
}
export function practicalLightLevel(state={},kind='street'){
 // The photocell follows twilight. A bank of mist must not power a street.
 return circuit(state,kind)*(1-THREE.MathUtils.smoothstep(state.daylight??1,.08,.65));
}

/** Attach local-space fixture descriptions to a streamed world chunk. No lights
 * are created here; transformed fixtures enter the same four-source pool. */
export function registerPracticalLights(group,object,origin){
 const c=Math.cos(origin.angle||0),s=Math.sin(origin.angle||0);
 const transform=([x,y,z])=>[origin.x+x*c+z*s,origin.y+y,origin.z-x*s+z*c];
 for(const [i,lamp]of (object.userData.practicalLights||[]).entries()){
  (group.userData.practicalLights||=[]).push({...lamp,id:`${origin.id}:light:${i}`,position:transform(lamp.position),target:transform(lamp.target)});
 }
 for(const [i,zone]of (object.userData.redFillZones||[]).entries()){
  (group.userData.redFillZones||=[]).push(transformRedFillZone(zone,origin,i));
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

const nightAmount=daylight=>1-THREE.MathUtils.smoothstep(daylight??1,.08,.48);
const fade=(distance,near,far)=>1-THREE.MathUtils.smoothstep(distance,near,far);

/** Fixed source pools: streaming never adds lights or recompiles material light counts. */
export function createNightLighting(scene,world,vehicleLights=[]){
  function spot(color,range,angle){const l=new PracticalSpotLight(color,0,range,angle,.75,2);l.castShadow=false;scene.add(l,l.target);return l;}
  const lights=Array.from({length:2},()=>spot(0xffce8b,24,1.22));
  const streets=Array.from({length:4},()=>spot(0xffc28b,32,1.02));
  const spill=Array.from({length:4},()=>{const l=new PracticalPointLight(0xffffff,0,24,2);scene.add(l);return l;});
  const beacons=Array.from({length:2},()=>spot(0xffe4b6,400,.095));
  groupPracticalLights([...lights,...streets,...spill,...beacons,...vehicleLights]);
  const lantern=createLanternOptics(scene,world.mobile);
  const dustSources=[...lights,...streets,...spill];
  let fixtures=null,fixtureRevision;
  const slots=streets.map(()=>({source:null,pending:null,level:0}));
  let streetTargets=[],targets=[],emitters=[],beacon=null,timer=1,revision=-1,lastPosition=new THREE.Vector3(Infinity,0,0);
  const origin=new THREE.Vector3(),point=new THREE.Vector3(),rotation=new THREE.Euler();
  const beaconOrigin=new THREE.Vector3(),beaconDirection=new THREE.Vector3(1,0,0);
  const atmosphere={origin:beaconOrigin,direction:beaconDirection,strength:0,range:400,angle:.095};
  function local(lot,x,y,z){return point.set(x,y,z).applyEuler(rotation.set(0,lot.angle||0,0)).add(origin.set(lot.x,lot.y,lot.z));}
  // Retain assignments while their source remains selected. Sorting must not swap
  // the physical light positions every frame as a car crosses a midpoint.
  function stable(previous,candidates,count){const chosen=candidates.slice(0,count),ids=new Set(chosen.map(c=>c.id));const slots=previous.map(p=>p&&ids.has(p.id)?p:null);const used=new Set(slots.filter(Boolean).map(p=>p.id));for(let i=0;i<count;i++)if(!slots[i]){slots[i]=chosen.find(c=>!used.has(c.id));if(slots[i])used.add(slots[i].id);}return slots;}
  return {
    atmosphere,enabled:true,streetLights:streets,
    setEnabled(value){this.enabled=!!value;},
    get dustSources(){return dustSources;},
    update(dt,position,state,vehicleRotation=null,braking=false,broken=0,drivingLights=0){
      timer+=dt;
      if(timer>=.2||dt===0||revision!==world.streamRevision||position.distanceToSquared(lastPosition)>64){
        timer=0;revision=world.streamRevision;lastPosition.copy(position);
        // Resident fixture descriptions are static until chunk membership changes.
        // A zero-time refresh supports explicit QA updates to existing metadata.
        if(!fixtures||fixtureRevision!==world.streamRevision||world.streamRevision===undefined||dt===0){
          fixtures=collectLightFixtures(world);fixtureRevision=world.streamRevision;
        }
        const {frontages,lamps,sources,beaconSources,homes,redFillZones}=fixtures;
        const candidates=[];
        for(const entry of frontages){const distance=entry.position.distanceTo(position);if(distance<110)candidates.push({id:entry.id,lot:entry.lot,distance});}
        candidates.sort((a,b)=>a.distance-b.distance||a.id.localeCompare(b.id));
        for(const l of lamps){l.distance=Math.hypot(l.position[0]-position.x,l.position[2]-position.z);l.score=l.distance*(slots.some(s=>s.source?.id===l.id)?.82:1);}
        const available=new Set(lamps.map(l=>l.id));for(const slot of slots)if(slot.source&&!available.has(slot.source.id)){slot.source=null;slot.level=0;}
        const chosen=lamps.filter(l=>l.distance<100).sort((a,b)=>a.score-b.score||a.id.localeCompare(b.id)).slice(0,streets.length),retained=new Set();
        const bounces=chosen.filter(l=>l.kind==='street').map(lamp=>homes.map(home=>streetBouncePlan(home,[lamp])).filter(Boolean).sort((a,b)=>a.distance-b.distance)[0]).filter(Boolean);
        const used=new Set(),receivers=candidates.map(c=>({...c,role:'frontage',score:c.distance*.9}));
        // Only two covered research bays request broad red area illumination.
        // Their proxies replace the existing two frontage/bounce sources while
        // inside the room, retaining the same physical light count and shader.
        receivers.push(...redFillReceivers(redFillZones,position));
        for(const bounce of bounces){if(used.has(bounce.sourceId))continue;used.add(bounce.sourceId);receivers.push({...bounce,score:Math.hypot(bounce.target[0]-position.x,bounce.target[2]-position.z)});}
        for(const receiver of receivers)if(targets.some(t=>t?.id===receiver.id))receiver.score*=.85;
        targets=stable(targets,receivers.sort((a,b)=>a.score-b.score||a.id.localeCompare(b.id)),lights.length);
        for(const slot of slots){const match=chosen.find(l=>l.id===slot.source?.id);if(match){slot.source=match;slot.pending=match;retained.add(match.id);}else slot.pending=null;}
        const waiting=chosen.filter(l=>!retained.has(l.id));for(const slot of slots)if(!slot.pending)slot.pending=waiting.shift()||null;
        for(const s of sources)s.distance=Math.hypot(s.x-position.x,s.y-position.y,s.z-position.z);
        sources.sort((a,b)=>a.distance-b.distance||a.id.localeCompare(b.id));emitters=stable(emitters,sources.filter(s=>s.distance<160),spill.length);
        // Preserve original chunk order when two beacons are equally distant.
        // Sorting the cached list in place would make ties depend on history.
        beacon=null;let nearestBeacon=Infinity;
        for(const source of beaconSources){const distance=Math.hypot(source.x-position.x,source.z-position.z);if(distance<nearestBeacon){nearestBeacon=distance;beacon=source;}}
      }
      const night=this.enabled?nightAmount(state.daylight):0,elapsed=state.elapsed||0;
      const practicalPower=this.enabled?practicalLightLevel(state):0;
      streets.forEach((light,i)=>{
        const slot=slots[i],switching=slot.source?.id!==slot.pending?.id;
        if(dt===0){slot.source=slot.pending;slot.level=slot.source?1:0;}
        else if(switching){slot.level=Math.max(0,slot.level-dt*5);if(slot.level===0)slot.source=slot.pending;}
        else slot.level=Math.min(1,slot.level+dt*3);
        const l=slot.source;if(!l){light.intensity=0;return;}
        light.position.fromArray(l.position);light.target.position.fromArray(l.target);light.target.updateMatrixWorld();light.color.setHex(l.color??0xffc28b);light.distance=l.range??36;light.angle=l.angle??.94;light.penumbra=l.penumbra??.75;
        const distance=Math.hypot(l.position[0]-position.x,l.position[2]-position.z);light.intensity=(this.enabled?practicalLightLevel(state,l.kind):0)*(l.power??500)*slot.level*fade(distance,90,190);
      });streetTargets=slots.map(s=>s.source);
      lights.forEach((l,i)=>{const s=targets[i];if(!s){l.intensity=0;return;}if(s.role==='area-fill'){
          l.position.fromArray(s.position);l.target.position.fromArray(s.target);l.target.updateMatrixWorld();l.color.setHex(s.color);l.decay=0;l.distance=s.range;l.angle=s.angle;l.penumbra=s.penumbra;
          // A powered interior panel does not rely on an outdoor photocell.
          // The existing diffuse-only path removes fictitious specular/coat
          // highlights, so a whole red bay need not become a pink mirror.
          l.intensity=this.enabled?s.intensity*redFillWeight(s.zone,position)*(.4+.6*practicalPower):0;return;
        }if(s.role==='bounce'){
          const parent=slots.find(slot=>slot.source?.id===s.sourceId);if(!parent){l.intensity=0;return;}
          l.position.fromArray(s.position);l.target.position.fromArray(s.target);l.target.updateMatrixWorld();l.color.setHex(0xd9bd96);l.decay=0;l.distance=42;l.angle=1.35;l.penumbra=.95;
          l.intensity=practicalPower*s.power/Math.max(16,s.distance*s.distance+7)*parent.level*fade(Math.hypot(s.position[0]-position.x,s.position[2]-position.z),55,100);return;
        }
        const lot=s.lot;l.decay=2;l.distance=24;l.angle=1.22;l.penumbra=.75;l.color.setHex(0xffce8b);
        const side=((position.x-lot.x)*Math.cos(lot.angle||0)-(position.z-lot.z)*Math.sin(lot.angle||0))<0?-1:1;
        const x=lot.settlement?0:side*Math.max(0,(lot.width||2.4)/2-1.2);
        l.position.copy(local(lot,x,2.42,-lot.depth/2-.48));l.target.position.copy(local(lot,x,.05,-lot.depth/2-2.8));l.target.updateMatrixWorld();
        l.intensity=practicalPower*300*fade(l.position.distanceTo(position),70,110);
      });
      // Borrow two idle bounce slots as a pair. Local signs keep priority.
      // A wet road still catches the low rear bulbs in overcast daylight.
      // Let the road BRDF place this broad return alongside the much
      // sharper screen-space image. Respect the photocells on the street.
      const damp=THREE.MathUtils.smoothstep(state.wetness??0,.32,.93)*(1-(state.snowBlend??0));
      const running=this.enabled?damp*(braking ? .31 : drivingLights*.54):0;
      const tailPower=Math.max(night,running)*(braking?5.25:1.65);
      const rear=vehicleRotation&&tailPower>0&&!emitters[2]&&!emitters[3];
      spill.forEach((l,i)=>{const s=emitters[i];
        if(rear&&i>=2){
          // Keep the source just outside the lens face at 2.40 m. A high
          // bulb offset throws a visible patch onto the boot above it.
          l.position.set(i===2?-.64:.64,.718,2.47).applyQuaternion(vehicleRotation).add(position);
          l.color.setHex(0xff1206);l.distance=3.9;l.intensity=(broken&(1<<i))?0:tailPower;return;
        }
        l.distance=24;
        if(!s){l.intensity=0;return;}l.position.set(s.x,s.y,s.z);l.color.setHex(s.color||0xffce8b);l.intensity=night*circuit(state,s.kind)*(s.power||180)*fade(l.position.distanceTo(position),110,160)*(s.seed===undefined?1:neonPower(s.seed,elapsed));});
      // The optic itself remains visible in overcast daylight. The existing
      // two spotlights stay on their photocell, with no extra shadow passes.
      const supply=beacon&&this.enabled?circuit(state,'beacon')*
        fade(Math.hypot(beacon.x-position.x,beacon.z-position.z),450,700):0;
      atmosphere.strength=0;
      beacons.forEach((l,i)=>{
        if(!beacon){l.intensity=0;return;}
        // One full revolution in twelve seconds; the two Fresnel lobes share
        // exactly the same origin, rotation and aperture as the fog integration.
        const angle=elapsed*Math.PI/6+(beacon.angle||0)+i*Math.PI;
        l.position.set(beacon.x,beacon.y,beacon.z);l.target.position.copy(l.position).add(point.set(Math.cos(angle),0,Math.sin(angle)).normalize().multiplyScalar(400));l.target.updateMatrixWorld();
        l.intensity=night*85000*supply;
        if(i===0){beaconOrigin.copy(l.position);beaconDirection.subVectors(l.target.position,l.position).normalize();atmosphere.strength=night*supply*THREE.MathUtils.clamp(state.mist??0,0,1);}
      });
      lantern.update(beacon,beaconDirection,supply*(.53+night*.62),atmosphere.strength);
    },
    get state(){return {enabled:this.enabled,sources:slots.flatMap((s,i)=>s.source?[{id:s.source.id,kind:s.source.kind,position:s.source.position,target:s.source.target,intensity:streets[i].intensity}]:[]),capacity:lights.length,active:lights.filter(l=>l.intensity>.001).length,frontageSources:targets.filter(Boolean).map((t,i)=>({role:t.role,id:t.id,intensity:lights[i].intensity,sourceId:t.sourceId,target:t.target,zoneId:t.zoneId,color:lights[i].color.getHex()})),areaFillActive:targets.filter((t,i)=>t?.role==='area-fill'&&lights[i].intensity>.001).length,streetCapacity:streets.length,streetActive:streets.filter(l=>l.intensity>1).length,streetTargets:streetTargets.filter(Boolean).map(l=>l.id),spillCapacity:spill.length,spillActive:spill.filter(l=>l.intensity>1).length,spillTargets:emitters.filter(Boolean).map(s=>s.id),beaconActive:beacons.filter(l=>l.intensity>1).length,beaconScatter:atmosphere.strength,totalCapacity:12,shadowMaps:0};},
    dispose(){lantern.dispose();for(const l of [...lights,...streets,...spill,...beacons]){scene.remove(l);if(l.target)scene.remove(l.target);l.dispose();}},
  };
}
