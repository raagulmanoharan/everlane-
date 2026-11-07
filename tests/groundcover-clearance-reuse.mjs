import assert from 'node:assert/strict';
import {World} from '../src/world.js';
import {createCountySurfaceContext} from '../src/county-surface-context.js';

function worldFor(context,{authored=false,discovery=false}={}){
 const calls=[];
 const world=Object.assign(Object.create(World.prototype),{
  county:null,
  surfaceContext(){calls.push('road');return context;},
  authored:()=>({groundcoverExcludes(){calls.push('authored');return authored;}}),
  discoveryPlansNear(){calls.push('discovery');return discovery?[{x:0,z:0,radius:10}]:[];},
 });return {world,calls};
}
let f=worldFor({excludes(){throw Error('known positive clearance must bypass road query');}});
assert.equal(f.world.groundcoverExcludes(0,0,.15,.25),false);
assert.deepEqual(f.calls,['authored','discovery'],'only the repeated road predicate is omitted');
f=worldFor({excludes(){throw Error('Infinity is a valid clear result');}});
assert.equal(f.world.groundcoverExcludes(0,0,.15,Infinity),false);
for(const [margin,known]of [[.15,undefined],[.15,NaN],[.15,.15],[0,0],[0,-0],[.15,.1],[-.2,1],[NaN,1],[Infinity,Infinity],[-Infinity,Infinity]]){
 let queries=0;f=worldFor({excludes(x,z,options){queries++;assert.deepEqual(options,{height:1,margin});return true;}});
 assert.equal(f.world.groundcoverExcludes(0,0,margin,known),true);
 assert.equal(queries,1,'unknown, boundary or unsupported margins retain the full road query');
 assert.deepEqual(f.calls,['road'],'road exclusion retains original short-circuit ordering');
}
for(const later of ['authored','discovery']){
 f=worldFor({excludes(){throw Error('known clearance must bypass road query');}},{[later]:true});
 assert.equal(f.world.groundcoverExcludes(0,0,.15,.25),true,`${later} still excludes known road-clear roots`);
 assert.deepEqual(f.calls,later==='authored'?['authored']:['authored','discovery']);
}

// An actual surface context exercises a ground ribbon, an overhead deck, an
// apron outside the ribbon and pier footings. The only reused value is the
// exact height-1, zero-margin, default-support query used by county grass.
const roads=[
 {id:'ground',width:8,structure:'ground',a:[0,0,-100],b:[0,0,100],apron:true},
 {id:'deck',width:10,structure:'deck',a:[-100,12,0],b:[100,12,0]},
],points=new Float32Array(roads.length*16);
for(const [index,r]of roads.entries()){
 r.index=index*2;const dx=r.b[0]-r.a[0],dz=r.b[2]-r.a[2],run=Math.hypot(dx,dz);
 for(const [end,p]of [r.a,r.b].entries())points.set([p[0],p[1],p[2],end*run,dx/run,dz/run,(r.structure==='deck'?4:0)|(r.apron?32:0),0],(r.index+end)*8);
}
function query(x,z,radius){return roads.flatMap(r=>{
 const dx=r.b[0]-r.a[0],dz=r.b[2]-r.a[2],length=dx*dx+dz*dz,t=Math.max(0,Math.min(1,((x-r.a[0])*dx+(z-r.a[2])*dz)/length)),
  wx=r.a[0]+dx*t,wz=r.a[2]+dz*t,distance=Math.hypot(x-wx,z-wz);
 return distance>radius?[]:[{id:r.id,index:r.index,road:r,width:r.width,structure:r.structure,surfaceY:r.a[1]+.055,y:r.a[1],distance,worldX:wx,worldZ:wz}];
});}
const county={points,manifest:{bridges:[]},surfacesNear:query,
 candidates:(x,z)=>x>=6&&x<=9&&z>=18&&z<=22?[{structure:'ground'}]:[],
 supportsNear:()=>[{x:16,z:0,rotationY:.3,halfExtents:[1,5,1]}],terrainAt:()=>0,grade:()=>0};
const context=createCountySurfaceContext(county),w=worldFor(context).world;
let compared=0,clearUnderDeck=false,blockedPier=false,blockedApron=false;
for(const [x,z]of [[0,20],[4.15,30],[4.25,30],[30,0],[16,0],[8,20],[8,23],[150,150]]){
 const raw=context.clearance(x,z,{height:1});
 if(x===30)clearUnderDeck=raw>1;
 if(x===16)blockedPier=raw<=0;
 if(x===8&&z===20)blockedApron=raw<=0;
 for(const margin of [0,.15,.5,-.2,NaN,Infinity,-Infinity]){
  assert.equal(w.groundcoverExcludes(x,z,margin,raw),w.groundcoverExcludes(x,z,margin),'known-clear reuse preserves real ribbon/apron/deck/support exclusion');compared++;
 }
}
assert(clearUnderDeck&&blockedPier&&blockedApron);
console.log(JSON.stringify({passed:true,compared,checks:['known/unknown query counts','strict boundaries','nonfinite and negative margins','other exclusion order','ground ribbon','apron','deck','support footing']}));
