import assert from 'node:assert/strict';
import {createPlaceModules} from '../src/place-modules.js';
import {createRegions} from '../src/regions.js';
const built=new Set(['roadside_cafe','service_stop','lodge','playground','fountain_plaza']);
let checked=0;
for(const seed of ['picturesque','evergreen','another seed']){
 const regions=createRegions(seed),p=createPlaceModules(seed,{regions});
 for(let i=-200;i<=200;i++){
  const site=p.ruralAt(i);if(!site||!built.has(site.type))continue;
  assert(site.context.suitable);assert(site.context.grade<.04);checked++;
  const region=regions.sample(site.z);
  if(site.type!=='lodge')assert.notEqual(region.biome,'forest');
  if(['playground','fountain_plaza'].includes(site.type)){
   const v=regions.villageCentersNear(site.z,900).find(v=>v.id===site.context.settlementId);
   assert(v,'civic site must have a real nearby settlement');
   assert(Math.abs(site.z-v.z)>=v.radius+40,'civic pad must clear existing village lots');
  }
 }
 for(const options of [{waterAt:()=>true},{terrainHeight:()=>100},{roadHeight:z=>z*.1}]){
  const rejected=createPlaceModules(seed,{regions,...options});
  for(let i=-80;i<=80;i++)assert(!built.has(rejected.ruralAt(i)?.type),'unsafe footprint must reject developed site');
 }
}
assert(checked>20);
// A wet first side must select the dry opposite side before falling back.
const regions=createRegions('picturesque');let opposite=0;
for(let i=-100;i<100;i++){
 const a=createPlaceModules('picturesque',{regions}).ruralAt(i);if(!a||!built.has(a.type))continue;
 const b=createPlaceModules('picturesque',{regions,waterAt:x=>x*a.side>0}).ruralAt(i);
 assert.equal(b.type,a.type);assert.equal(b.side,-a.side);opposite++;
}
assert(opposite>5);console.log(JSON.stringify({passed:true,qualified:checked,oppositeSideChecks:opposite}));
