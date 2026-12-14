import assert from 'node:assert/strict';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {retention,prepareDrainage} from '../src/street-drainage.js';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {routePoints} from '../tools/world/drive-path.mjs';
import {createCountyDriver} from '../tools/world/drive-vehicle.mjs';
import {avenueAt,avenuePose,DATUM} from '../src/crosstown.js';
import {crosstownStreet,worksSurface} from '../src/crosstown-street.js';
import {crosstownIntro,DRIVE_HISTORY_KEY} from '../src/drive-starts.js';

const county=readAtlas(),m=county.manifest,c=m.crosstown;
const world=Object.assign(Object.create(World.prototype),{county,seed:m.seedNumber,route:createCountyRoute(county),size:64});
prepareDrainage(county);
const sample=avenueAt(county,200);
assert(retention(sample.x,sample.z)<retention(sample.x,sample.z+7.2));
assert.equal(retention(0,0),0);
const drive=createCountyDriver(world);
const storage=new Map(),query=new URLSearchParams();
const local={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
const intro=crosstownIntro(county,query,local);
assert.equal(intro.pose.id,'crosstown');
assert.equal(storage.size,0);
for(const key of ['mood','destination','route','qa','seed'])assert(!crosstownIntro(county,new URLSearchParams(key+'=1'),local));
intro.play();assert(!crosstownIntro(county,query,local));
storage.clear();storage.set(DRIVE_HISTORY_KEY,'[]');assert(!crosstownIntro(county,query,local));
assert.equal(c.centres.length,5);
assert(Math.abs(c.centres[4].x-c.centres[3].x-50)<1);
assert(worksSurface(county,c.works.x,c.works.z-23));
assert(!worksSurface(county,c.works.x,c.works.z-5));
const {solids}=crosstownStreet(county);
assert.equal(new Set(solids.map(s=>s.id)).size,solids.length);
for(const {id,x,z,rotationY:t,halfExtents:[w,,d]} of solids){
  for(const u of [-w,0,w])for(const v of [-d,0,d]){
    const road=county.candidates(x+u*Math.cos(t)+v*Math.sin(t),z-u*Math.sin(t)+v*Math.cos(t));
    assert(!road.some(q=>q.structure==='ground'&&q.distance<q.width/2-.02),'obstruction '+id);
  }
}
let steepest=0,crest=0;
const road=Array.from({length:501},(_,i)=>avenueAt(county,i*2));
for(const [i,p] of road.entries()){
  if(i)steepest=Math.max(steepest,Math.abs(p.y-road[i-1].y)/2);
  crest=Math.max(crest,p.y-DATUM);
  assert(county.candidates(p.x,p.z).some(q=>q.structure==='ground'&&Math.abs(q.y-p.y)<.015&&q.surfaceY>=q.y&&q.surfaceY-q.y<.21),'gap at '+i*2);
}
assert(steepest<.062&&steepest>.05&&crest>8.4&&crest<8.6);
console.log(JSON.stringify({steepest,crest,fixtures:solids.length}));
for(const dir of [1,-1]){
  const path=road.map(q=>({x:q.x+dir*q.tz*1.925,y:q.y,z:q.z-dir*q.tx*1.925,width:7.7}));
  if(dir<0)path.reverse();
  const start=avenuePose(county,dir);
  assert(Math.hypot(start.x-path[0].x,start.z-path[0].z)<.01);
  for(const speed of [30,50,60]){
    world.surfaceUniforms={surfaceWetness:{value:speed===30?0:speed===50?.8:1}};
    const report=await drive('Old Crosstown Hill '+dir+' '+speed,path,speed/3.6);
    const {trace,...summary}=report;
    console.log(JSON.stringify(summary));
    assert(report.completed&&report.maxFlight<.05&&!report.recoveries);
  }
}

// Drive both ways through each actual corner with a short run-in and exit.
// Start away from the middle of the junction so the sim has to steer into it.
const turns=m.roads.filter(r=>r.crosstown&&r.junction);
assert.equal(turns.length,16);
for(const turn of turns)for(const reverse of [false,true]){
  const path=routePoints(county,world,turn.id,reverse);
  const extend=(p,b)=>{
    const dx=p.x-b.x,dz=p.z-b.z,l=Math.hypot(dx,dz);
    return {...p,x:p.x+dx/l*17,z:p.z+dz/l*17};
  };
  const line=[extend(path[0],path[1]),...path,extend(path.at(-1),path.at(-2))];
  const result=await drive(turn.id+(reverse?' return':''),line,5);
  assert(result.completed&&result.maxFlight<.05&&!result.recoveries);
}
console.log('Passed all 32 corner drives');
