import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createCountyLandforms,COUNTY_LANDFORMS} from '../src/county-landforms.js';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {sadHillRelief,sadHillFieldWeight} from '../src/sad-hill-layout.js';

const settings=COUNTY_LANDFORMS,field=createCountyLandforms(9101),report={passed:false,regions:[],roadSamples:0,maxRoadIntrusion:-Infinity};
for(const region of settings.regions){
 let min=Infinity,max=-Infinity,changed=0,maxStep=0;
 for(let z=region.z-region.rz;z<=region.z+region.rz;z+=37)for(let x=region.x-region.rx;x<=region.x+region.rx;x+=43){
  const y=field(x,z,125);min=Math.min(min,y);max=Math.max(max,y);changed+=y>0;
  maxStep=Math.max(maxStep,Math.abs(field(x+.001,z,125)-y));
  assert.equal(y,field(x,z,125));assert(y>=0&&y<550);
 }
 assert(max>120,'landform is meaningful regional enclosure, not centimetre noise');assert(maxStep<.01,'no boundary wall or clipped ridge');
 report.regions.push({id:region.id,min,max,changed,maxStep});
}
for(const clear of [-10,0,6.1,14]){
 const protectedField=createCountyLandforms(9101,()=>clear);
 for(const r of settings.regions)for(let k=0;k<100;k++)assert.equal(protectedField(r.x+k*4,r.z+k*3,150),0,'entire running surface and soil bed unchanged');
}
for(const distance of [settings.roadMargin,settings.roadMargin+settings.roadFeather]){
 const sample=d=>createCountyLandforms(9101,()=>d)(21400,-59890,140);
 assert(Math.abs(sample(distance-.001)-sample(distance+.001))<.00001,'C1 road feather');
}
for(const p of [[-8000,-21000],[800,-3000],[-23800,-8000],[-26000,-54000]])assert.equal(field(...p,120),0,'unrelated districts unchanged');
const county=readAtlas(),world=Object.assign(Object.create(World.prototype),{county,seed:county.manifest.seedNumber,route:createCountyRoute(county),size:64}),actualField=createCountyLandforms(county.manifest.seedNumber);
for(const road of county.manifest.roads)for(let i=road.start;i<road.start+road.count-1;i+=8){
 const k=i*8,x=county.points[k],z=county.points[k+2];
 if(actualField(x,z,125)===0)continue;
 if(county.points[k+6]&4)continue;
 for(const side of [-.85,0,.85]){
  const px=x+county.points[k+5]*road.width*.5*side,pz=z-county.points[k+4]*road.width*.5*side;
  const q=county.candidates(px,pz).find(q=>q.edge===road.id);if(!q)continue;
  const delta=world.groundHeightAt(px,pz)-q.surfaceY;
  report.roadSamples++;report.maxRoadIntrusion=Math.max(report.maxRoadIntrusion,delta);assert(delta<.04,`terrain protrudes through ${road.id}: ${delta}`);
 }
}
assert(report.roadSamples>1000);
// The arena and all grave roots remain on the former small-scale relief.
const graveBaseline=JSON.parse(fs.readFileSync(new URL('./fixtures/sad-hill-grave-ground-before.json',import.meta.url)));
let maxGraveDelta=0;for(const [x,z,height] of graveBaseline.points)maxGraveDelta=Math.max(maxGraveDelta,Math.abs(sadHillRelief(x,z)-height));
assert(maxGraveDelta<1e-12);
assert(Math.abs(sadHillRelief(0,500))<4,'longitudinal entrance/saddle stays open');
const hills=[[-430,-80],[420,230],[-160,710],[390,-540]].map(([x,z])=>({x,z,relief:sadHillRelief(x,z),weight:sadHillFieldWeight(x,z)}));
assert(hills.filter(h=>h.relief*h.weight>30).length>=3,'multiple unequal physical hills surround the cemetery');
report.cemetery={maxGraveDelta,hills};report.passed=true;
fs.mkdirSync('artifacts/fidelity-closeout-2026-11-05/terrain',{recursive:true});
fs.writeFileSync('artifacts/fidelity-closeout-2026-11-05/terrain/landforms-tests.json',JSON.stringify(report,null,2));
console.log(JSON.stringify(report,null,2));
