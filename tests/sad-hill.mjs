import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import * as THREE from 'three';
import {World} from '../src/world.js';
import {sadHillLayout,sadHillGraveAt,SAD_HILL} from '../src/sad-hill-layout.js';
import {sitePoint,localPoint} from '../src/authored-sites.js';
import {journeyWayfinding} from '../src/journey-wayfinding.js';
import {nearestJourney,sampleJourney} from '../src/authored-journeys.js';
import {createAuthoredDiscoveryRenderer} from '../src/authored-discovery-renderer.js';
import {sadHillTrees,buildSadHillPlacements} from '../src/sad-hill-trees.js';
const {graves,rings}=sadHillLayout(),report={passed:false,seeds:[]};
assert.equal(graves.length,5000);assert.equal(rings.length,33);
assert.equal(new Set(graves.map(g=>g.id)).size,5000);
assert(Math.max(...graves.map(g=>Math.hypot(g.x,g.z)))>143,'a substantial field, not a miniature prop');
assert(graves.every(g=>g.height>=.78&&g.height<=1.32),'grave markers retain ordinary human scale');
assert(graves.filter(g=>g.stone).length<250,'Sad Hill is predominantly wooden crosses');
for(const g of graves){
 assert.equal(sadHillGraveAt(g.x,g.z)?.id,g.id,'grass exclusion must find every actual mound');
 assert(Math.hypot(g.x,g.z)>20,'central arena must stay entirely open');
}
for(const seed of [42,1,-379914100]){
 const w=Object.assign(Object.create(World.prototype),{seed,size:64}),p=w.authored().plan('sad_hill');
 assert.equal(p.mapCode,'NS-12');assert.equal(p.journey.junctions.length,2);assert(p.journey.maxGrade<.08);
 assert.equal(p.gradedFoundations.length,0,'no flat rectangular cemetery platform');
 for(const sign of journeyWayfinding(w,p)){const q=localPoint(p,sign.x,sign.z);assert(Math.hypot(q.x,q.z)>150,'navigation signs belong outside the historic grave field');}
 for(const e of p.journey.edges){
  assert.equal(e.surface,'gravel');
  for(let s=5;s<e.length-5;s+=17){const a=sampleJourney(p,e.id,s/e.length),q=sitePoint(p,a.x,a.z);assert(Math.abs(w.groundHeightAt(q.x,q.z)-a.y)<.23,'physical gravel route must be supported');}
 }
 for(const g of graves){const q=nearestJourney(p,g.x,g.z);assert(!q||q.distance>q.width/2+1.4,'grave footprint intrudes into the vehicle avenue');}
 const trees=sadHillTrees(p);assert(trees.length>40&&trees.length<90,'sparse valley groves, not a dense cemetery forest');
 const tiles=new Set();for(const t of trees){const q=nearestJourney(p,t.x,t.z);assert(Math.hypot(t.x,t.z)>166);assert(!q||q.distance>q.width/2+10);const v=sitePoint(p,t.x,t.z);tiles.add(`${Math.floor((v.x+32)/64)},${Math.floor((v.z+32)/64)}`);}
 const collect=order=>order.flatMap(key=>{const g=buildSadHillPlacements(w,...key.split(',').map(Number));let r;do{r=g.next();}while(!r.done);return r.value;}).sort((a,b)=>a.id.localeCompare(b.id));
 const roots=collect([...tiles]);assert.equal(roots.length,trees.length);assert.deepEqual(roots,collect([...tiles].reverse()));
 for(const t of roots)assert(Math.abs(t.y-w.groundHeightAt(t.wx,t.wz)+.035)<1e-6,'valley trees must sit on the revised terrain');
 const center=sitePoint(p,0,0),outer=sitePoint(p,-100,80);
 assert(Math.abs(w.groundHeightAt(center.x,center.z)-p.y)<.03,'stone circle must be level');
 assert(w.groundHeightAt(outer.x,outer.z)-p.y>1.5,'outer field needs gentle valley relief');
 assert(w.authored().groundcoverExcludes(center.x,center.z,.15));
 report.seeds.push({seed,x:p.x,z:p.z,grade:p.journey.maxGrade,routeLength:p.journey.length,nativeTrees:trees.length});
}
const ctx=new Proxy({},{get:(o,k)=>o[k]||(()=>{}),set:(o,k,v)=>(o[k]=v,true)});globalThis.document={createElement:()=>({getContext:()=>ctx})};
const tex=new THREE.DataTexture(new Uint8Array([128,128,128,255]),1,1),w=Object.assign(Object.create(World.prototype),{seed:42,size:64,stoneTexture:tex,asphaltTexture:tex,gravelTexture:tex});
for(const name of ['sadStoneNormal','sadStoneRoughness','sadWoodColor','sadWoodNormal','sadWoodRoughness','sadCobbleColor','sadCobbleNormal','sadCobbleRoughness'])w[name]=tex;
const renderer=createAuthoredDiscoveryRenderer(w),p=w.authored().plan('sad_hill');
const start=performance.now();renderer.prepareCemetery();const preparationMs=performance.now()-start;
const scene=renderer.build(p),revisit=renderer.build(p),stats=scene.userData.authoredDiscovery;
assert(stats.triangles<=p.budget.triangles);assert(stats.drawCalls<=24);
assert.equal(scene.userData.lightSources.length,0,'historical grave field has no invented luminous fixtures');
assert(scene.children.filter(o=>o.isInstancedMesh).length>=16,'grave repetition must use hardware instancing');
let instances=0;
scene.children.forEach((o,i)=>{
 assert.equal(o.geometry,revisit.children[i].geometry,'return visits share geometry');
 if(o.isInstancedMesh){assert.notEqual(o.instanceMatrix,revisit.children[i].instanceMatrix,'independent instance buffers have independent GPU lifetimes');instances+=o.count;for(const v of o.instanceMatrix.array)assert(Number.isFinite(v));}
 if(o.material.map===tex&&o.name.includes('crosses')){assert.equal(o.material.normalMap,tex);assert.equal(o.material.roughnessMap,tex);}
});
assert(instances>39000&&instances<44000);assert(renderer.state.geometryBytes<200000,'shared geometry prevents per-grave vertex duplication');
assert(renderer.state.instanceBytes<4*1024*1024,'bounded resident instance memory');
for(let i=0;i<10;i++){const g=renderer.build(p);g.traverse(o=>{if(o.isInstancedMesh)o.dispose();});}assert.equal(renderer.state.builds,1,'no regeneration during revisits');
const manifest=JSON.parse(readFileSync('public/assets/sad-hill/manifest.json'));
for(const asset of manifest.files){const bytes=readFileSync('public/assets/sad-hill/'+asset.file);assert.equal(createHash('sha256').update(bytes).digest('hex'),asset.sha256);assert.equal(asset.license,'CC0-1.0');assert(asset.source.startsWith('https://dl.polyhaven.org/'));}
report.render={...stats,instances,geometryBytes:renderer.state.geometryBytes,instanceBytes:renderer.state.instanceBytes,preparationMs};report.maps={count:manifest.files.length,bytes:manifest.files.reduce((n,a)=>n+a.bytes,0)};report.passed=true;
mkdirSync('artifacts',{recursive:true});writeFileSync('artifacts/sad-hill-checks.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
for(const s of [scene,revisit])s.traverse(o=>{if(o.isInstancedMesh)o.dispose();});renderer.dispose();tex.dispose();
