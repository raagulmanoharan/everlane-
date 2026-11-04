import assert from 'node:assert/strict';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {countyStreetPlan,countyStreetLights,countyWalkPolygon} from '../src/county-street-plan.js';

const walk=(a,b,side)=>({ca:[a,0,0],cb:[b,0,0],a:{x:a,z:-side*6},b:{x:b,z:-side*6},side,nx:0,nz:-1,polygons:[countyWalkPolygon({x:a,z:-side*6},{x:b,z:-side*6},2.8)]});
const whole={walks:[walk(0,160,-1),walk(0,160,1)]};
const split={walks:[...[-1,1].flatMap(s=>[walk(0,64,s),walk(64,107,s),walk(107,160,s)])]};
const positions=plan=>countyStreetLights(plan).map(l=>[l.x,l.z,l.angle]).sort((a,b)=>a[0]-b[0]);
assert.deepEqual(positions(whole),positions(split),'graph/cell subdivision must not move or duplicate street lights');
const lamps=positions(whole);assert(lamps.length>=4);
for(let i=1;i<lamps.length;i++)assert.equal(lamps[i][0]-lamps[i-1][0],32,'regular station spacing independent of building IDs');

const county=readAtlas(),world=Object.assign(Object.create(World.prototype),{county,seed:county.manifest.seedNumber,size:64,route:createCountyRoute(county)});
const x=-8040.17076,z=-21143.40035,found=new Map();
for(let dz=-2;dz<=2;dz++)for(let dx=-2;dx<=2;dx++){
  const ox=(Math.floor((x+32)/64)+dx)*64,oz=(Math.floor((z+32)/64)+dz)*64;
  for(const l of countyStreetLights(countyStreetPlan(world,ox,oz))){
    if(Math.floor((l.x+32)/64)!==Math.round(ox/64)||Math.floor((l.z+32)/64)!==Math.round(oz/64))continue;
    assert(!found.has(l.id),'exactly one owning chunk publishes a pole');found.set(l.id,l);
    const road=county.nearest(l.x,l.z,{ground:true,radius:20});
    assert(road&&road.distance>=road.road.width/2+.4,'poles stay on the sidewalk, outside running lanes');
  }
}
const nearest=Math.min(...[...found.values()].map(l=>Math.hypot(l.x-x,l.z-z)));
assert(nearest<24,'audited street cannot lose every nearby fixture after parcel regeneration');
assert(found.size<=90,'fixture residency remains locally bounded');
console.log(JSON.stringify({passed:true,fixtures:found.size,nearestMetres:nearest,intervalMetres:32,newLightingPools:0}));
