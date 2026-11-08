import assert from 'node:assert/strict';
import {createCountySurfaceContext,COUNTY_SURFACE_BUDGET} from '../src/county-surface-context.js';

// More than one hierarchy leaf, mixed ground/deck segments, varying widths,
// synthetic apron wings and rotated pier feet. The oracle is the original
// complete scalar scan, with no hierarchy or segment-envelope pruning.
const roads=Array.from({length:128},(_,i)=>{
 const x=(i%16)*17-130,z=Math.floor(i/16)*29-100,angle=i*.27;
 return {id:String(i),width:4+i%9,structure:i%3?'ground':'deck',
  centers:[[x,i%3?0:9,x*.03+z],[x+Math.sin(angle)*19,i%3?0:11,x*.03+z+Math.cos(angle)*19]],pavementCuts:i%11===0};
});
const supports=[{x:18,z:28,rotationY:.31,halfExtents:[1.7,5,1.2]},{x:-47,z:-37,rotationY:1.8,halfExtents:[2.1,7,1.5]}];
const groundAt=(x,z)=>Math.sin(x*.02)*3+Math.cos(z*.03)*2;
const candidates=(x,z)=>x>7&&x<20&&z>15&&z<35?[{structure:'ground'}]:[];
const county={manifest:{bridges:[]},cellsNear:()=>roads,supportsNear:()=>supports,candidates};
const context=createCountySurfaceContext(county,{groundAt});
function original(x,z,{height=1,groundY,margin=0,includeSupports=true}={}){
 let result=Infinity,base=groundY;
 for(const r of roads){
  const a=r.centers[0],b=r.centers[1],dx=b[0]-a[0],dz=b[2]-a[2],length2=dx*dx+dz*dz;
  const t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[2])*dz)/(length2||1)));
  const distance=Math.hypot(x-a[0]-dx*t,z-a[2]-dz*t)-r.width/2;
  if(distance>=result||distance>64)continue;
  if(r.structure==='deck'){
   const ay=a[1]-.055,by=b[1]-.055,top=ay+(by-ay)*t+.055;base??=groundAt(x,z);
   if(base>top+.35||base+height<top-1.2-.35)continue;
  }
  result=distance;
 }
 if(result>-margin&&result<26)for(const q of candidates(x,z))result=Math.min(result,-.1);
 if(includeSupports)for(const p of supports){
  const c=Math.cos(p.rotationY),s=Math.sin(p.rotationY),dx=x-p.x,dz=z-p.z;
  const u=Math.abs(c*dx-s*dz)-p.halfExtents[0]-.3,v=Math.abs(s*dx+c*dz)-p.halfExtents[2]-.3;
  result=Math.min(result,Math.hypot(Math.max(u,0),Math.max(v,0))+Math.min(Math.max(u,v),0));
 }
 return result-margin;
}
let queries=0;
for(let x=-160;x<170;x+=13.7)for(let z=-130;z<160;z+=17.1)for(const height of [.2,1,12,24])for(const margin of [-.3,0,.15,2]){
 const options={height,margin,groundY:queries%3?undefined:16,includeSupports:queries%2===0};
 assert.equal(context.clearance(x,z,options),original(x,z,options),'indexed clearance must match the original mixed-height/support scan exactly');queries++;
}
assert(context.state.indexBytes>0,'fixture actually constructs indexed buckets');
for(let i=0;i<250;i++)context.clearance(i*100,200,{height:1});
assert(context.state.buckets<=COUNTY_SURFACE_BUDGET.buckets);assert(context.state.indexBytes<=COUNTY_SURFACE_BUDGET.indexBytes);
context.clear();assert.equal(context.state.indexBytes,0);
assert.equal(context.clearance(12,24,{height:12}),original(12,24,{height:12}));
console.log(JSON.stringify({passed:true,queries,checks:['multi-leaf pruning','exact signed clearance','mixed heights','above/below deck','apron membership','rotated footings','eviction/rebuild']}));
