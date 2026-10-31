import assert from 'node:assert/strict';
import {World} from '../src/world.js';
import {createPhysics} from '../src/physics.js';
import {getBarrierCells} from '../src/roadside.js';
import {lakeBridgeCells} from '../src/lake-bridges.js';
import {readFileSync} from 'node:fs';
const config=JSON.parse(readFileSync(new URL('../public/assets/uploaded-car-surfaces.json',import.meta.url),'utf8')).vehicleConfig;
const world=Object.assign(Object.create(World.prototype),{seed:1});
let bridge;for(let z=0;z>-50000&&!bridge;z-=16)bridge=world.bridgeAt(z);
assert(bridge,'seed must include a crossing');
const mid=(bridge.start+bridge.end)/2,x=world.roadCenter(mid);
assert(world.heightAt(x,mid)<bridge.waterLevel,'lakebed must be below water under the bridge');
assert(world.roadSurfaceAt(x,mid)>bridge.waterLevel+5,'road deck must be above water');
assert.equal(lakeBridgeCells(world,mid-2,mid+2).length,2);
assert.equal(getBarrierCells(world,mid,mid+2).filter(c=>c.kind==='guardrail'&&!c.branch).length,2);
for(let z=bridge.start;z<=bridge.end;z+=1)assert(world.heightAt(world.roadCenter(z),z)<world.roadHeight(z)+.03,'lake banks must not penetrate the deck');
const start=bridge.end+25,car=await createPhysics(world,world.roadCenter(start),start,config);for(let i=0;i<120;i++)car.step(1/60,new Set());
let maxError=0,minHeight=Infinity,passed=false;
for(let i=0;i<5000;i++){
 const p=car.body.translation(),q=car.body.rotation(),v=Math.abs(car.speed()),tz=p.z-(14+v*.45),tx=world.roadCenter(tz),yaw=Math.atan2(2*(q.w*q.y+q.x*q.z),1-2*(q.x*q.x+q.y*q.y)),want=Math.atan2(-(tx-p.x),-(tz-p.z)),e=Math.atan2(Math.sin(want-yaw),Math.cos(want-yaw)),keys=new Set();
 if(v<14)keys.add('gas');if(e>.017)keys.add('left');if(e<-.017)keys.add('right');car.step(1/60,keys);
 maxError=Math.max(maxError,Math.abs(p.x-world.roadCenter(p.z)));if(p.z<=bridge.end&&p.z>=bridge.start)minHeight=Math.min(minHeight,p.y);
 if(p.z<bridge.start-10){passed=true;break;}
}
const end=car.body.translation();car.dispose();assert(passed,`car failed to cross bridge: ${JSON.stringify(end)}`);assert(minHeight>bridge.waterLevel+5);assert(maxError<3);console.log(JSON.stringify({passed:true,bridge,minimumCarHeight:minHeight,maxLaneError:maxError}));
