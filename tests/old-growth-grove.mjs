import assert from 'node:assert/strict';
import * as THREE from 'three';
import {World} from '../src/world.js';
import {oldGrowthPlanting,buildOldGrowthPlacements} from '../src/old-growth-grove.js';
import {botanicalPlan} from '../src/botanical-plan.js';
import {generateBotanical} from '../src/botanical-geometry.js';
import {nearestJourney} from '../src/authored-journeys.js';
import {sitePoint} from '../src/authored-sites.js';
import {createAuthoredDiscoveryRenderer} from '../src/authored-discovery-renderer.js';
import {mkdirSync,writeFileSync} from 'node:fs';
const finish=g=>{let r;do{r=g.next();}while(!r.done);return r.value;};
const report={passed:false,seeds:[],nativeGeometry:[]};
for(const seed of [42,1,-379914100]){
 const world=Object.assign(Object.create(World.prototype),{seed,size:64}),plan=world.authored().plan('hollow_grove'),forest=oldGrowthPlanting(plan,seed);
 assert(forest.length>=180&&forest.length<320,'dense finite forest, not a handful of hero sculptures');
 assert.equal(new Set(forest.map(t=>t.id)).size,forest.length);
 assert.equal(new Set(forest.map(t=>t.preset)).size,3,'mixed natural silhouettes');
 assert(Math.max(...forest.map(t=>t.height))>42&&Math.min(...forest.map(t=>t.height))<27,'a layered canopy, not one roof height');
 assert.equal(plan.gradedFoundations.length,1,'only the small stopping bay is flattened');
 assert.equal(plan.journey.junctions.length,2);assert(plan.journey.maxGrade<.08);
 assert.equal(plan.mapCode,'NS-11');assert(!/hollow|passage|112/.test(plan.name+' '+plan.approach.arrival));
 const tiles=new Set();
 for(const t of forest){
  const q=nearestJourney(plan,t.x,t.z);assert(!q||q.distance>=q.width/2+7,'trunks leave both lanes, shoulders and chase camera clear');
  assert(forest.some(b=>b!==t&&Math.hypot(t.x-b.x,t.z-b.z)<40),'trees must have neighbouring stands');
  const p=sitePoint(plan,t.x,t.z);tiles.add(`${Math.floor((p.x+32)/64)},${Math.floor((p.z+32)/64)}`);
 }
 const collect=order=>order.flatMap(key=>finish(buildOldGrowthPlacements(world,...key.split(',').map(Number)))).sort((a,b)=>a.id.localeCompare(b.id));
 const trees=collect([...tiles]);assert.deepEqual(trees,collect([...tiles].reverse()),'chunk ordering preserves root ownership and seeds');
 assert.equal(new Set(trees.map(t=>t.id)).size,trees.length);
 for(const t of trees){assert(Math.abs(t.y-world.groundHeightAt(t.wx,t.wz)+.06)<1e-6,'every trunk is grounded on actual relief');assert.equal(botanicalPlan(t,seed).height,t.height);}
 const other=Object.assign(Object.create(World.prototype),{seed,size:64});assert.deepEqual(forest,oldGrowthPlanting(other.authored().plan('hollow_grove'),seed),'revisits reproduce the same forest');
 // Native branches near the driver must remain outside the roadway. Sample
 // the closest broadleaf of each species, including its actual lean/rotation.
 if(seed===42)for(const preset of ['Oak Large','Ash Large','Pine Large']){
  const t=forest.filter(t=>t.preset===preset).sort((a,b)=>(nearestJourney(plan,a.x,a.z)?.distance??Infinity)-(nearestJourney(plan,b.x,b.z)?.distance??Infinity))[0],p=botanicalPlan(t,seed),data=generateBotanical(p.options,'full');
  const matrix=new THREE.Matrix4().compose(new THREE.Vector3(t.x,0,t.z),new THREE.Quaternion().setFromEuler(new THREE.Euler(p.lean,t.rotation,0)),new THREE.Vector3(p.height/10*p.width,p.height/10,p.height/10/p.width)),v=new THREE.Vector3();let lowPoints=0;
  for(let i=0;i<data.bark.position.length;i+=3){v.fromArray(data.bark.position,i).applyMatrix4(matrix);if(v.y<0||v.y>5)continue;lowPoints++;const q=nearestJourney(plan,v.x,v.z);assert(!q||q.distance>q.width/2+1,'native low branch intrudes into the driver/camera clearance');}
  assert(lowPoints>10);assert(data.foliage.index.length>10000);assert(data.bark.uv.length>1000);
  report.nativeGeometry.push({preset,triangles:(data.bark.index.length+data.foliage.index.length)/3,lowBranchPointsChecked:lowPoints});
 }
 report.seeds.push({seed,plannedTrees:forest.length,groundedTrees:trees.length,tiles:tiles.size,heightRange:[Math.min(...forest.map(t=>t.height)),Math.max(...forest.map(t=>t.height))]});
}
const ctx=new Proxy({},{get:(o,k)=>o[k]||(()=>{}),set:(o,k,v)=>(o[k]=v,true)});globalThis.document={createElement:()=>({getContext:()=>ctx})};
const texture=new THREE.DataTexture(new Uint8Array([128,128,128,255]),1,1),world=Object.assign(Object.create(World.prototype),{seed:42,size:64,stoneTexture:texture,asphaltTexture:texture,gravelTexture:texture});
const renderer=createAuthoredDiscoveryRenderer(world),plan=world.authored().plan('hollow_grove');renderer.prepareGrove();const site=renderer.build(plan),stats=site.userData.authoredDiscovery;
assert(stats.triangles<2000&&stats.drawCalls<=6,'only small props remain in the authored mesh; trees stream through the native pipeline');
assert.equal(site.userData.practicalLights.length,2);assert(site.userData.authoredPlants.length>400);
const before=renderer.state.builds;for(let i=0;i<20;i++)renderer.build(plan);assert.equal(renderer.state.builds,before,'revisits reuse shared fixtures');
const bounds=new THREE.Box3();site.rotation.set(0,0,0);site.position.set(0,0,0);site.updateMatrixWorld(true);bounds.setFromObject(site);assert(bounds.max.y<5,'no bespoke giant trunk remains');
report.props={triangles:stats.triangles,drawCalls:stats.drawCalls,plants:site.userData.authoredPlants.length};report.passed=true;
mkdirSync('artifacts',{recursive:true});writeFileSync('artifacts/old-growth-grove.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));renderer.dispose();texture.dispose();
