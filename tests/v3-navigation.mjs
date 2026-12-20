import assert from 'node:assert/strict';
import {createRoutePlanner,traceRoute,traceStations} from '../src/county-route-planner.js';
import {mapPin,routeGuide,turnNudge} from '../src/route-guidance.js';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {mapRoads} from '../src/map-roads.js';
import {destinations} from '../src/map-destinations.js';
import {createKnowledge} from '../src/narrative/knowledge.js';

// A known detour, an unknown shortcut, and a legal 20-degree fork. Use
// sparse samples so partial memory boundaries fall between survey points.
const roads=new Map(),graph=[],points=[];
function add(id,from,to,coords){
  const start=points.length/8;
  let length=0;
  for(const [x,z] of coords){
    if(points.length>start*8)length+=Math.hypot(x-points.at(-8),z-points.at(-6));
    points.push(x,0,z,length,0,0,0,0);
  }
  roads.set(id,{id,name:'Hidden '+id,start,count:coords.length,length});
  graph.push({road:id,from,to});
}
const straight=(start,length)=>Array.from({length:length/10+1},(_,i)=>[start+10*i,0]);
add('approach','a','b',straight(-200,200));
add('shortcut','b','c',[[0,0],[400,0]]);
add('detour','b','c',[[0,0],[50,0],[200,100],[350,0],[400,0]]);
add('exit','c','d',straight(400,200));
add('spur','b','e',[[0,0],[55,20],[110,40],[165,60],[220,80]]);
const atlas={roads,points,manifest:{graph,nodes:[]},waterLevelAt:()=>null};
const visited=new Set(['home','bay']);
const local=new Map([
  ['approach',[[0,200,1]]],
  ['shortcut',[[0,400,.68]]],
  ['exit',[[41,96,1],[118,200,1]]]
]);
const knowledge={
  revision:1,
  visited:id=>visited.has(id),
  localRanges:id=>local.get(id)||[],
  ranges:id=>id==='spur'?[[0,230,.68]]:knowledge.localRanges(id),
  strength:(id,s)=>knowledge.ranges(id).reduce((v,[a,b,w])=>s>=a&&s<=b?Math.max(w,v):v,0)
};
const plan=createRoutePlanner(atlas,[],knowledge);
const start={x:-200,y:0,z:0},home={x:580,y:0,z:0,id:'home'},bay={id:'bay',x:220,y:0,z:80};
const unknown={...home,id:'unvisited'};
const error=mapPin(plan,atlas,unknown,1).error;
assert(error&&!error.includes('Hidden'));
assert.equal(plan(start,unknown),null,'A hidden destination cannot be selected even on a driven road');
assert.equal(plan.nearest(unknown),undefined);
for(const point of [{x:200,z:0},{x:220,z:80},{x:8000,z:8000}]){
  assert.equal(mapPin(plan,atlas,point,1).error,error,'Preview, recollection and blank space give no hints');
}
const knownPin=mapPin(plan,atlas,{x:470,z:0},1);
assert.equal(knownPin.label,'Marked road');
assert(knownPin.hit&&plan(start,knownPin.hit));
const route=plan(start,home);
assert.equal(route.name,'Marked road');
assert.equal(route.metres,780);
assert.equal(route.legs[1].arc.section.id,'shortcut');
assert.equal(plan(start,home).legs,route.legs,'Reopening from a parked car should reuse the plan');

function lines(route,tile){
  const drawing=[];
  traceRoute({
    moveTo(x,y,h){drawing.push([[x,-y,h]]);},
    lineTo(x,y,h){drawing.at(-1).push([x,-y,h]);}
  },route,tile);
  return drawing;
}
function spans(route,tile){
  return lines(route,tile).map(run=>[run[0][0],run.at(-1)[0]].map(x=>Math.round(x)));
}
assert.deepEqual(spans(route),[[-200,0],[441,496],[518,580]],'No shortcut or chord across an unseen gap');
assert.deepEqual(spans(route,{x:200,z:0}),[[-200,0],[40,360],[441,496],[518,580]],
  'A reopened chart follows the current car while the revised route is being calculated');
assert.deepEqual(spans(route,{x:200,z:0,reach:300}),[[-100,0],[40,360],[441,496]],
  'The moving preview stops at 160 m and clips the remembered road at the tile edge');
assert.deepEqual(spans(route,{x:200,z:0,reach:80}),[[120,280]],'Clip even one long survey segment');
assert.deepEqual(spans(route,{x:900,z:900,reach:340}),[]);
assert.deepEqual(spans(plan({x:-20,z:0},bay)),[[-20,0]],'June alone cannot supply precise route geometry');
assert.equal(knowledge.revision,1);
local.set('detour',[[0,roads.get('detour').length,1]]);
knowledge.revision++;
const familiar=plan(start,home);
assert.equal(familiar.legs[1].arc.section.id,'detour');
assert(Math.abs(familiar.metres-380-roads.get('detour').length)<.001,'Metres exclude search penalties');
assert.equal(plan(home,{x:-90,z:0}).legs[1].arc.section.id,'detour','Prefer the familiar road in reverse too');

const fork=plan(start,bay),guide=routeGuide(fork),nudge=turnNudge();
assert.deepEqual(guide(start),{},'No distant instruction or remaining route distance');
const car={x:-25,y:0,z:0},next=guide(car);
assert.equal(next.name,'');
assert.equal(next.metres,25);
assert.equal(nudge(next,12,0).side,'right');
assert.equal(nudge(guide(car),12,500).at,next.at,'One strip per turn');
assert.equal(nudge(next,12,6300),null,'The cue expires');
assert.equal(next.at.points[0].s,next.at.s-17);
assert.equal(next.at.points.at(-1).s,next.at.s+59,'The 3D cue receives only the local bend');
assert(guide({...car,y:12}).lost,'A different deck cannot display this turn');
assert(guide(bay).arrived);
assert(guide({...bay,y:12}).lost);
assert.deepEqual(routeGuide(fork)(start),{},'A cached guide starts a fresh progress cursor');
visited.delete('bay');
knowledge.revision++;
assert.equal(plan(start,bay),null,'A cached route cannot outlive its destination');
// Five metres of physical travel between two sparse survey samples must
// remain selectable at either edge. No selection through the deck above.
local.set('shortcut',[[0,198,.68],[198,203,1],[203,400,.68]]);
knowledge.revision++;
for(const [x,expected] of [[196,198],[205,203]]){
  const pin=mapPin(plan,atlas,{x,z:0},1);
  assert.equal(pin.hit?.s,expected);
  assert(Math.abs(pin.hit?.x-expected)<1e-7);
  assert(Math.abs(pin.hit.offset-2)<1e-7);
}
assert.equal(mapPin(plan,atlas,{x:200,y:10,z:0},1).error,error);
const regenerated=createRoutePlanner(atlas,[],knowledge);
const rebound=regenerated(start,knownPin.hit);
assert.equal(rebound.x,knownPin.hit.x);
assert.notEqual(rebound.legs.at(-1).arc.section,knownPin.hit.section,'Use the new survey graph');
assert.equal(regenerated(start,{...knownPin.hit,section:{...knownPin.hit.section,id:'removed'}}),null,
  'A removed road must not silently move its pin to another one');
const free=createRoutePlanner(atlas,[]);
assert.equal(free(start,home).metres,780);
assert.equal(routeGuide(free(start,bay))(start).name,'Hidden spur','Free Drive keeps distant named guidance');

const signed=[];
const record=(x,north,h)=>signed.push([x,-north,h]);
traceStations({moveTo:record,lineTo:record},[0,5,-50,0,0,0,0,0,20,1,-150,102,0,0,0,0],
  0,8,-125,-75,true);
assert.deepEqual(signed,[[15,-125,2],[5,-75,4]],'Descending highway sections use signed northings');

// The moving map should touch the final few ranges, not every interval
// recorded over a 60 km drive. Count actual reads instead of timing the CPU.
const highway=new Float32Array(6001*8);
for(let i=0;i<=6000;i++)highway[i*8]=highway[i*8+3]=i*10;
let inspected=0;
const intervals=new Proxy(Array.from({length:6000},(_,i)=>[10*i,10*i+4,1]),{
  get(ranges,key){if(typeof key==='string'&&Number.isInteger(Number(key)))inspected++;return ranges[key];}
});
const longRoad={origin:{x:0,z:0},knowledge:{localRanges:()=>intervals},legs:[{
  arc:{section:{id:'long',points:highway,start:0,end:6000*8}},from:{s:0},to:{s:60000}
}]};
assert.deepEqual(spans(longRoad,{x:59990,z:0,reach:15}),[[59980,59984],[59990,59994]]);
assert(inspected<100,'A small minimap redraw should not scan 6,000 intervals');

// Exercise the actual terrain, split approach, atlas index and knowledge
// service. Only drive the final short stretch to the observatory. Planning
// the return across a gap must leave the rest of that road undiscovered.
const county=readAtlas(),world=Object.assign(Object.create(World.prototype),{
  county,size:64,seed:county.manifest.seedNumber,route:createCountyRoute(county)
});
const sites=world.authored().all(),paths=mapRoads(county,sites,true);
const history=createKnowledge({world});
const catalogue=destinations(county,sites);
const summit=catalogue.find(p=>p.id==='north_observatory');
assert(catalogue.every(p=>Number.isFinite(p.y)),'Every selectable destination has a surveyed elevation');
const main=paths.find(p=>p.r.id===summit.id+'/main'),p=main.points;
let reads=0;
const survey=Object.create(county);
survey.manifest={...county.manifest,get graph(){reads++;return county.manifest.graph;}};
const setupStart=performance.now();
const navigate=createRoutePlanner(survey,paths,history);
const setupMs=performance.now()-setupStart;
assert(mapPin(navigate,county,summit,.6).error);
assert(mapPin(navigate,county,{x:summit.x,z:summit.z},.6).error);
assert.equal(reads,0,'Invalid taps must not scan the graph');
for(let i=p.length-30*8;i<p.length;i+=8){
  const x=p[i],y=p[i+1]+.055,z=p[i+2];
  history.update({position:{x,y,z},heading:Math.atan2(p[i-8]-x,p[i-6]-z),speed:26,dt:.25});
}
assert(history.visited(summit.id));
const before=history.revision;
const goal=mapPin(navigate,county,summit,.6).hit;
assert.equal(goal.id,summit.id);
const origin={...county.trunkAt(180),z:180};
let calls=0;
assert.equal(await navigate.planAsync(origin,goal,90,()=>++calls<3),null,'Cancel mid-index');
assert.equal(reads,1);
const movingTarget={...goal};
let polls=0;
const requestStart=performance.now();
const trip=await navigate.planAsync(origin,movingTarget,90,()=>{
  if(++polls===2){movingTarget.id='unknown';movingTarget.x+=200;}
  return true;
});
const requestMs=performance.now()-requestStart;
assert(polls>2&&trip&&trip.x===goal.x,'The selected target is fixed for the duration of a search');
assert.equal(navigate(origin,movingTarget,90),null,'An unrelated target cannot inherit a stale cached route');
assert(trip.metres>18000);
assert.equal(navigate(origin,goal,90).legs,trip.legs,'Synchronous and yielding searches share one cache');
assert.equal((await navigate.planAsync(origin,goal,90)).legs,trip.legs);
assert.equal(reads,2,'Only the complete index can be reused');
assert(!routeGuide(trip)(origin).lost);
assert.deepEqual(lines(trip,{...origin,reach:340}),[]);
const chart=lines(trip),mini=lines(trip,{...summit,reach:340});
assert(chart.length&&mini.length);
for(const line of [...chart,...mini])for(const [x,z] of line){
  assert(Math.hypot(x-summit.x,z-summit.z)<180,'No untravelled switchback appears on either map');
}
assert.equal(history.revision,before,'Neither planning nor tracing discovers a road');

// Feed signed survey positions only to the guide, just as a car following
// the route would. No unknown link should be exposed by the chart.
function checkCues(route,expected,totals){
  const locate=routeGuide(route),cue=turnNudge(),seen=new Set();
  let last,time=0,arrived=false;
  function drive(x,north,y){
    const z=-north;
    if(last)time+=50*Math.hypot(x-last.x,z-last.z);
    last={x,y:y+.65,z};
    const next=locate(last);
    assert(!next.lost,'The guide must follow the surveyed road across an unknown gap');
    if(totals)totals.samples++;
    arrived=next.arrived;
    if(arrived)assert(route.metres-time/50<25,'A nearby pass is not an arrival');
    if(!next.arrow)return;
    assert(!next.name&&next.metres<=120);
    const hint=cue(next,20,time);
    if(!hint||seen.has(hint.at))return;
    seen.add(hint.at);
    for(const [id,side] of expected){
      if(route.legs.some(l=>l.arc.section.id===id&&Math.hypot(l.from.x-hint.at.x,l.from.z-hint.at.z)<.1)){
        assert.equal(hint.side,side,id);
        expected.delete(id);
      }
    }
  }
  traceRoute({moveTo:drive,lineTo:drive},{legs:route.legs});
  assert(arrived);
  if(totals){totals.nudges+=seen.size;totals.metres+=route.metres;}
  assert.deepEqual([...expected.keys()],[],'Missing local cue at an actionable branch');
}
checkCues(trip,new Map([['terminal-fork-0-1','left']]));
assert.equal(history.revision,before);
const gaps=new Map([
  ['sound',[['terminal-fork-0--1','right'],['peninsula-sound','left']]],
  ['crescent',[['peninsula-crescent','right']]],
  ['orchard_screen',[['orchard_screen/exit','right'],['orchard_screen/main','right']]]
]);
// All destinations are permitted but none of their connecting roads are
// remembered. Use a fresh planner to time the first request separately
// from the earlier cancellation, then check every released destination.
const totals={destinations:catalogue.length,samples:0,metres:0,nudges:0};
const ids=new Set(catalogue.map(d=>d.id));
const cold=performance.now();
const disconnected=createRoutePlanner(county,paths,{
  visited:id=>ids.has(id),strength:()=>0,localRanges:()=>[]
});
const ready=performance.now();
const address=mapPin(disconnected,county,summit,.6).hit;
const selected=performance.now();
const first=await disconnected.planAsync(origin,address,90);
const found=performance.now();
const repeat=await disconnected.planAsync(origin,address,90);
const reused=performance.now();
assert.equal(first.legs,repeat.legs);
for(const d of catalogue){
  const r=d===summit?first:disconnected(origin,d);
  assert(r,d.id);
  assert.deepEqual(lines(r),[]);
  assert.deepEqual(lines(r,{...origin,reach:340}),[]);
  checkCues(r,new Map(gaps.get(d.id)),totals);
}
console.log('North Meridian planner timings, ms',{setup:ready-cold,pin:selected-ready,
  firstSearch:found-selected,cached:reused-found,priorSetup:setupMs,retryAfterCancel:requestMs});
console.log('Disconnected network, surveyed centrelines at 20 m/s',totals);
console.log('V3 destination permissions, familiar routes, local previews, turn cues and Meridian return passed.');
