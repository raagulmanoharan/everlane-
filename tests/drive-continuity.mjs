import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Scene,Mesh,MeshBasicMaterial,PerspectiveCamera} from 'three';
import {driveMetrics} from '../src/render/drive-metrics.js';
import {compileDeparture} from '../src/render/opening-variants.js';
import {createDistrictIndex} from '../src/county-districts.js';

const stats=driveMetrics(4);
stats.submit(0,0);stats.submit(20,5);stats.submit(40,10);
stats.interrupt();
stats.submit(5040,10);stats.submit(5060,12);stats.submit(5200,20);
assert.deepEqual(stats.read(),{firstMotion:20,intervals:4,samples:4,elapsedMs:200,
 submittedFPS:20,p50:20,p95:140,p99:140,maxMs:140,over50:1,over100:1});
for(let i=1;i<=4;i++)stats.submit(5200+i*1000/60,34);
assert(Math.abs(stats.read().submittedFPS-60)<.00001);
assert.equal(stats.read().over50,0);
assert.equal(stats.read().intervals,8);

const scene=new Scene(),camera=new PerspectiveCamera(),mesh=new Mesh(),litter=new Mesh(),anchor=new Mesh();
mesh.visible=litter.visible=false;litter.frustumCulled=false;anchor.userData.departureShader=true;
scene.add(mesh,litter,anchor);
for(const fail of [true,false]){
 const renderer={async compileAsync(s,c){
   assert.equal(s,scene);assert.equal(c,camera);
   assert.equal(s.children.length,4);
   assert(s.children.every(o=>o.visible&&!o.frustumCulled));
   if(fail)throw Error('interrupted');
 }};
 const run=compileDeparture(renderer,scene,camera,{mesh,litter},new MeshBasicMaterial());
 if(fail)await assert.rejects(run,/interrupted/);else await run;
 assert.deepEqual(scene.children,[mesh,litter,anchor]);
 assert(!mesh.visible&&!litter.visible&&!litter.frustumCulled&&mesh.frustumCulled&&anchor.frustumCulled);
}

const lots=Array.from({length:1600},(_,id)=>({x:(id%40-20)*31,z:(Math.floor(id/40)-20)*22,
 width:8+id%37,depth:16+id%17,id}));
let decoded=0;
const index=createDistrictIndex({districtLots:lots},i=>{decoded++;return lots[i];});
for(let z=-420;z<480;z+=29)for(let x=-600;x<=620;x+=43){
 const all=index.near(z,96);
 const expected=all.filter(l=>Math.abs(l.x-x)<=96+Math.max(l.width,l.depth));
 decoded=0;
 assert.deepEqual(index.near(z,96,x),expected);
 assert.equal(decoded,expected.length);
}
for(const path of ['entry','main'])assert.doesNotMatch(readFileSync('src/'+path+'.js','utf8'),/firstBlock|\.\/departure\//);
console.log('Drive timing, single launch, pipeline restoration and collision query parity passed.');
