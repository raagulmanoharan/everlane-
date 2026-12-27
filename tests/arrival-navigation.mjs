import assert from 'node:assert/strict';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {mapRoads} from '../src/map-roads.js';
import {destinations} from '../src/map-destinations.js';
import {mapPin} from '../src/route-guidance.js';
import {createRoutePlanner} from '../src/county-route-planner.js';
import {sampleCountyRoad} from '../src/county-interchanges.js';
import {arrivalPlans,visitorStops} from '../src/site-arrivals.js';
import {createKnowledge} from '../src/narrative/knowledge.js';

const county=readAtlas(),world=Object.assign(Object.create(World.prototype),{
  county,seed:county.manifest.seedNumber,size:64,route:createCountyRoute(county)
});
const sites=world.authored().all(),places=visitorStops(world,destinations(county,sites));
const memory=createKnowledge({world,story:{version:6}});
const known=createRoutePlanner(county,mapRoads(county,sites,true),memory);
const all=createRoutePlanner(county,mapRoads(county,sites));
for(const plan of arrivalPlans(world)){
  const r=county.roads.get(plan.road),stops=plan.stations.filter(s=>s.stop);
  const target=places.find(p=>p.id===plan.id);
  const natural=plan.id!=='greyhaven_field'&&plan.id!=='west-reach';
  const parking=natural?target:stops[Math.floor(stops.length/2)];
  const {x,y,z}=parking;
  assert(!known.nearest({x,y,z},20),plan.id+' unknown pin');
  if(natural)assert(!known.nearest(target),plan.id+' undiscovered destination');
  const mark=mapPin(all,county,parking,.02);
  assert.equal(mark.hit?.section.id,plan.path.id,plan.id+' access pin');
  assert.equal(mark.confirm,false);
  const a=sampleCountyRoad(county,r,plan.path.entrance-32);
  const b=sampleCountyRoad(county,r,plan.path.exit+32);
  const uses=route=>route?.legs.some(leg=>leg.arc.section.visitor);
  for(const [start,end] of [[a,b],[b,a]]){
    const into=all(start,mark.hit,45),away=all(parking,end,45),past=all(start,end,45);
    assert.equal(into?.legs.at(-1).arc.section.id,plan.path.id,plan.id+' arrival');
    assert.equal(away?.legs[0].arc.section.id,plan.path.id,plan.id+' departure');
    assert.equal(uses(past),false,plan.id+' through route');
    assert(Math.hypot(into.x-x,into.z-z)<.1,plan.id+' station snap');
    assert(Math.abs(into.metres-away.metres)<plan.path.length+2);
  }
  console.log(plan.id,'both routing directions, hidden pins and through traffic passed');
}
