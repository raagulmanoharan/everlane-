// Survey story, travel and sight lines using the same atlas as the browser.
// These samples are not Jolt steering runs. See story-v6-cinema.mjs for parking.
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {createKnowledge,KNOWLEDGE_KEY} from '../src/narrative/knowledge.js';
import {createDirector} from '../src/narrative/v6-director.js';
import {createPlaces} from '../src/narrative/places.js';
import {storyRoute,TOWN_ROAD,FIELD_ID,cinemaParking} from '../src/narrative/v6-route.js';
import {countyEchoes} from '../src/narrative/reach-memory.js';
import {roadStation} from '../src/narrative/turnouts.js';
import {sitePoint} from '../src/authored-sites.js';
import {sampleJourney} from '../src/authored-journeys.js';
import {sampleCountyRoad} from '../src/county-interchanges.js';
import {destinations} from '../src/map-destinations.js';
import {createRoutePlanner} from '../src/county-route-planner.js';
import {mapRoads} from '../src/map-roads.js';

const county=readAtlas(),world=Object.assign(Object.create(World.prototype),{
  county,size:64,seed:county.manifest.seedNumber,route:createCountyRoute(county)
});
const catalogue=destinations(county,world.authored().all());
assert.deepEqual(Object.keys(countyEchoes).sort(),catalogue.map(p=>p.id).sort());
// Restored map across all 12 sites and 6 scenic addresses. Approach
// geometry is checked separately in v3-world.mjs.
for(const rank of [2,3]){
  const st={version:6,heard:{},completed:{},memories:{}};
  const raw=JSON.stringify({version:1,parts:[],places:catalogue.map(p=>[p.id,rank]),hints:[]});
  const memory=createKnowledge({world,story:st,storage:{getItem:k=>k===KNOWLEDGE_KEY?raw:null}});
  const chart=()=>memory.chartPlaces(catalogue);
  assert.equal(chart().length,18);
  assert(!chart().some(p=>p.echo));
  for(const [key] of Object.values(countyEchoes))st.heard[key]=true;
  st.completed.opening='done';
  for(const p of chart()){
    assert.equal(p.echo,rank===3?countyEchoes[p.id][1]:null);
    assert.equal(memory.atDetour(p),rank===3?p.id:undefined);
    assert(!memory.atDetour({...p,y:p.y+15}));
    assert(!memory.atDetour({...p,x:p.x+80}));
  }
  st.memories.stopPlace='crescent';
  st.heard.stop=true;
  if(rank===3)assert.equal(chart().find(p=>p.id==='crescent').echo,'He’s stopped.');
  st.reversed=true;
  assert.equal(chart().length,rank===3?18:0);
  assert(!chart().some(p=>p.echo));
}
// Each alternate drive starts with no visits. Feed the final approach into
// both the real discovery index and the interview. Only the clock is seeded.
// The paths use survey positions rather than the Jolt or renderer harness.
for(const p of catalogue){
  const site=p.site&&world.authored().plan(p.id);
  const q=!site&&county.nearest(p.x,p.z,{radius:8});
  const length=site?site.journey.edges.find(e=>e.id==='main').length:q.s;
  function approach(left){
    if(!site){
      const at=sampleCountyRoad(county,q.road,q.s-left);
      return {position:at,heading:Math.atan2(-at.tx,-at.tz)};
    }
    const at=sampleJourney(site,'main',1-left/length);
    return {position:{...sitePoint(site,at.x,at.z),y:at.y},
      heading:site.angle+Math.atan2(-at.tx,-at.tz)};
  }
  for(const [second,key] of [[1270,'driver'],[2190,'stop']]){
    const keys=new Map(),said=[];
    const storage={getItem:k=>keys.get(k),setItem:(k,v)=>keys.set(k,v)};
    const memory=createKnowledge({world,story:{version:6},qa:true,storage});
    const director=createDirector({knowledge:memory,flags:{passenger:false},
      sound:{say(line){said.push(line.id);}}});
    director.openingComplete(45);
    director.state.elapsed=second;
    const move=(left,speed,braking=false)=>{
      const frame={...approach(left),speed,braking,grounded:true,engineOn:true,dt:.2,places:{}};
      memory.update(frame);
      director.update(frame);
    };
    assert(!memory.visited(p.id));
    for(let d=Math.min(96,Math.floor(length/2)*2);d>0;d-=2)move(d,10,d<8);
    assert(memory.visited(p.id),p.name+' approach');
    assert.equal(memory.atDetour(approach(0).position),p.id);
    assert.deepEqual(said,[],p.name+' drive-by');
    for(let i=0;i<19;i++)move(0,0,true);
    assert.deepEqual(said,[],p.name+' brief pause');
    for(let i=0;i<70;i++)move(0,0,i<4);
    assert.equal(said[0],key+'01',p.name+' brake');
    if(key==='stop'){
      assert.equal(director.state.memories.stopPlace,p.id);
      // Wait out the departure question. The driver never left this spot.
      for(let i=0;i<80;i++)move(0,0);
      assert(!said.includes('stop04'));
      assert.equal(memory.chartPlaces(catalogue).find(place=>place.id===p.id)?.echo,'He’s stopped.');
      if(process.env.SURVEY_OUT&&p.id==='blue_hour_lido'){
        const path=process.env.SURVEY_OUT,{heading,position}=approach(0);
        mkdirSync(path,{recursive:true});
        assert(memory.save());
        writeFileSync(path+'/chart-detour.json',JSON.stringify({position,heading,story:director.state,keys:[...keys]}));
      }
    }
    director.dispose();
  }
}
console.log('36 alternate stop opportunities across the 18 county destinations');
const parking=cinemaParking(county);
const route=storyRoute(county),points=[];
for(const {road,from,to,direction:d} of route){
  const r=county.roads.get(road),a=county.points;
  for(let j=from;j!==to+d;j+=d){
    const i=8*(r.start+j);
    if(j===from&&points.length)continue;
    points.push({road,x:a[i],y:a[i+1],z:a[i+2],m:(points.at(-1)?.m??0)+(j===from?0:(a[i+3]-a[i+3-8*d])*d)});
  }
}
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const closest=catalogue.map(p=>[p.id,Math.round(Math.min(...points.map(q=>gap(p,q))))]);
const tree=[points[0]],remaining=new Set(catalogue);
let bound=0;
while(remaining.size){
  let d=Infinity,best;
  for(const a of tree)for(const b of remaining)if(gap(a,b)<d){d=gap(a,b);best=b;}
  bound+=d;tree.push(best);remaining.delete(best);
}
console.log({closest,lowerBoundMetres:Math.round(bound)});
assert(closest.every(([,d])=>d>3000));
const plan=createRoutePlanner(county,mapRoads(county,world.authored().all()));
const routeToField=plan(points[0],parking,90);
assert(routeToField&&gap(routeToField,parking)<9);
console.log('Destination route',routeToField.metres,'m');

const places=createPlaces({world,flags:{v6:true,passenger:false}});
const drive=(speed,skipped=false)=>{
  const data=new Map(),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
  const memory=createKnowledge({world,storage,qa:true,story:{version:6}});
  const now=[],dt=.2;
  const director=createDirector({flags:{passenger:false},storage,knowledge:memory,
    sound:{say({id}){now.push([id,Math.round(director.state.elapsed)]);}}});
  const st=director.state;
  director.openingComplete(skipped?0:45);
  places.interrupt();
  let i=1;
  const names=()=>memory.chartPlaces(catalogue).map(p=>p.id);
  assert.deepEqual(names(),[]);
  const samples=new Map([[90,'departure'],[510,'coast'],[1330,'town'],[1440,'field'],[2700,'heights'],[3372,'loss']]);
  const ending=speed===52/3.6;
  let fieldSeen=false;
  function step(m){
    while(points[i].m<m)i++;
    const p=points[i-1],q=points[i],f=(m-p.m)/(q.m-p.m);
    const heading=Math.atan2(p.x-q.x,p.z-q.z);
    const position={x:p.x+(q.x-p.x)*f-1.8*Math.cos(heading),z:p.z+(q.z-p.z)*f+1.8*Math.sin(heading),
      y:p.y+(q.y-p.y)*f+.55};
    const frame={position,heading,dt,speed,engineOn:true,grounded:true};
    memory.update(frame);
    frame.places=places.update(frame);
    director.update(frame);
    if(!st.reversed&&m<18000&&memory.level(FIELD_ID))throw Error('Cinema leaked');
    if(!fieldSeen&&m>20000){
      assert.equal(memory.level(FIELD_ID),2);
      assert.equal(memory.visited(FIELD_ID),false);
      fieldSeen=true;
    }
    // Optional, reproducible pictures for the no-passengers branch.
    if(process.env.SURVEY_OUT&&ending&&(samples.has(Math.floor(st.elapsed))||st.phase==='continued')){
      const at=Math.floor(st.elapsed),name=samples.get(at)??'return';
      samples.delete(at);
      memory.save();
      const path=process.env.SURVEY_OUT;
      mkdirSync(path,{recursive:true});
      writeFileSync(path+'/chart-'+name+'.json',JSON.stringify({position,bearing:Math.atan2(q.x-p.x,q.z-p.z),story:st,keys:[...data]}));
    }
  }
  for(let m=0;m<points.at(-1).m&&st.phase!=='disconnection'&&st.elapsed<3450;m+=speed*dt)step(m);
  assert.equal(memory.persistenceError,null);
  assert(memory.save());
  director.save();
  assert.equal([...data.values()].some(x=>x.includes('NaN')),false);
  // Six decisions on this circuit, including the short reverse exit
  // beyond the final fork. Each must retain the turn and its far side.
  const hints=JSON.parse(data.get(KNOWLEDGE_KEY+'.qa')).hints;
  const exits=hints.filter(id=>id.endsWith('/exit'));
  assert.equal(exits.length,6);
  assert(exits.every(id=>hints.includes(id.slice(0,-5))));
  const travelled=names();
  const resumed=createKnowledge({world,storage,qa:true,story:st});
  assert.deepEqual(resumed.chartPlaces(catalogue).map(p=>p.id),travelled);
  const time=id=>now.find(([k])=>k===id)?.[1];
  console.log({speed:Math.round(speed*3.6),skipped,scenes:now.filter(([k])=>k.endsWith('01')),travelled,
    savedBytes:[...data.values()].reduce((s,k)=>s+Buffer.byteLength(k),0)});
  assert(time('house01')&&time('cinema01')-time('house04')>=60);
  if(speed>=52/3.6)assert(time('meridian01'));
  assert(time('driver01')>time('cinema03')+60);
  assert.equal(now.filter(([id])=>id==='cinema01').length,1);
  assert(!travelled.some(id=>catalogue.some(q=>q.id===id)));
  assert(!travelled.includes('drive:photographer')&&!travelled.includes('drive:stranger'));
  assert(travelled.includes('drive:window'));
  assert(memory.recalled('reach:hill'));
  const original=memory.localRanges(TOWN_ROAD);
  if(ending){
    assert.equal(st.phase,'disconnection');
    assert(st.heard.loss&&st.heard.reveal&&st.heard.destination);
    const entry=director.blackout(),start=points.findIndex(p=>gap(p,entry.position)<5);
    assert(start>0);
    memory.interrupt();places.interrupt();
    assert(director.restart());
    i=start;
    for(let m=points[i].m;m<points[start].m+2000&&st.phase!=='continued';m+=speed*dt)step(m);
    assert.equal(st.phase,'continued');
    assert.equal(st.completed.credits,'done');
    assert.equal(st.completed.final,'done');
    assert.equal(memory.chartPlaces([]).find(p=>p.id==='drive:window').name,'Her window');
  }else st.reversed=true;
  assert(!names().includes(FIELD_ID));
  assert(names().includes('reach_town'));
  assert.deepEqual(memory.hints(),[]);
  assert.deepEqual(memory.localRanges(TOWN_ROAD),original);
  assert.deepEqual(memory.ranges(TOWN_ROAD),original.filter(([, ,w])=>w===1));
  assert(!memory.chartPlaces(catalogue).some(p=>p.echo));
  director.dispose();
};
for(const kph of [45,52,60,65])drive(kph/3.6);
drive(60/3.6,true);

// The near and far portions of one road must be able to hold different ink.
{
  const st={version:6,heard:{},completed:{},memories:{}};
  const memory=createKnowledge({world,story:st});
  for(let j=453;j<468;j++){
    const p=roadStation(county,TOWN_ROAD,j);
    memory.update({position:p,heading:p.yaw,speed:16,dt:.5});
  }
  const beyond=roadStation(county,TOWN_ROAD,603).s;
  const driven=roadStation(county,TOWN_ROAD,458).s;
  assert.equal(memory.strength(TOWN_ROAD,beyond),0);
  memory.witness('house',{position:roadStation(county,TOWN_ROAD,464),places:{road:TOWN_ROAD}});
  assert.equal(memory.strength(TOWN_ROAD,beyond),.68);
  assert.equal(memory.strength(TOWN_ROAD,driven),1);
  assert(!memory.level(FIELD_ID));
  st.decline=.5;
  assert.equal(memory.strength(TOWN_ROAD,beyond),.34);
  st.reversed=true;
  assert.equal(memory.strength(TOWN_ROAD,beyond),0);
  assert.equal(memory.strength(TOWN_ROAD,driven),1);
}
places.dispose();
console.log('West Reach, film access, source memory and reconstruction passed.');
