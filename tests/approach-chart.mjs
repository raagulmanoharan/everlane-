// Public marks, parking, route geometry, guidance and camera use the same
// post-engineering survey. A spur is a road, never an extra item in Places.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {SURVEYS} from '../src/local-surveys.js';
import {reliefField} from '../src/map-terrain.js';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {cinemaParking} from '../src/narrative/v6-route.js';
import {mapRoads} from '../src/map-roads.js';
import {arrivalPaths} from '../src/site-arrivals.js';
import {drivingStops} from '../src/map-destinations.js';
import {approachProfile} from '../src/map-road-ink.js';
import {createRoutePlanner,traceRoute} from '../src/county-route-planner.js';
import {mapPin,routeGuide} from '../src/route-guidance.js';
import {mapElevation,project,unproject} from '../src/map-projection.js';
import {frameCounty,frameApproach} from '../src/map-zoom.js';

const county=readAtlas(),world=Object.assign(Object.create(World.prototype),{
  county,seed:county.manifest.seedNumber,size:64,route:createCountyRoute(county),pictureField:cinemaParking(county)
});
const sites=world.authored().all(),places=drivingStops(world,sites);
const paths=mapRoads(county,sites),chart=paths.concat(arrivalPaths(world));
const plan=createRoutePlanner(county,paths);
const rise=mapElevation(readFileSync(new URL('../public/assets/relief/projection.bin',import.meta.url)));
let probes=0,peak=0;
const reliefWorld={forestAt:world.forestAt.bind(world),county:{
  terrainAt:county.terrainAt.bind(county),
  waterLevelAt(x,z){probes++;return county.waterLevelAt(x,z);}
}};
assert.equal(new Set(places.map(p=>p.id)).size,19);
assert.equal(paths.filter(({r})=>r.join).length,24);
assert.equal(paths.filter(({r})=>r.edge?.id==='yard').length,7);
assert.equal(places.filter(p=>p.bay).length,17);
assert(!places.some(p=>p.id.includes('/yard')));

function station({points:p},i){
  return {x:p[i*8],z:p[i*8+2],y:p[i*8+1]};
}
function checkTrip(origin,goal,expected){
  const pin=mapPin(plan,county,goal,1);
  assert.equal(pin.hit?.section.id,expected);
  assert(!pin.confirm);
  const route=plan(origin,pin.hit,30);
  assert(route,expected+' continuous graph');
  const guide=routeGuide(route);
  let last,step;
  function lineTo(x,north,y){
    last={x,y,z:-north};
    step=guide(last);
    assert(!step.lost,expected+' trace diverges from guidance');
    if(Math.hypot(x-goal.x,north+goal.z)>5)assert(!step.arrived,expected+' early arrival');
  }
  function moveTo(x,north,y){
    if(last)assert(Math.hypot(x-last.x,north+last.z)<.15,expected+' disconnected geometry');
    lineTo(x,north,y);
  }
  traceRoute({moveTo,lineTo},route);
  assert(step.arrived,expected+' parking');
  assert(Math.hypot(last.x-goal.x,last.z-goal.z)<.1);
  const back=plan(goal,origin,30);
  assert.equal(back?.legs[0].arc.section.id,expected,expected+' return');
  return route;
}
for(const place of places){
  const sheet=SURVEYS.find(t=>t.id===place.id);
  const grid=gunzipSync(readFileSync(new URL('../public/assets/relief/local/'+place.id+'.bin.gz',import.meta.url)));
  const survey={...sheet,grid:new Uint16Array(grid.buffer,grid.byteOffset,grid.length/2)};
  const local=chart.filter(({r})=>r.site?.id===place.id||r.id==='arrival:'+place.id);
  for(const [width,height] of [[1440,837],[844,298],[640,268]]){
    const view={width,height,angle:0,rise};
    frameCounty(view);
    const overview={...view};
    frameApproach(view,chart,place);
    assert(view.tilt>.5&&view.tilt<.8);
    assert(!view.regional);
    probes=0;
    const field=reliefField(reliefWorld,[survey],view,width+144,height+144);
    peak=Math.max(peak,probes);
    assert(probes<6000,'do not evaluate county erosion for every local vertex');
    view.local=field.surface;
    const {w,lift,step}=field;
    for(let i=w;i<lift.length;i++){
      assert(Math.abs(lift[i]-lift[i-w])<step*.74,'projected surface cannot fold back on itself');
    }
    const [a,b]=project(view,place.x,place.z);
    const hit=unproject(view,a,b);
    assert(Math.hypot(place.x-hit.x,place.z-hit.z)<.01,place.id+' parking pin');
    if(place.id==='north_observatory'){
      const start=local.find(({r})=>r.id==='north_observatory/main');
      assert(view.local(place.x,place.z)-view.local(start.points[0],start.points[2])>140,
        'a real 3D displacement of the observatory summit is required');
    }
    for(const path of local){
      for(let i=0;i<path.r.count;i++){
        const {x,z}=station(path,i),[u,v]=project(view,x,z),p=unproject(view,u,v);
        assert(u>0&&v>0&&u<width&&v<height,place.id+' framing');
        assert(Math.hypot(x-p.x,z-p.z)<.01,place.id+' hit testing');
      }
    }
    frameCounty(view);
    assert.deepEqual(view,overview);
  }
  if(!local.length)continue;
  const lane=local.find(p=>p.r.receiving);
  if(lane){
    const layBy=checkTrip(station(lane,1),place,lane.r.id);
    const profile=approachProfile(local,place,layBy);
    assert(Number.isFinite(profile.x)&&Number.isFinite(profile.z));
    continue;
  }
  const road=id=>local.find(p=>p.r.edge.id===id);
  const main=road('main'),exit=road('exit'),yard=road('yard');
  const start=station(main,0);
  const into=checkTrip(start,place,road('photo').r.id);
  const profile=approachProfile(local,place,into);
  assert(Math.hypot(profile.x-start.x,profile.z-start.z)<.2,place.id);
  assert.match(profile.caption,/m  ·  \d+ → \d+ m$/);
  if(yard)checkTrip(start,station(yard,Math.floor((yard.r.count-1)*.8)),yard.r.id);
  if(place.id==='keeper_pier'){
    assert.equal(profile.caption,'1.15 km  ·  129 → 146 m');
    const reverse=checkTrip(station(exit,exit.r.count-1),place,road('photo').r.id);
    const back=approachProfile(local,place,reverse);
    const mouth=station(exit,exit.r.count-1);
    assert(Math.hypot(back.x-mouth.x,back.z-mouth.z)<.2);
    assert.equal(back.caption,'355 m  ·  141 → 146 m');
  }
}
console.log('19 detailed views at three sizes, 24 road joins, 12 parking spurs, 7 unlisted yards, 5 lay-bys and reverse travel passed. Peak coarse terrain probes:',peak);
