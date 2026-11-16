// Continuous actual Jolt simulation driven through ordinary control inputs.
// This is physics evidence; it does not claim a continuously rendered journey.
import fs from 'node:fs';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {createCountyDriver} from '../tools/world/drive-vehicle.mjs';
import {COUNTY} from '../src/county-config.js';
const atlas=readAtlas(),m=atlas.manifest,world=Object.assign(Object.create(World.prototype),{county:atlas,seed:m.seedNumber,route:createCountyRoute(atlas),size:64}),drive=createCountyDriver(world),results=[];
const selected=[m.roadCharacter.changed.find(r=>r.id==='trunk'),m.roadCharacter.changed.find(r=>r.character==='forest'),m.roadCharacter.changed.find(r=>r.character==='coast')];
for(const item of selected){const window=item.id==='trunk'?{...item.windows.at(-1),fromIndex:item.windows.find(w=>w.fromIndex>=16700).fromIndex}:item.windows[0],road=atlas.roads.get(item.id),path=[];
 const from=Math.max(0,window.fromIndex-15),to=window.toIndex+15;
 for(let j=from;j<=to;j++){
  if(item.id==='trunk'){const z=COUNTY.trunk.minZ+j*4,q=atlas.trunkAt(z);path.push({x:q.x,y:q.y,z,width:q.halfWidth*2,id:'trunk'});}
  else {const i=(road.start+j)*8;if(j>=road.count)break;path.push({x:atlas.points[i],y:atlas.points[i+1],z:atlas.points[i+2],width:road.width,id:road.id});}
 }
 for(const reverse of [false,true]){
  const route=reverse?path.slice().reverse():path;
  const result=await drive(`${item.name} ${reverse?'return':'outbound'}`,route,item.character==='highway'?23:16);
  results.push(result);fs.mkdirSync('artifacts/road-character',{recursive:true});fs.writeFileSync('artifacts/road-character/drives.json',JSON.stringify({scope:'Continuous Jolt control drives, no mid-route pose writes or recovery. Not rendered journeys.',results},null,2));
  console.log(JSON.stringify({name:result.name,completed:result.completed,metres:result.length,maxError:result.maxError,maxSpeed:result.maxSpeed,recoveries:result.recoveries}));
 }
}
