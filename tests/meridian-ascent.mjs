import assert from 'node:assert/strict';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {createCountyDriver} from '../tools/world/drive-vehicle.mjs';
import {scenicDriveStart} from '../src/drive-starts.js';
import {sitePoint} from '../src/authored-sites.js';
import {nearestJourney,sampleJourney} from '../src/authored-journeys.js';
import {roadCurvature} from '../src/road-guardrails.js';
import {ROAD_SURFACE_OFFSET} from '../src/destination-road-network.js';

const county=readAtlas();
const world=Object.assign(Object.create(World.prototype),{
  county,size:64,seed:county.manifest.seedNumber,route:createCountyRoute(county),
  surfaceUniforms:{surfaceWetness:{value:.94},surfaceSnow:{value:0}},
});
const p=world.authored().plan('north_observatory');
const start=scenicDriveStart(world,'meridian');
const main=p.journey.edges.find(e=>e.id==='main');
const entry=nearestJourney(p,start.x,start.z,{worldSpace:true});
const distance=main.length-entry.s;
assert.equal(entry.edge,'main');
assert(distance>=2100&&distance<2300);
assert(p.y-entry.y>140);
const count=Math.ceil(distance/2),line=[];
for(let i=0;i<=count;i++){
  const q=sampleJourney(p,'main',(entry.s+distance*i/count)/main.length);
  const w=sitePoint(p,q.x+q.tz*entry.lateral,q.z-q.tx*entry.lateral);
  line.push({...w,y:q.y+ROAD_SURFACE_OFFSET,width:q.width});
}
assert(Math.hypot(line[0].x-start.x,line[0].z-start.z)<.01);
// Cruise at up to 76 km/h on the straights. Look ahead through the turns
// using 3.5 m/s² lateral acceleration and 2.6 m/s² braking. Slow for the court.
const cruise=21;
let limit=7;
for(let i=count;i>=0;i--){
  if(i>0&&i<count){
    const d=Math.min(i,count-i,7);
    const curvature=roadCurvature(line[i-d],line[i],line[i+d]);
    limit=Math.min(cruise,Math.sqrt(3.5/curvature),Math.sqrt(limit**2+2*2.6*distance/count));
  }
  line[i].approachSpeed=limit;
}
const result=await createCountyDriver(world)('North Meridian from scenic start',line,cruise);
assert(result.maxError<2);
assert.equal(result.recoveries,0);
assert.equal(result.maxFlight,0);
// The three 180-degree bends add braking time at the unchanged wet-road
// lateral limit. Keep a two-minute pace, including a standing start.
assert(result.seconds>=105&&result.seconds<=135);
assert(result.maxSpeed<=cruise+.5);
console.log({rise:p.y-entry.y,seconds:result.seconds,meanKmh:result.length*3.6/result.seconds});
