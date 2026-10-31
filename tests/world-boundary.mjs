import assert from 'node:assert/strict';
import fs from 'node:fs';
import {World} from '../src/world.js';
import {createWorldBoundary,recoveryReason} from '../src/world-boundary.js';
import {createPhysics} from '../src/physics.js';
import {createVehiclePose} from '../src/vehicle-pose.js';
const a=createWorldBoundary(42),b=createWorldBoundary(42),other=createWorldBoundary(47);
let variation=0,maxSlopeStep=0,waterSamples=0;
for(let z=-80000;z<80000;z+=173)for(const side of [-1,1]){
 const edge=a.limit(z,side);assert(edge>=20000&&edge<=28000);assert(a.outside(side*(edge+1),z));assert(!a.outside(side*(edge-1),z));
 for(const d of [700,1400,3800,9000,17000,edge]){
  const x=d*side,y=a.heightAt(x,z);assert(Number.isFinite(y)&&y>-100&&y<16000);assert.equal(y,b.heightAt(x,z));variation+=Math.abs(y-other.heightAt(x,z));
  maxSlopeStep=Math.max(maxSlopeStep,Math.abs(y-a.heightAt(x,z+.01)));
  if(a.waterLevelAt(x,z)!==null)waterSamples++;
 }
}
assert(variation>100000);assert(waterSamples>20);assert(maxSlopeStep<1,'no regional height discontinuities');
const remembered=a.heightAt(17000,180);for(let z=-1e7;z<1e7;z+=15000)a.lakesNear(z,20000);assert(a.cacheSize<=32);assert.equal(a.heightAt(17000,180),remembered);
const world=Object.assign(Object.create(World.prototype),{seed:42,size:64,treeCache:new Map(),buildingCache:new Map()});
for(let x=3000;x<30000;x+=1000)assert.equal(world.treesAt(Math.round(x/64),3).length,0);
assert.equal(world.treeCache.size,0,'off-corridor visits create no tree records');
const lake=world.boundary().lakesNear(0,40000)[0],z=lake.z,x=world.roadCenter(z)+lake.side*(world.boundary().shoreAt(lake,z)+1500),level=world.waterLevelAt(x,z);
assert.notEqual(level,null);assert(world.heightAt(x,z)<level);
assert.equal(recoveryReason(world,{x,y:level+.2,z}),'water');assert.equal(recoveryReason(world,{x,y:level+8,z}),null,'a deck above the water is safe');
const config=JSON.parse(fs.readFileSync(new URL('../public/assets/uploaded-car-surfaces.json',import.meta.url))).vehicleConfig;
const car=await createPhysics(world,world.roadCenter(180)-1.8,180,config);for(let i=0;i<120;i++)car.step(1/60,new Set());
const poses=createVehiclePose(car),saved=car.recovery.lastSafeZ;
car.body.setTranslation({x,y:level+.2,z},true);car.body.setLinvel({x:8,y:-5,z:14},true);car.body.setAngvel({x:1,y:2,z:3},true);poses.reset();poses.step(1/60,new Set(['gas']));
assert.equal(car.recovery.count,1);assert.equal(car.recovery.reason,'water');assert.equal(car.body.translation().z,saved);assert.deepEqual({...car.body.linvel()},{x:0,y:0,z:0});assert.deepEqual({...car.body.angvel()},{x:0,y:0,z:0});
assert(Math.abs(poses.sample(.5).position.x-car.body.translation().x)<.00001,'recovery must not interpolate across the lake');
for(let i=0;i<120;i++)car.step(1/60,new Set());assert.equal(car.recovery.count,1,'recovery does not retrigger on dry road');
car.body.setTranslation({x:31000,y:9000,z:180},true);poses.step(1/60,new Set());assert.equal(car.recovery.reason,'boundary');assert.equal(car.recovery.count,2);car.dispose();
const result={passed:true,waterSamples,maxSlopeStep,cache:a.cacheSize,treeCache:world.treeCache.size,waterReturn:true,outerReturn:true};
fs.writeFileSync('artifacts/world-boundary-tests.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
