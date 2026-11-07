import fs from 'node:fs';
import assert from 'node:assert/strict';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {routePoints} from '../tools/world/drive-path.mjs';
import {createCountyDriver} from '../tools/world/drive-vehicle.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
const atlas=readAtlas(),profile=atlas.manifest.riverOfHills;
assert(profile,'Run against the candidate or selected River of Hills release');
const config=JSON.parse(fs.readFileSync('public/assets/uploaded-car-surfaces.json')).vehicleConfig;
const world=Object.assign(Object.create(World.prototype),{county:atlas,seed:atlas.manifest.seedNumber,route:createCountyRoute(atlas),size:64}),drive=createCountyDriver(world),fastDrive=createCountyDriver(world,{...config,drivingTune:'crest-test'});
const before=routePoints(atlas,world,'regional-158').slice(-31),road=routePoints(atlas,world,profile.roadId);
// Locate the connected onward edge from the unchanged endpoint. It may have
// been split differently in an earlier atlas; never fabricate a straight exit.
const r=atlas.roads.get(profile.roadId),node=r.connections.at(-1).node;
const onward=atlas.manifest.roads.find(q=>q.id!==r.id&&q.connections.some(c=>c.node===node));assert(onward,'Connected receiving road after the hills');
let end=routePoints(atlas,world,onward.id);if(onward.connections.at(-1).node===node)end.reverse();
const path=[...before,...road,...end.slice(0,31)],results=[];
for(const speed of [15,36,65])for(const reverse of [false,true]){
 if(process.env.RIVER_CASE&&process.env.RIVER_CASE!==`${speed}-${reverse}`)continue;
 const result=await (speed===65?fastDrive:drive)(`River of Hills ${speed===15?'cruise':speed===65?'crest-test tune':'standard full speed'} ${reverse?'return':'outbound'}`,reverse?[...path].reverse():path,speed,{allowFlight:true});
 assert(result.completed&&result.recoveries===0);assert(result.minUp>.72,'Upright throughout crests and landings');assert(result.finalContacts>=3,'Road contact restored at receiving road');
 if(speed===15)assert(result.maxFlight<.12,'Cruising should remain supported');
 results.push(result);
}
fs.mkdirSync('artifacts/river-of-hills',{recursive:true});fs.writeFileSync(`artifacts/river-of-hills/driving${process.env.RIVER_CASE?'-'+process.env.RIVER_CASE:''}.json`,JSON.stringify({kind:'Actual Jolt physics with production collision streaming, ordinary pedal/steering inputs. No velocity edits, jumps, teleports or recoveries during a drive; not rendered footage.',results},null,2));
