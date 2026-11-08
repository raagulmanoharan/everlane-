import assert from 'node:assert/strict';
import {World} from '../src/world.js';
import {countyStreetPlan,countyStreetExcludes} from '../src/county-street-plan.js';
import {createPavementGrowthClearance,PAVEMENT_GROWTH_REACH} from '../src/pavement-growth-clearance.js';

const segmentDistance=(x,z,a,b)=>{
 const dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)));
 return Math.hypot(x-a.x-dx*t,z-a.z-dz*t);
};
const contains=(polygon,x,z)=>{let yes=false;for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
 const a=polygon[i],b=polygon[j];if((a[2]>z)!==(b[2]>z)&&x<(b[0]-a[0])*(z-a[2])/(b[2]-a[2])+a[0])yes=!yes;
}return yes;};
const scan=(plan,x,z,margin)=>plan.walks.some(w=>w.polygons.some(poly=>contains(poly,x,z)||poly.some((a,i)=>{
 const b=poly[(i+1)%poly.length];return segmentDistance(x,z,{x:a[0],z:a[2]},{x:b[0],z:b[2]})<margin;
})))||plan.paths.some(p=>segmentDistance(x,z,p.a,p.b)<p.width/2+margin);

// An independent direct scan exercises sides, corners, rotated polygons,
// finite path widths, their endpoints and a zero-length path.
let oracleCases=0,strictlyClear=0;
for(const angle of [0,.37,1.21,2.3]){
 const point=(x,z)=>({x:Math.cos(angle)*x+Math.sin(angle)*z,z:-Math.sin(angle)*x+Math.cos(angle)*z});
 const polygon=[[-10,-1],[10,-1],[10,1],[-10,1]].map(([x,z])=>{const p=point(x,z);return[p.x,0,p.z];});
 const plan={walks:[{polygons:[polygon]}],paths:[{a:point(-4,10),b:point(4,10),width:1.35},{a:point(15,-10),b:point(15,-10),width:2.2}]};
 const index=createPavementGrowthClearance(plan),samples=[[0,0],[0,1],[10,1],[10.15,1.15],[20,20],[0,9.325],[4,10],[4.675,10],[15,-10],[16.1,-10]];
 for(const delta of [-1e-10,0,1e-10])samples.push([0,1.15+delta],[10.15+delta,1],[4+.675+.15+delta,10],[16.1+.15+delta,-10]);
 for(const [x,z]of samples){const p=point(x,z),known=index.at(p.x,p.z);
  for(const margin of [0,.15,.5,8,-.2,NaN,Infinity,-Infinity]){
   const full=scan(plan,p.x,p.z,margin),reuse=margin>=0&&known>margin?false:scan(plan,p.x,p.z,margin);
   assert.equal(reuse,full,'positive indexed distance preserves the direct polygon/path exclusion');
   oracleCases++;if(margin>=0&&known>margin)strictlyClear++;
  }
 }
}
assert(strictlyClear>0,'the comparison exercises the proven-clear fast path');
const empty=createPavementGrowthClearance({walks:[],paths:[]});
assert.equal(empty.at(0,0),PAVEMENT_GROWTH_REACH);assert.equal(empty.at(-32,-32),8);

const roadCell=(id,x1,z1,x2,z2,width=8,deck=false)=>{
 const dx=x2-x1,dz=z2-z1,n=Math.hypot(dx,dz),nx=dz/n,nz=-dx/n,y=deck?9:0;
 const edge=(x,z,side)=>[x+nx*width/2*side,y,z+nz*width/2*side];
 return{id,edge:id,width,structure:deck?'deck':'ground',centers:[[x1,y,z1],[x2,y,z2]],center:{x:(x1+x2)/2,y,z:(z1+z2)/2},points:[edge(x1,z1,1),edge(x1,z1,-1),edge(x2,z2,1),edge(x2,z2,-1)]};
};
const cells=[roadCell('main',0,-24,0,24),roadCell('cross',-25,0,25,0),roadCell('deck',-25,15,25,15,8,true)];
const lot={id:'door:1',x:18,z:18,angle:.3,width:8,depth:8,offset:18,type:'shop',countyRoad:'main'};
const county={manifest:{},roads:new Map(cells.map(c=>[c.id,{urban:true,kind:'street',width:8}])),cellsNear:()=>cells,
 districts:{at:()=>({kind:'city',weight:1}),within:()=>[lot]}};
let roadCalls=0,authoredCalls=0,discoveryCalls=0,roadBlocked=false,authoredBlocked=false,discoveryBlocked=false;
const world=Object.assign(Object.create(World.prototype),{county,
 surfaceContext:()=>({excludes(){roadCalls++;return roadBlocked;}}),
 authored:()=>({groundcoverExcludes(){authoredCalls++;return authoredBlocked;}}),
 discoveryPlansNear(){discoveryCalls++;return discoveryBlocked?[{x:30,z:30,radius:1}]:[];},
});
const plan=countyStreetPlan(world,0,0),index=createPavementGrowthClearance(plan);
assert(plan.walks.length&&plan.paths.length,'integration fixture contains real planned walks and entry paths');
assert.equal(countyStreetExcludes(world,5.5,0),false,'crossing street keeps its open mouth');
assert.equal(countyStreetExcludes(world,5.5,15),true,'an overhead deck does not remove the walk');
let integrationCases=0;
for(let x=-30;x<=30;x+=2)for(let z=-30;z<=30;z+=2)for(const margin of [0,.15,.5,8,-.2,NaN]){
 assert.equal(countyStreetExcludes(world,x,z,margin,index.at(x,z)),countyStreetExcludes(world,x,z,margin),'matching-plan hint preserves shipped exclusions');integrationCases++;
}

// Instrument only the array search, preserving the completed plan geometry.
let scans=0;const originalSome=plan.walks.some;
plan.walks.some=function(...args){scans++;return originalSome.apply(this,args);};
try{
 const known=index.at(30,30);assert(known>.15);
 assert.equal(countyStreetExcludes(world,30,30,.15,known),false);assert.equal(scans,0,'a proven clear point skips the linear scan');
 for(const [margin,hint]of [[.15,undefined],[.15,NaN],[.15,.15],[.15,.1],[-.2,8],[NaN,8],[8,8],[Infinity,8]]){
  const before=scans,full=countyStreetExcludes(world,30,30,margin);
  assert.equal(countyStreetExcludes(world,30,30,margin,hint),full);assert.equal(scans,before+2,'unsupported/boundary hints retain the original scan');
 }
 scans=0;assert.equal(world.groundcoverExcludes(30,30,.15,Infinity,known),false);
 assert.equal(scans,0,'World forwards its fifth argument to the pavement gate');assert.equal(roadCalls,0);assert.equal(authoredCalls,1);assert.equal(discoveryCalls,1);
 world.groundcoverExcludes(30,30,.15,Infinity);assert.equal(scans,1,'existing callers without the pavement hint keep their scan');
 roadBlocked=true;const before=scans;
 assert.equal(world.groundcoverExcludes(30,30,.15,undefined,known),true);assert.equal(scans,before,'a clear pavement hint cannot bypass the road exclusion');
 roadBlocked=false;authoredBlocked=true;assert.equal(world.groundcoverExcludes(30,30,.15,Infinity,known),true);
 authoredBlocked=false;discoveryBlocked=true;assert.equal(world.groundcoverExcludes(30,30,.15,Infinity,known),true,'later authored/discovery masks remain active');
}finally{plan.walks.some=originalSome;}

// Civic paving is independent of the walk/path index and must precede the hint.
const civic={id:'court',x:0,z:0,y:0,angle:0,paving:[{x:0,z:20,w:20,d:20}],lanes:[]};
const civicWorld={county:{manifest:{civicSpaces:[civic]},cellsNear(){throw Error('civic hit must precede ordinary plan lookup');}}};
assert.equal(countyStreetExcludes(civicWorld,0,20,.15,8),true);
const civicIntegrated=Object.assign(Object.create(World.prototype),civicWorld,{
 surfaceContext(){throw Error('known road clearance must skip only the road query');},
 authored(){throw Error('the civic hit must short-circuit later masks');},
});
assert.equal(civicIntegrated.groundcoverExcludes(0,20,.15,Infinity,8),true,'World preserves civic priority with both clear hints');
assert.equal(countyStreetExcludes({county:null},0,0,.15,8),false);

// A foreign empty index would report 8 m inside this tile's real walk. Such a
// value is not a valid hint: callers must use this point's own immutable plan.
assert.equal(empty.at(5.5,15),8);assert.equal(countyStreetExcludes(world,5.5,15),true);
assert.equal(countyStreetExcludes(world,5.5,15,.15,index.at(5.5,15)),true);
console.log(JSON.stringify({passed:true,oracleCases,integrationCases,strictlyClear,checks:['strict margins and fallback','rotated sides/corners','path endpoints and zero length','8 m cap','same-plan ownership','civic priority','World fifth-argument forwarding','later exclusion masks']}));
