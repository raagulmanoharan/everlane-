import assert from 'node:assert/strict';
import {loadCountyAtlas} from '../src/county-atlas.js';
import {surveyDirections} from '../src/survey-wayfinding.js';
import {OPENING_DRIVE,OPENING_DRIVE_KEY,DRIVE_STARTS,DRIVE_HISTORY_KEY,chooseDriveStart,driveStartPose} from '../src/drive-starts.js';

const files=new Map(),storage={getItem:k=>files.get(k)??null,setItem:(k,value)=>files.set(k,value)};
const atlas=await loadCountyAtlas(async path=>{
  if(process.env.COUNTY_ORIGIN) {
    return fetch(new URL(path,process.env.COUNTY_ORIGIN));
  }
  const {readFile}=await import('node:fs/promises');
  return new Response(await readFile(new URL('../public'+path,import.meta.url)));
});
const expected=driveStartPose(atlas,OPENING_DRIVE,OPENING_DRIVE.direction);
assert(expected,'opening spawn is drivable in shipped atlas');
assert.deepEqual(chooseDriveStart(atlas,new URLSearchParams('qa=1&seed=mere&drive=lantern-coast'),{storage}),expected);
assert.equal(files.size,0,'replay does not consume opening');
for(const query of ['qa=1','seed=mere','route=river-of-hills&drive=lantern-coast','destination=north_observatory&drive=lantern-coast','mood=fogtown&drive=lantern-coast']){
  assert.equal(chooseDriveStart(atlas,new URLSearchParams(query),{storage}),null,query);
}
assert.deepEqual(chooseDriveStart(atlas,new URLSearchParams(),{storage}),expected);
assert.equal(files.get(OPENING_DRIVE_KEY),'1');
assert.equal(files.has(DRIVE_HISTORY_KEY),false);
const next=chooseDriveStart(atlas,new URLSearchParams(),{storage,random:()=>0});
assert.equal(next.id,DRIVE_STARTS[0].id);
assert.equal(chooseDriveStart(atlas,new URLSearchParams(),{storage,random:()=>0}).id,DRIVE_STARTS[1].id);
const withoutOpening={...atlas,roads:new Map(atlas.roads)};
withoutOpening.roads.delete(OPENING_DRIVE.road);
assert.equal(chooseDriveStart(withoutOpening,new URLSearchParams(),{random:()=>0}).id,DRIVE_STARTS[0].id);

const wharf=atlas.sites.find(site=>site.id==='keeper_pier');
assert.equal(wharf.receivingRoad.id,OPENING_DRIVE.road);
const road=atlas.roads.get(OPENING_DRIVE.road), p=atlas.points,
  point=i=>{const k=(road.start+i)*8;return {x:p[k],y:p[k+1],z:p[k+2]};},
  dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const forward=point(expected.index+expected.direction),junction=wharf.journey.junctions[0];
assert((forward.x-expected.x)*(junction.x-expected.x)+(forward.z-expected.z)*(junction.z-expected.z)>0,'opening faces the junction');
let arc=0, nearest={distance:Infinity,arc:0},sign={distance:Infinity,arc:0},prior=point(expected.index);
const billboard=atlas.manifest.clues.find(clue=>clue.id==='keeper_pier:billboard');
assert(billboard,'existing clue is not an additional asset');
const signDirections=surveyDirections({},wharf,billboard.z,Math.sign(forward.z-point(expected.index).z));
assert(signDirections.ahead);
assert.equal(signDirections.instruction,'TURN LEFT AT NS-01');
for(let i=expected.index+expected.direction;i>=0&&i<road.count&&arc<650;i+=expected.direction){
  const here=point(i);arc+=dist(prior,here);
  const toJunction=dist(here,junction),toSign=dist(here,billboard);
  if(toJunction<nearest.distance)nearest={distance:toJunction,arc};
  if(toSign<sign.distance)sign={distance:toSign,arc};
  prior=here;
}
assert(nearest.distance<5&&nearest.arc>290&&nearest.arc<530,'first optional turn is in the opening stretch');
assert(sign.distance<50&&sign.arc>60&&sign.arc<nearest.arc,'the existing advance clue precedes the turn');
assert(junction.y-expected.y>12,'the coast-road approach climbs before the turn');
const branch=wharf.journey.edges.find(edge=>edge.id==='main').points;
let previousHeading,totalHeadingChange=0;
for(let i=0;i+12<branch.length&&branch[i+12].s<=450;i+=12){
  const a=branch[i],b=branch[i+12],heading=Math.atan2(b.z-a.z,b.x-a.x);
  if(previousHeading!==undefined){
    const d=heading-previousHeading;
    totalHeadingChange+=Math.abs(Math.atan2(Math.sin(d),Math.cos(d)));
  }
  previousHeading=heading;
}
assert(totalHeadingChange>Math.PI/3,'the first 450 m of the detour materially change heading');
assert(wharf.journey.stops.some(stop=>stop.name==='Lantern quay'));
assert(wharf.journey.junctions.some(j=>j.edge==='exit'));
console.log('PASS authored opening, explicit replay, ordinary repeat starts, legacy links, atlas fallback, and sign → turn → quay → exit geometry.');
