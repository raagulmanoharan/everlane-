import assert from 'node:assert/strict';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {World} from '../src/world.js';
import {createPhysics} from '../src/physics.js';
import {journeyRoadCells,sampleJourney} from '../src/authored-journeys.js';
import {sitePoint} from '../src/authored-sites.js';

// The longer campus acceptance test drives the complete route from a highway
// entrance to its separate exit. This check independently exercises both
// physical levels of the actual crossing, in both directions, without resets.
const world=Object.assign(Object.create(World.prototype),{seed:2,size:64}),plan=world.authored().plan('north_observatory');
const config=JSON.parse(readFileSync(new URL('../public/assets/uploaded-car-surfaces.json',import.meta.url))).vehicleConfig;
const cells=journeyRoadCells(plan,{deckOnly:true});
const crossing=cells.filter(c=>Math.abs(c.center.x-world.roadCenter(c.center.z))<world.roadHalfWidth(c.center.z)).sort((a,b)=>Math.abs(a.center.x-world.roadCenter(a.center.z))-Math.abs(b.center.x-world.roadCenter(b.center.z)))[0];
assert(crossing,'research branch needs a genuine independent upper/lower crossing');
const upper=plan.journey.edges.find(e=>e.id===crossing.edge),results=[];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

function routeFor(level,reverse){
  let points=[];
  if(level==='upper'){
    const from=Math.max(0,crossing.station-75),to=Math.min(upper.length,crossing.station+75),count=Math.ceil((to-from)/2);
    for(let i=0;i<=count;i++){
      const q=sampleJourney(plan,upper.id,(from+(to-from)*i/count)/upper.length),v=sitePoint(plan,q.x,q.z);
      points.push({x:v.x,y:q.y+.055,z:v.z});
    }
  }else for(let i=0;i<=70;i++){
    const z=crossing.center.z-70+i*2;points.push({x:world.roadCenter(z)-1.8,y:world.roadHeight(z)+.055,z});
  }
  if(reverse)points.reverse();let s=0;
  return points.map((q,i)=>({...q,s:i?(s+=Math.hypot(q.x-points[i-1].x,q.z-points[i-1].z)):0}));
}

async function drive(points,level,reverse){
  const first=points[0],next=points[1],yaw=Math.atan2(-(next.x-first.x),-(next.z-first.z));
  const car=await createPhysics(world,first.x,first.z,config,{deferRecovery:true});
  car.body.setTranslation({x:first.x,y:first.y+1.2,z:first.z},true);car.body.setRotation({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)},true);
  try{
    for(let i=0;i<120;i++)car.step(1/60,new Set());
    let progress=0,maximumError=0,minimumUpperClearance=Infinity,maximumLowerClearance=0,crossed=false;
    const total=points.at(-1).s,at=s=>{
      const i=Math.min(points.length-2,Math.max(0,points.findIndex(q=>q.s>=clamp(s,0,total))-1)),a=points[i],b=points[i+1],t=clamp((s-a.s)/(b.s-a.s||1),0,1);
      return{x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,y:a.y+(b.y-a.y)*t};
    };
    const maximumSteps=Math.ceil(total/3*60)+1200;
    for(let step=0;step<maximumSteps;step++){
      const pos=car.body.translation();let best=null;
      for(let i=1;i<points.length;i++){
        const a=points[i-1],b=points[i];if(Math.abs(a.s-progress)>20)continue;
        const dx=b.x-a.x,dz=b.z-a.z,t=clamp(((pos.x-a.x)*dx+(pos.z-a.z)*dz)/(dx*dx+dz*dz||1),0,1),x=a.x+dx*t,z=a.z+dz*t,error=Math.hypot(pos.x-x,pos.z-z);
        if(!best||error<best.error)best={error,s:a.s+(b.s-a.s)*t};
      }
      assert(best,'route tracker lost the crossing');progress=best.s;maximumError=Math.max(maximumError,best.error);
      assert(best.error<2.5,`${level}/${reverse}: car left crossing road at ${progress.toFixed(1)}m (${best.error.toFixed(2)}m)`);
      assert(!car.recovery.pending&&car.recovery.count===0,`${level}/${reverse}: crossing relied on recovery (${car.recovery.reason})`);
      const expected=at(progress);assert(Math.abs(pos.y-expected.y)<2,`${level}/${reverse}: vehicle changed to the wrong stacked surface at ${progress.toFixed(1)}m (${pos.y.toFixed(2)}m vs surface ${expected.y.toFixed(2)}m)`);
      if(Math.hypot(pos.x-crossing.center.x,pos.z-crossing.center.z)<20){
        crossed=true;const clearance=pos.y-world.roadHeight(pos.z);
        if(level==='upper')minimumUpperClearance=Math.min(minimumUpperClearance,clearance);else maximumLowerClearance=Math.max(maximumLowerClearance,clearance);
      }
      if(progress>total-2)break;
      const speed=Math.abs(car.speed()),look=7+speed*.6,target=at(progress+look),q=car.body.rotation();
      const current=Math.atan2(2*(q.w*q.y+q.x*q.z),1-2*(q.x*q.x+q.y*q.y)),desired=Math.atan2(-(target.x-pos.x),-(target.z-pos.z)),error=Math.atan2(Math.sin(desired-current),Math.cos(desired-current));
      const steeringLimit=Math.min(1,Math.atan(2.91*6.8/Math.max(1,speed*speed))/.58);
      car.step(1/60,{gas:clamp((5.5-speed)*.8+.15,0,1),brake:clamp((speed-5.7)*.4,0,1),reverse:0,handbrake:0,steering:clamp(-Math.atan(2*2.912*Math.sin(error)/look)/(.58*steeringLimit),-1,1)});
    }
    assert(progress>total-2,`${level}/${reverse}: crossing traversal stalled at ${progress.toFixed(1)} / ${total.toFixed(1)}m`);
    assert(crossed,'car never reached the actual crossing');
    if(level==='upper')assert(minimumUpperClearance>6.5,'upper car must stay on its bridge');else assert(maximumLowerClearance<2,'lower car must pass beneath bridge');
    const traversalResets=car.recovery.count;let manualRecovery=null;
    if(level==='upper'){
      // The uninterrupted drive has already passed. This separate deliberate
      // manual reset proves recovery retains the bridge instead of the trunk
      // below it; it must not count as a reset used to complete the drive.
      const safe={...car.recovery.lastSafe};
      assert.equal(safe.structure,'deck','bridge travel must record a deck-level safe pose');
      assert.equal(safe.siteId,plan.id);assert.equal(safe.edge,upper.id);
      assert(Number.isFinite(safe.s),'safe pose must retain route arc length');
      car.requestRecovery('acceptance-manual');assert(car.recovery.pending);car.completeRecovery();
      const returned=car.body.translation();
      assert(Math.hypot(returned.x-safe.x,returned.z-safe.z)<.01&&Math.abs(returned.y-safe.y)<.01,'manual recovery must restore the saved road pose');
      for(let i=0;i<120;i++)car.step(1/60,new Set());
      const settled=car.body.translation(),surface=world.driveSurfaceAt(settled.x,settled.z,settled.y);
      assert.equal(surface?.structure,'deck');assert.equal(surface?.siteId,plan.id);assert.equal(surface?.edge,upper.id);
      assert(settled.y-world.roadHeight(settled.z)>6.5,'manual reset must not drop the car to the lower highway');
      assert.equal(car.recovery.count,1,'only the deliberate post-drive manual recovery is allowed');
      manualRecovery={siteId:surface.siteId,edge:surface.edge,structure:surface.structure,count:car.recovery.count,lowerRoadClearance:settled.y-world.roadHeight(settled.z)};
    }
    return{level,reverse,progress,total,maximumError,minimumUpperClearance:level==='upper'?minimumUpperClearance:null,maximumLowerClearance:level==='lower'?maximumLowerClearance:null,resets:traversalResets,manualRecovery};
  }finally{car.dispose();}
}
for(const level of ['upper','lower'])for(const reverse of [false,true])results.push(await drive(routeFor(level,reverse),level,reverse));
mkdirSync('artifacts',{recursive:true});writeFileSync('artifacts/flyover-directions.json',JSON.stringify({passed:true,site:plan.id,results},null,2));
console.log(JSON.stringify({passed:true,site:plan.id,results},null,2));
