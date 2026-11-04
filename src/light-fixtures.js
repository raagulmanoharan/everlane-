import * as THREE from 'three';
import {neonPlan} from './neon-state.js';

// Chunk metadata is immutable after publication. Rebuild only when membership
// changes; distance ranking and animated power remain the lighting system's job.
export function collectLightFixtures(world){
  const frontages=[],lamps=[],sources=[],beaconSources=[],homes=[],redFillZones=[];
  const point=new THREE.Vector3(),origin=new THREE.Vector3(),rotation=new THREE.Euler();
  const local=(lot,x,y,z)=>point.set(x,y,z).applyEuler(rotation.set(0,lot.angle||0,0)).add(origin.set(lot.x,lot.y,lot.z));
  for(const chunk of [...world.chunks.values(),...(world.authoredSiteInstances?.values()||[])]){
    for(const lot of chunk.group.userData.buildings||[]){
      // City blocks and ordinary village houses need the same lamp-facing
      // reflected fill as housing compounds. This reuses the two bounce slots.
      if(lot.housing||lot.fogTown||lot.countyDistrict)homes.push(lot);
      if(!['cafe','service','shop','hall','lodge','landmark'].includes(lot.type))continue;
      const p=local(lot,0,2.4,-lot.depth/2-.5).clone();
      frontages.push({id:lot.id??`front:${lot.x}:${lot.z}`,lot,position:p});
      const n=neonPlan(lot);if(!n)continue;
      // Sources sit outside the visible tubes, never at the building centre.
      const front=local(lot,0,2.65,-lot.depth/2-.75).clone();
      sources.push({id:n.id+':facade',x:front.x,y:front.y,z:front.z,color:0xff4224,power:140,seed:n.seed+11});
      const lower=local(lot,n.localX,3.24,n.localZ-.75).clone();
      sources.push({id:n.id+':pylon',x:lower.x,y:lower.y,z:lower.z,color:0x25d9c5,power:70,seed:n.seed+19});
    }
    for(const l of chunk.group.userData.streetLamps||[]){lamps.push({id:l.id,kind:'street',position:[l.headX,l.headY-.13,l.headZ??l.z],target:[l.headX+(l.inside||0)*1.5,l.y,l.headZ??l.z],power:500*Math.pow(THREE.MathUtils.clamp((l.headY-l.y)/6,.4,1.4),2),range:38,angle:1.20,penumbra:.92,color:l.color||0xffc28b});}
    lamps.push(...(chunk.group.userData.practicalLights||[]));
    redFillZones.push(...(chunk.group.userData.redFillZones||[]));
    for(const source of chunk.group.userData.localLights||[]){if(source.kind==='beacon')beaconSources.push(source);else sources.push(source);}
  }
  return {frontages,lamps,sources,beaconSources,homes,redFillZones};
}
