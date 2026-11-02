import assert from 'node:assert/strict';
import fs from 'node:fs';
import {World} from '../src/world.js';
import {sampleJourney,JOURNEY_VERSION} from '../src/authored-journeys.js';
import {sitePoint,discoveryDirections} from '../src/authored-sites.js';
import {surveyEntrance} from '../src/survey-wayfinding.js';
const report={seeds:[],worstGrade:0,worstRoadChange:0};
const seeds=process.env.JOURNEY_SEEDS?process.env.JOURNEY_SEEDS.split(',').map(Number):[1,42,-379914100];assert(seeds.length&&seeds.every(Number.isFinite));
for(const seed of seeds){
 const world=Object.assign(Object.create(World.prototype),{seed,size:64});let sites;
 try{sites=world.authored().all();}catch(error){error.message=`Seed ${seed}: ${error.message}`;throw error;}
 assert.equal(sites.length,10);assert.equal(new Set(sites.map(p=>p.id)).size,10);
 for(const p of sites){
  assert.equal(world.authored().plan(p.id),p);
  for(const j of p.journey.junctions){assert(!world.bridgeAt(j.routeZ),'destination junction must avoid an existing lake bridge');assert(!world.branchAt(j.routeZ),'a legacy branch cannot occupy a destination junction');}
  assert.equal(p.journey?.version,JOURNEY_VERSION,`${p.id} needs the current authored network`);
  for(const edge of p.journey.edges){
   const count=Math.ceil(edge.length/4);
   for(let i=0;i<count;i++){
    const qa=sampleJourney(p,edge.id,i/count),qb=sampleJourney(p,edge.id,(i+1)/count),a=sitePoint(p,qa.x,qa.z),run=Math.hypot(qb.x-qa.x,qb.z-qa.z),dy=run?Math.abs(qb.y-qa.y)/run:0;
    report.worstGrade=Math.max(report.worstGrade,dy);assert(dy<.085,`${seed} ${p.id} access grade ${dy}`);assert(!world.waterAt(a.x,a.z),`${p.id} approach must stay above water`);assert(world.authoredExcludes(a.x,a.z));
   }
  }
  for(const junction of p.journey.junctions)for(let z=junction.routeZ-20;z<=junction.routeZ+20;z+=2){const x=world.roadCenter(z),delta=Math.abs(world.groundHeightAt(x,z)-world.roadHeight(z));report.worstRoadChange=Math.max(report.worstRoadChange,delta);assert(delta<.04,'authored landscape must preserve highway');}
  const directions=discoveryDirections(p,'seed with & spaces','https://example.com/?qa=1'),url=new URL(directions.url),entrance=surveyEntrance(p);assert.equal(url.searchParams.get('destination'),p.id);assert.equal(url.searchParams.get('seed'),'seed with & spaces');assert.equal(url.searchParams.get('survey'),String(JOURNEY_VERSION));assert(!url.searchParams.has('qa'));assert(directions.text.includes(p.journey.instructions),'shared directions need the actual journey sequence');assert(directions.text.includes(((180-entrance.routeZ)/1000).toFixed(2)),'shared marker must use the actual entry port');assert(directions.text.includes(entrance.side>0?'Right':'Left'),'shared turn must point to the actual entry side');
  assert(p.journey.length>100);assert(Math.abs(p.x-p.roadX)>world.roadHalfWidth(p.routeZ)+p.depth/2,'destination needs its own reserved grounds');
  if(p.shore){const q=sitePoint(p,80,p.waterLayout.basin.z);assert(world.waterAt(q.x,q.z),'shore must contain real reset water');assert(Number.isFinite(world.waterLevelAt(q.x,q.z)));}
 }
 const clues=world.authored().clues();assert.equal(clues.length,20);assert.equal(clues.filter(c=>c.kind==='billboard').length,10);
 for(const c of clues){const p=world.authored().plan(c.siteId),entry=surveyEntrance(p);assert(Math.hypot(c.x-p.x,c.z-p.z)>600,`${c.id} ad must be remote from its landmark`);assert(Math.abs(c.z-entry.routeZ)>=600,'advertising not at the actual entrance');assert(p.journey.junctions.every(j=>Math.abs(c.z-j.routeZ)>100),'clue must not crowd a secondary entrance');}
 const reverse=Object.assign(Object.create(World.prototype),{seed,size:64}),snapshot=p=>[p.id,p.x,p.y,p.z,p.journey];assert.deepEqual(sites.map(snapshot),sites.slice().reverse().map(p=>reverse.authored().plan(p.id)).reverse().map(snapshot),'addresses and networks must not depend on exploration order');
 report.seeds.push({seed,sites:sites.map(p=>({id:p.id,x:p.x,y:p.y,z:p.z,side:p.side}))});
}
report.passed=true;fs.writeFileSync('artifacts/authored-sites.json',JSON.stringify(report,null,2));console.log(JSON.stringify({passed:true,sites:seeds.length*10,worstGrade:report.worstGrade,worstRoadChange:report.worstRoadChange}));
