import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {startCar,roadMesh} from '../src/departure/physics.js';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {avenuePose} from '../src/crosstown.js';
const block=JSON.parse(gunzipSync(readFileSync('assets/alder-block.gz')));
const metadata=JSON.parse(readFileSync('public/assets/uploaded-car-surfaces.json'));
const atlas=readAtlas(),pose=avenuePose(atlas);
for(const k of ['x','y','z','yaw'])assert(Math.abs(pose[k]-block.start[k])<.000051);
const road=roadMesh(block.cells);
const car=await startCar(block,metadata,road);
try{
 const gas=new Set(['gas']),brake=new Set(['brake']);
 for(let i=0;i<480;i++){
   car.step(1/60,gas);
   const {x,y,z}=car.body.translation();
   if(i%60===0)console.log(i,x,y,z,car.speed(),car.wheelState().wheels.map(w=>w.contact));
   assert(y>35&&y<40);
 }
 assert(car.speed()>10);
 for(let i=0;i<240;i++)car.step(1/60,brake);
 assert(Math.abs(car.speed())<.35);
}finally{car.sim.free();}
