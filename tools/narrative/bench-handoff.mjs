// Exercise the real opening-bend slope and stock sedan. This replays the
// inputs from main.js in Jolt without an engine clock or camera sequence.
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {createPhysics} from '../../src/physics.js';
import {readAtlas} from '../world/read-atlas.mjs';
import {createCountyRoute} from '../../src/county-route.js';
import {World} from '../../src/world.js';
import {roadSedanConfig} from '../../src/vehicle-handling.js';
import {driveStartPose} from '../../src/drive-starts.js';
import {createTurnouts} from '../../src/narrative/turnouts.js';

const label=process.argv[2];
assert(/^[\w-]+$/.test(label ?? ''));
const output=resolve('artifacts/narrative/bench',label);
mkdirSync(output,{recursive:true});
const county=readAtlas(),world=Object.assign(Object.create(World.prototype),{
  county,size:64,seed:county.manifest.seedNumber,route:createCountyRoute(county),
  surfaceUniforms:{surfaceWetness:{value:.96},surfaceSnow:{value:0}}
});
const config=roadSedanConfig(JSON.parse(readFileSync('public/assets/uploaded-car-surfaces.json')).vehicleConfig);
const pose=driveStartPose(county,{id:'elsewhere',road:'coast-feeder-88',index:776},-1);
assert.ok(pose);
const turnouts=createTurnouts(world,true);
const car=await createPhysics(world,pose.x,pose.z,config,{deferRecovery:true});
const current=()=>({position:{...car.body.translation()},speed:car.speed(),recoveries:car.recovery.count});
const run=(seconds,keys)=>{for(let i=0;i<seconds*60;i++)car.step(1/60,keys);return current();};
const displacement=(a,b)=>Math.hypot(a.position.x-b.position.x,a.position.z-b.position.z);
try {
  car.body.setRotation({x:0,y:Math.sin(pose.yaw/2),z:0,w:Math.cos(pose.yaw/2)},true);
  const parked=new Set(['brake']);
  const settled=run(1.5,parked),held=run(60,parked),moving=run(3,new Set(['gas']));
  const drift=displacement(settled,held),travel=displacement(held,moving);
  const report={pose,settled,held,moving,drift,travel};
  writeFileSync(resolve(output,'handoff.json'),JSON.stringify(report,null,2)+'\n');
  console.log({drift,travel,recoveries:moving.recoveries});
  assert(Math.abs(held.speed)<.01 && drift<.01 && travel>10 && !moving.recoveries);
} finally {
  car.dispose();
  turnouts.dispose();
}
