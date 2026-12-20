import assert from 'node:assert/strict';
import {Euler,Vector3} from 'three';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {botanicalAppearance,botanicalPlan} from '../src/botanical-plan.js';
import {generateBotanical} from '../src/botanical-geometry.js';

// Compare the same roots in the native (worker) and resident atlas paths.
// Cover the complete coastal planting, with unmodified street and garden controls.
const county=readAtlas(),seed=county.manifest.seedNumber;
const world=Object.assign(Object.create(World.prototype),{county,route:createCountyRoute(county),seed,size:64});
const forms=new Set(),phases=new Set(),poses=new Set(),v=new Vector3();
let trees=0,greywater=0,pines=0,low=0,geometry=0,total=0,fullSprays=0,minimum=Infinity;
let far=0,oldFar=0,nearestTree=null;
for(const bed of county.greywater.values()){
 const {wx,wz}=bed.trees[0]??{};
 if(!Number.isFinite(wx))continue;
 const tile=world.treesAt(Math.round(wx/64),Math.round(wz/64));
 for(const root of tile){
   if(root.id.startsWith('greywater:'))greywater++;
   if(!root.passTree&&!root.id.startsWith('near-grove:'))continue;
   const plan=botanicalPlan(root,seed);
   const {options,...proxy}=plan;
   assert.deepEqual(proxy,botanicalAppearance(root,seed));
   if(root.height)assert.equal(plan.height,root.height);
   assert(Math.abs(plan.sweep)<.2);
   for(const tier of [0,1]){
     const packed=Math.fround(tier+plan.sweep);
     assert.equal(Math.floor(packed+.5),tier);
     assert(Math.abs((packed-tier)-plan.sweep)<1e-7);
   }
   trees++;
   if(root.coverOnly)continue;
   const pair=generateBotanical(options,'both',{webgpu:true});
   if(geometry<3){
     for(const detail of ['full','far'])
       assert.deepEqual(pair[detail],generateBotanical(structuredClone(options),detail,{webgpu:true}));
   }
   geometry++;
   const rotation=new Euler(plan.lean,root.rotation,0),scale=plan.height/10;
   const gap=world.roadClearance(root.wx,root.wz,plan.height);
   for(const mesh of Object.values(pair)){
     assert.equal(mesh.bark.uv[1],pair.full.bark.uv[1]);
     assert(Math.abs(mesh.bark.position[1])<.001);
     for(const part of [mesh.bark,mesh.foliage]){
       assert(part.uv.every(Number.isFinite));
       for(let i=0;i<part.position.length;i+=3){
         v.fromArray(part.position,i).multiplyScalar(scale);
         v.x*=plan.width;v.z*=plan.width;v.applyEuler(rotation);
         assert(Number.isFinite(v.y));
         if(v.y>3.6)continue;
         low++;
         // A lower bound suffices except for a wide branch near the pavement.
         let clearance=gap-Math.hypot(v.x,v.z);
         if(clearance<1)clearance=world.roadClearance(root.wx+v.x,root.wz+v.z,plan.height);
         if(clearance<minimum){minimum=clearance;nearestTree=root.id;}
         assert(clearance>.35,root.id+' overhangs the roadway');
       }
     }
   }
   if(!plan.evergreen)continue;
   pines++;
   forms.add((plan.seed>>>7)%5);
   phases.add(pair.full.bark.uv[1]);
   poses.add(Math.round(plan.sweep*100));
   total+=pair.full.leafCount;
   const unpruned=options.branch.children[0]*options.leaves.count;
   fullSprays+=unpruned;
   oldFar+=Math.ceil(unpruned/(unpruned>=700?3:2));
   far+=pair.far.foliage.index.length/(pair.full.foliage.index.length/pair.full.leafCount);
 }
}
for(const root of [{id:'street-grove:8',streetTree:true},{id:'hollow_grove:forest:8'},{id:'garden-grove:4'}])
 assert.equal(botanicalPlan({...root,height:11,rotation:1},seed).options.habit,undefined);
console.log({greywater,trees,geometry,pines,low,minimum,nearestTree,forms:forms.size,barkPhases:phases.size,leans:poses.size,total,fullSprays,far,oldFar});
assert.equal(greywater,232,'Complete set of Greywater roadside trees');
assert(geometry>=200&&pines>=150&&low>500000);
assert.equal(forms.size,5);
assert(phases.size>=90&&poses.size>=20);
assert(total<fullSprays&&total>fullSprays*.62);
