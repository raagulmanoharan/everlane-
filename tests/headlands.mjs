import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {sitePoint,localPoint} from '../src/authored-sites.js';
import {nearestJourney,sampleJourney,journeyRoadCells} from '../src/authored-journeys.js';
import {traceHeadlandRoads} from '../src/headland-routes.js';
import {headlandTrees} from '../src/headland-woods.js';
import {scenicDriveStart} from '../src/drive-starts.js';

const county=readAtlas();
const world=Object.assign(Object.create(World.prototype),{county,size:64,seed:county.manifest.seedNumber,route:createCountyRoute(county)});
const sites=world.authored(),pass=sites.plan('north_observatory'),keeper=sites.plan('keeper_pier');
assert.equal(sites.all().filter(s=>s.headland).length,2);
assert.equal(scenicDriveStart(world,'high-pass'),null);
for(const p of [pass,keeper]){
  const pose=scenicDriveStart(world,p.headland);
  const q=nearestJourney(p,pose.x,pose.z,{worldSpace:true});
  assert.equal(q.edge,'main');assert(Math.abs(q.surfaceY-pose.y)<.01);
  const dx=q.tx*p.c+q.tz*p.s,dz=-q.tx*p.s+q.tz*p.c;
  assert(-Math.sin(pose.yaw)*dx-Math.cos(pose.yaw)*dz>.999);
  const old=county.sites.find(s=>s.id===p.id);
  assert.deepEqual(p.journey.junctions,old.journey.junctions);
  const [main,campus,exit]=['main','campus','exit'].map(id=>p.journey.edges.find(e=>e.id===id));
  const lines=[];
  traceHeadlandRoads({moveTo(x,z){lines.push([{x,z:-z}]);},lineTo(x,z){lines.at(-1).push({x,z:-z});}},p);
  assert.equal(lines.length,p.journey.edges.length);
  for(const [i,e] of p.journey.edges.entries()){
    assert.equal(lines[i].length,e.points.length);
    const m=Math.floor(e.points.length/2),q=e.points[m];
    assert.deepEqual(lines[i][m],sitePoint(p,q.x,q.z));
  }
  assert(p.journey.maxGrade<=.08);
  for(const [u,v] of [[main,campus],[campus,exit]]){
    const a=u.points.at(-1),b=v.points[0];
    assert(Math.hypot(a.x-b.x,a.z-b.z,a.y-b.y)<.001);
    assert.equal(u.to,v.from);
  }
  let drift=0,holes=0;
  for(const edge of p.journey.edges){
    let previous=null;
    for(const q of edge.points){
      assert(Number.isFinite(q.y));
      if(previous)assert(q.s>previous.s&&q.s-previous.s<4.5);
      previous=q;
      if(q.structure==='deck'||edge===main&&q.s<120||edge===exit&&q.s>edge.length-120)continue;
      const w=sitePoint(p,q.x,q.z);
      const delta=world.groundHeightAt(w.x,w.z)-q.y;
      drift=Math.max(drift,Math.abs(delta));
      if(delta>.053||delta<-.18)holes++;
    }
  }
  assert.equal(holes,0,p.id+' terrain support');
  const raw=fs.readFileSync('public/assets/headlands/'+p.id+'.glb.gz'),data=gunzipSync(raw);
  const model=JSON.parse(data.subarray(20,20+data.readUInt32LE(12)).toString());
  const prim=model.meshes.flatMap(m=>m.primitives);
  const tris=prim.reduce((sum,t)=>sum+model.accessors[t.indices].count/3,0);
  assert.equal(model.asset.version,'2.0');assert(raw.length<1048576&&prim.length<=4&&tris<37000);
  for(const m of prim)for(const attribute of ['COLOR_0','NORMAL','TEXCOORD_0'])assert(m.attributes[attribute]!==undefined);
  const cells=journeyRoadCells(p);
  console.log({id:p.id,drift,holes,grade:p.journey.maxGrade,rise:p.y-main.points[0].y,draws:prim.length,tris,bytes:raw.length,deckCells:cells.filter(c=>c.structure==='deck').length});
  if(p===pass){
    assert(p.y-main.points[0].y>160&&main.length>2800);
    assert(Math.abs(main.length-q.s-2140)<1&&p.y-q.y>145);
    // The west approach has two intentional saddles. Require real
    // down-grades, smooth vertical curves and the same eight-percent cap.
    const scenic=main.points.filter(a=>a.s>=main.length-2140);
    let dips=0,descent=0,prior=0;
    for(let i=1;i<scenic.length;i++){
      const a=scenic[i-1],b=scenic[i],run=b.s-a.s,grade=(b.y-a.y)/run;
      if(grade<0&&prior>=0)dips++;
      if(grade<0)descent+=a.y-b.y;
      if(i>1)assert(Math.abs(grade-prior)/run<.0046,'vertical kink');
      prior=grade;
    }
    assert.equal(dips,2);
    assert(descent>5&&descent<8);
    const crest=sampleJourney(p,'main',1-225/main.length);
    assert(p.y-crest.y>10);
    for(const d of [-65,65]){
      const w=sitePoint(p,crest.x+d*crest.tz,crest.z-d*crest.tx);
      assert(world.groundHeightAt(w.x,w.z)<crest.y-35,'ridge shoulder should fall away');
    }
    for(let i=0;i<24;i++){
      const a=i*Math.PI/12,w=sitePoint(p,400*Math.cos(a),400*Math.sin(a));
      assert(world.groundHeightAt(w.x,w.z)<p.y-12,'summit should stand above its surroundings');
    }
    assert(cells.filter(c=>c.structure==='deck').every(c=>c.toS<510));
    assert.equal(p.journey.flyover.clearance,old.journey.flyover.clearance);
    for(const q of main.points)if(q.s>510)assert(q.y>=p.journey.flyover.deckY);
    for(const [x,z] of [[0,363],[-420,160],[400,0]]){
      const w=sitePoint(p,x,z);assert(world.heightAt(w.x,w.z)<p.y-28);
    }
  }
}
const roots=new Set();
let cardCount=0,liveCount=0;
for(let cx=Math.round(pass.x/64)-13;cx<=Math.round(pass.x/64)+13;cx++){
  for(let cz=Math.round(pass.z/64)-14;cz<=Math.round(pass.z/64)+14;cz++){
    const trees=Array.from(headlandTrees(world,cx,cz)).filter(Boolean);
    for(const t of trees){
      assert(!roots.has(t.id));roots.add(t.id);
      assert.equal(Math.round(t.wx/64),cx);assert.equal(Math.round(t.wz/64),cz);
      const l=localPoint(pass,t.wx,t.wz),lane=nearestJourney(pass,l.x,l.z);
      assert(!lane||lane.distance>lane.width*.5+5);
      assert(!world.waterAt(t.wx,t.wz));
      assert(Math.abs(world.groundHeightAt(t.wx,t.wz)-t.y-.19)<.001);
      if(t.coverOnly)cardCount++;else liveCount++;
    }
  }
}
console.log({cardCount,liveCount});
assert(liveCount>90&&liveCount<400&&cardCount>750&&cardCount<3000);
for(const [x,z] of [[64,77],[-89,113]]){
 const w=sitePoint(keeper,x,z);assert(world.authored().waterAt(w.x,w.z));
}
