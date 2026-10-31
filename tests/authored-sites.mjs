import assert from 'node:assert/strict';
import fs from 'node:fs';
import {World} from '../src/world.js';
import {approachCenter} from '../src/authored-path.js';
import {sitePoint,discoveryDirections} from '../src/authored-sites.js';
const report={seeds:[],worstGrade:0,worstRoadChange:0};
for(const seed of [1,42,-379914100]){
 const world=Object.assign(Object.create(World.prototype),{seed,size:64});const sites=world.authored().all();assert.equal(sites.length,10);assert.equal(new Set(sites.map(p=>p.id)).size,10);
 for(const p of sites){
  assert.equal(world.authored().plan(p.id),p);assert(!world.bridgeAt(p.routeZ));assert(!world.branchAt(p.routeZ));
  for(let z=p.entryZ+4;z<-p.depth/2;z+=2){
   const a=sitePoint(p,approachCenter(p,z),z),b=sitePoint(p,approachCenter(p,z+2),z+2),dy=Math.abs(world.groundHeightAt(a.x,a.z)-world.groundHeightAt(b.x,b.z))/2;report.worstGrade=Math.max(report.worstGrade,dy);assert(dy<.08,`${seed} ${p.id} access grade ${dy}`);assert(!world.waterAt(a.x,a.z),`${p.id} approach must stay above water`);assert(world.authoredExcludes(a.x,a.z));
  }
  const gate=sitePoint(p,0,-p.depth/2);assert(Math.abs(world.groundHeightAt(gate.x,gate.z)-p.y)<.05,`${p.id} gate must sit on terrain`);
  for(let z=p.routeZ-20;z<=p.routeZ+20;z+=2){const x=world.roadCenter(z),delta=Math.abs(world.groundHeightAt(x,z)-world.roadHeight(z));report.worstRoadChange=Math.max(report.worstRoadChange,delta);assert(delta<.04,'authored landscape must preserve highway');}
  const link=discoveryDirections(p,'seed with & spaces','https://example.com/?qa=1').url;const url=new URL(link);assert.equal(url.searchParams.get('destination'),p.id);assert.equal(url.searchParams.get('seed'),'seed with & spaces');assert(!url.searchParams.has('qa'));
  assert(p.approachLength>=400);assert(Math.abs(p.x-p.roadX)>320);
  if(p.shore){const q=sitePoint(p,80,p.waterLayout.basin.z);assert(world.waterAt(q.x,q.z),'shore must contain real reset water');assert(Number.isFinite(world.waterLevelAt(q.x,q.z)));}
 }
 const clues=world.authored().clues();assert.equal(clues.length,20);assert.equal(clues.filter(c=>c.kind==='billboard').length,10);
 for(const c of clues){const p=world.authored().plan(c.siteId);assert(Math.hypot(c.x-p.x,c.z-p.z)>600,`${c.id} ad must be remote from its landmark`);assert(Math.abs(c.z-p.routeZ)>=600,'advertising not at entrance');}
 const reverse=Object.assign(Object.create(World.prototype),{seed,size:64});assert.deepEqual(sites.map(p=>[p.id,p.x,p.y,p.z]),sites.slice().reverse().map(p=>reverse.authored().plan(p.id)).reverse().map(p=>[p.id,p.x,p.y,p.z]),'addresses must not depend on exploration order');
 report.seeds.push({seed,sites:sites.map(p=>({id:p.id,x:p.x,y:p.y,z:p.z,side:p.side}))});
}
report.passed=true;fs.writeFileSync('artifacts/authored-sites.json',JSON.stringify(report,null,2));console.log(JSON.stringify({passed:true,sites:30,worstGrade:report.worstGrade,worstRoadChange:report.worstRoadChange}));
