import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createJoltVehicle,ColliderDesc} from '../src/vehicle-jolt.js';
import {roadSedanConfig} from '../src/vehicle-handling.js';

const config=roadSedanConfig(JSON.parse(readFileSync(new URL('../public/assets/uploaded-car-surfaces.json',import.meta.url))).vehicleConfig);
const v=await createJoltVehicle(config,0,1.2,0);
try{
 v.sim.createCollider(ColliderDesc.cuboid(100,1,1500).setTranslation(0,-1,0).setMaterial('asphalt'));
 const gas=new Set(['gas']),coast=new Set();
 const speed=()=>-v.body.linvel().z*3.6;
 function tick(keys){
  v.input(1/60,speed()/3.6,keys);
  v.sim.timestep=1/60;
  v.sim.step();
 }
 function pull(target){
  let n=0;
  while(speed()<target&&n<1800){
   tick(gas);
   if(target===110&&n===40)assert.equal(v.drivetrain.state.gear,3,'full pedal must kick down to pass');
   n++;
  }
  assert(speed()>=target);
  return n/60;
 }
 for(let i=0;i<180;i++)tick(coast);
 const to50=pull(50),to100=to50+pull(100);
 // Coast to 75 km/h in fourth, then commit to passing on the straight.
 for(let i=0;i<900&&speed()>75;i++)tick(coast);
 const entry=speed(),gear=v.drivetrain.state.gear;
 const passing=pull(110),motorway=pull(120);
 for(let i=0;i<480;i++)tick(gas);
 const cruise=speed();
 assert(to50<4&&to100>=10&&to100<11);
 assert(gear===4&&Math.abs(entry-75)<.1&&passing<7.5);
 assert(motorway<3&&cruise>136&&cruise<150);
 console.log({to50,to100,entry,gear,passing,motorway,cruise});
}finally{v.sim.free()}
