import {Vector3} from 'three';
import {sitePoint} from '../authored-sites.js';
import {destinations} from '../map-destinations.js';
import {atSurveyArrival, surveyEntrance} from '../survey-wayfinding.js';
import {journeyWayfinding} from '../journey-wayfinding.js';
import {siteReceivingRoad} from '../site-receiving-road.js';
import {arrivalSurface,hasArrival} from '../site-arrivals.js';
import {ROAD_SITE_ANCHORS} from '../road-site-anchors.js';

// Survey marks for these two hills still lie down on the receiving road.
// The roof, not the old pin, is what can actually be glimpsed from there.
const hillside=new Map(ROAD_SITE_ANCHORS
  .filter(p=>p.id==='high-pass'||p.id==='crescent')
  .map(p=>[p.id,{x:p.x,y:p.y+(p.id==='high-pass'?5.7:3.9),z:p.z}]));

export {independentRoad, recallSite} from './geography-associations.js';

// The tall features have a recognisable silhouette beyond the grounds.
// Aim at the upper structure in local metres, never the origin under it.
const skyline = new Map([
  ['keeper_pier', [0, 0, 46]], ['north_observatory', [0, 0, 32]],
  ['orchard_screen', [0, 81, 36]], ['relay_garden', [2, 56, 55]],
  ['winter_conservatory', [0, 24, 25]]
]);
const cell = (x,z) => 1024 * Math.floor(x / 512) + Math.floor(z / 512);

// Use the resolved survey, including both engineered headland approaches.
// Only the current road and, in a car park, a single spatial bin are queried.
export function createGeography({world,camera}) {
  const county = world.county, sites = world.authored().all(), ahead = new Vector3();
  const local = new Map(), gates = new Map(), scenic = new Map(), precincts = new Map();
  const byId = new Map(sites.map(p => [p.id,p]));
  const catalogue = destinations(county,sites);
  for (const destination of catalogue) {
    const plan = byId.get(destination.id);
    if (!plan) {
      const q = county.nearest(destination.x,destination.z,{radius:8});
      if (q) scenic.set(q.edge,{...destination,y:q.surfaceY});
      continue;
    }
    const [x,z,h] = skyline.get(plan.id) ?? [0,0,Math.min(plan.hero.height * .5,12)];
    const target = {...sitePoint(plan,x,z),y:plan.y+h};
    const terminals = [destination];
    const exit = plan.journey.edges.find(e => e.id==='exit')?.points[0];
    if (exit) terminals.push({...sitePoint(plan,exit.x,exit.z),y:exit.y});
    const entry = {plan,terminals,target,gate:surveyEntrance(plan)};
    gates.set(plan.receivingRoad?.id ?? 'trunk',entry);
    for (const edge of plan.journey.edges) local.set(plan.id+'/'+edge.id,entry);
    // Lots are not necessarily painted roads. The survey's own oriented
    // arrival volumes and vertical limits own the final decision there.
    for (const dx of [-256,256]) for (const dz of [-256,256])
      precincts.set(cell(plan.x+dx,plan.z+dz),plan);
  }

  function hint(id) {
    const plan = byId.get(id);
    if (!plan) return null;
    // A stretch of the through road, away from both the signed turn and
    // the visitor entrance. No site coordinates or route target are exposed.
    const approach = siteReceivingRoad(world,plan), z = surveyEntrance(plan).z + 190;
    return {x:approach.roadCenter(z),z,road:plan.receivingRoad?.id ?? 'trunk',
      station:plan.receivingRoad ? approach.receivingSample(z).s : z,
      label:plan.receivingRoad?.regionName ?? 'Mere County'};
  }

  let sight;
  const projected=new Vector3();
  function visible(position,target,heading,distance) {
    const dx = target.x-position.x, dz = target.z-position.z;
    if (camera?.getWorldDirection) camera.getWorldDirection(ahead);
    else ahead.set(-Math.sin(heading),0,-Math.cos(heading));
    if(!(dx*ahead.x+dz*ahead.z > .73*distance))return false;
    if(camera?.isPerspectiveCamera){
      // The heading cone alone can include an off-screen board on a
      // portrait display, or a skyline above the top of the windscreen.
      projected.copy(target).project(camera);
      if(!(Math.abs(projected.x)<=1&&Math.abs(projected.y)<=1&&Math.abs(projected.z)<=1))return false;
    }
    return true;
  }
  function clear(position,target,reuse=18) {
    const {x,y,z}=camera?.isPerspectiveCamera?camera.position:
      {x:position.x,y:position.y+1.25,z:position.z};
    if (sight?.target === target && Math.abs(y-sight.y)<1 && Math.hypot(x-sight.x,z-sight.z) < reuse)
      return sight.clear;
    sight = {x,y,z,target,clear:false};
    for (let i=1; i<9; i++) {
      const t = i/9, height = y*(1-t) + target.y*t;
      if (world.groundHeightAt(x+(target.x-x)*t,z+(target.z-z)*t) > height) return false;
    }
    return sight.clear = true;
  }
  // The tunnel is itself the destination. Its fan house is a second
  // way to visit. Keep roadside visits on surveys without a visitor drive.
  const needsCourt = id => id !== 'west-reach' && hasArrival(world,id);
  function accessAt({x,y,z}) {
    const surface = arrivalSurface(world,x,z);
    // Match the vertical support limits used to locate the car on a road.
    if (surface && y >= surface.surfaceY-.65 && y <= surface.surfaceY+2.2) return surface;
  }
  function atDetour(position,visited) {
    const access = accessAt(position);
    if (access) return access.stop && visited(access.arrivalId) ? access.arrivalId : undefined;
    // An existing visit survives a change to the turnout. It can't turn a
    // pause on the through road into a new stop inside the visitor court.
    return catalogue.find(p => visited(p.id) && Math.abs(p.y-position.y)<3 &&
      Math.hypot(p.x-position.x,p.z-position.z)<65 && !needsCourt(p.id))?.id;
  }
  function observe({position,heading,road,speed,visibility=1,arrivals=false},mark,level) {
    const {x,y,z} = position;
    if (!Number.isFinite(y)) return;
    const range = Math.max(0,Math.min(1,visibility));
    if (arrivals) {
      const access = accessAt(position);
      if (access) {
        const roof=hillside.get(access.arrivalId);
        if (roof && !access.stop) {
          const d=Math.hypot(roof.x-x,roof.z-z);
          // A lane plate describes the way in. It cannot identify the
          // building until the driver actually sees it around the bend.
          const seen=d<25+55*range&&visible(position,roof,heading,d)&&clear(position,roof,5);
          return mark(access.arrivalId,seen?2:1);
        }
        mark(access.arrivalId,access.stop ? 3 : 2);
      }
    }
    const entry = local.get(road), gate = gates.get(road);
    const plan = entry?.plan ?? (!road && precincts.get(cell(x,z)));
    if (plan && level?.(plan.id) !== 3) {
      // Several through routes terminate at the start of the campus loop,
      // outside its journal volume. The signed terminal is a valid visit
      // from either direction, only on that site's surveyed surface.
      if (Math.abs(y-plan.y)<3 && atSurveyArrival(plan,position)) return mark(plan.id,3);
      if (entry) for (const end of entry.terminals) {
        if (Math.abs(y-end.y)<3 && Math.hypot(end.x-x,end.z-z)<27) return mark(plan.id,3);
      }
    }
    const area = scenic.get(road);
    if (area && level?.(area.id) !== 3 && Math.abs(area.y-y)<4) {
      const roof=arrivals&&needsCourt(area.id)&&hillside.get(area.id);
      if (roof) {
        const d=Math.hypot(roof.x-x,roof.z-z);
        if (!level?.(area.id)&&d<70+range*105&&visible(position,roof,heading,d)&&clear(position,roof))
          mark(area.id,1);
        return;
      }
      const d = Math.hypot(area.x-x,area.z-z);
      if (d<33) return mark(area.id,arrivals && needsCourt(area.id) ? 2 : 3);
      if (d<70+range*105 && visible(position,area,heading,d)) return mark(area.id,d<68?2:1);
    }
    const view = entry ?? gate;
    if (!view) return;
    const {plan:p,target} = view, known = level?.(p.id) ?? 0;
    if (known >= 2) return;
    if (gate && Math.abs(z-gate.gate.z) < 190) {
      const receiving = siteReceivingRoad(world,p);
      if (Math.abs(y-receiving.roadHeight(z)) > 3) return;
      gate.signs ??= journeyWayfinding(world,p).filter(sign => sign.role === 'entrance')
        .map(sign=>({...sign,y:world.groundHeightAt(sign.x,sign.z)+(p.signSpec?.center??2.2)}));
      for (const sign of gate.signs) {
        const d = Math.hypot(sign.x-x,sign.z-z);
        // Both faces of the actual entrance boards carry the site name.
        if (d < 18+27*range && Math.abs(speed)<33 && visible(position,sign,heading,d)
          &&clear(position,sign,3))
          return mark(p.id,2);
      }
    }
    if (known && !entry) return;
    const d = Math.hypot(target.x-x,target.z-z);
    const reach = skyline.has(p.id) ? 140+370*range : 90+115*range;
    if (d > reach || Math.abs(y-p.y) > .26*d+10 || !visible(position,target,heading,d)) return;
    const recognised = entry && Math.abs(y-p.y)<10 && d < 90+90*range;
    if ((recognised || known === 0) && clear(position,target)) mark(p.id,recognised?2:1);
  }
  return {observe,hint,catalogue,atDetour,interrupt(){sight=null;}};
}
