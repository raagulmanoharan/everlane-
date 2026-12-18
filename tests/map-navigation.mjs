import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {mapRoads} from '../src/map-roads.js';
import {createRoutePlanner,traceRoute} from '../src/county-route-planner.js';
import {scenicDriveStart} from '../src/drive-starts.js';
import {routeGuide,mapPin,turnNudge} from '../src/route-guidance.js';
import {mapElevation,project,unproject} from '../src/map-projection.js';
import {Scene} from 'three/webgpu';
import {createTurnGuide} from '../src/render/turn-guide.js';

const county=readAtlas();
const rise=mapElevation(readFileSync(new URL('../public/assets/relief/projection.bin',import.meta.url)));
const view={width:1440,height:760,x:-6400,z:-34000,tilt:.52,regional:true,rise,angle:0,scale:1440/76800};
function checkProjection(x,z,camera){
  const hit=unproject(camera,...project(camera,x,z));
  assert(Math.hypot(x-hit.x,z-hit.z)<.01,'Map hit testing must recover the same road');
}
for(let k=0;k<county.points.length;k+=8*59)checkProjection(county.points[k],county.points[k+2],view);
const cue=turnNudge();
assert.equal(cue({arrow:'●',metres:30,s:345},14,0),null);
const fork={arrow:'↱',metres:118,s:350,at:{x:28,z:41,s:350}};
assert.equal(cue(fork,10,10),null);
fork.metres=35;
assert.deepEqual(cue(fork,10,20),{side:'right',at:fork.at});
assert.equal(cue(fork,0,100).side,'right');
assert.equal(cue(fork,0,6300),null);
assert.equal(cue({arrow:'↰',metres:32,s:760},10,6400).side,'left');
const world=Object.assign(Object.create(World.prototype),{
  county,size:64,seed:county.manifest.seedNumber,route:createCountyRoute(county)
});
const sites=world.authored().all();
console.time('map');
const paths=mapRoads(county,sites);
console.timeEnd('map');
console.time('planner');
const plan=createRoutePlanner(county,paths);
console.timeEnd('planner');
const highway={...county.trunkAt(180),z:180};
for(const site of sites){
  const main=paths.find(p=>p.r.site===site&&p.r.edge.id==='main');
  const p=main.points,end=p.length-8;
  const goal={x:p[end],z:p[end+2],y:p[end+1]};
  checkProjection(goal.x,goal.z,view);
  checkProjection(goal.x,goal.z,{...view,x:site.x,z:site.z,scale:.62,tilt:.8,angle:-2.129,regional:false});
  const pin=mapPin(plan,county,goal,.6);
  assert(!pin.error,site.id+' '+pin.error);
  if(site.id==='keeper_pier'){
    // Both signed entrances peel away at less than six degrees. Use the
    // shoulder on the approached side, and stay silent when continuing.
    const road=county.roads.get(site.receivingRoad.id);
    const station=i=>{
      const k=(road.start+i)*8;
      return {x:county.points[k],z:county.points[k+2]};
    };
    const north=station(road.count-2),south=station(Math.round((road.count-1)*.708));
    const scene=new Scene(),guide=createTurnGuide(scene),strip=scene.children[0];
    for(const [from,to,side] of [[north,south,'right'],[south,north,'left']]){
      const turn=routeGuide(plan(from,pin.hit))(from);
      assert.equal(turn.name,site.name);
      const hint=turnNudge()({...turn,metres:25},12,0);
      assert.equal(hint.side,side);
      assert(Math.hypot(turn.at.x-from.x,turn.at.z-from.z)>90);
      assert.equal(routeGuide(plan(from,to))(from).arrow,'●');
      guide.update(.1,hint,false,1);
      const {position}=strip.geometry.attributes,version=position.version;
      assert(strip.visible&&position.array.every(Number.isFinite));
      // Compare against this road's slope, including the flatter of the two entrances.
      const {points,s}=turn.at;
      for(const j of [0,position.count-1]){
        const station=j?s+59:s-17;
        const i=points.findIndex(p=>p.s>=station),a=points[i-1],b=points[i];
        const y=a.y+(b.y-a.y)*(station-a.s)/(b.s-a.s);
        const clearance=strip.position.y+position.getY(j)-y;
        assert(clearance>0&&clearance<.3,'Follow the road elevation');
      }
      guide.update(.1,hint,false,1);
      assert.equal(position.version,version,'Do not rebuild the strip each frame');
      guide.update(.1,hint,true,1);
      assert(!strip.visible,'Hide directions on pause and in photo mode');
    }
  }
  const start=site.headland?scenicDriveStart(world,site.headland):{x:p[80],y:p[81],z:p[82]};
  const car={...start};
  const r=plan(car,pin.hit,90);
  car.x+=100;
  assert(r&&r.legs[0].arc.section.parent===site.id,site.id);
  assert.deepEqual(r.origin,{x:start.x,y:start.y,z:start.z});
  let first;
  traceRoute({moveTo(x,north,y){first??={x,y,z:-north};},lineTo(){}},r);
  assert.deepEqual(first,r.origin,'Route ink must start at the car, including its lane offset');
  if(site.headland==='meridian'){
    const onBend=mapPin(plan,county,{x:12390.292,z:-2159.874},view.scale);
    assert(!onBend.error);
    assert(Math.abs(plan(start,onBend.hit,90).metres-394)<6,'wrong switchback');
    assert.equal(plan({x:1e6,z:1e6},pin.hit,90),null,'Never route from a distant substitute road');
  }
  const full=plan(highway,pin.hit),reverse=plan(goal,highway);
  console.log(site.id,Math.round(r.metres),full?.metres,reverse?.metres);
  assert(full&&reverse&&Math.abs(full.metres-reverse.metres)<1,site.id+' regional connection');
  let last;
  traceRoute({moveTo(x,y){
    if(last)assert(Math.hypot(x-last.x,y-last.y)<.2,site.id+' discontinuity');
    last={x,y};
  },lineTo(x,y){last={x,y};}},full);
  if(site.headland){
    const target=site.headland==='meridian'?2140:main.r.edge.length-348;
    assert(Math.abs(r.metres-target)<2,'cannot jump between shelves');
    const guide=routeGuide(r);
    assert(!guide(start).lost);
    for(let i=8;i<=end;i+=8){
      if(p[i+3]<main.r.edge.length-target)continue;
      const next=guide({x:p[i],z:p[i+2]});
      assert(!next.lost);
      if(!next.arrived)assert.equal(next.arrow,'●','A switchback alone must stay quiet');
    }
    assert(guide(goal).arrived);
  }
}
