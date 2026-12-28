import assert from 'node:assert/strict';
import {Scene} from 'three';
import {createTyreSpray} from '../src/tyre-spray.js';
import {looseDust,looseStrength} from '../src/tyre-debris.js';
import {WET_CLIMATE} from '../src/climate.js';
import {createJoltVehicle,ColliderDesc} from '../src/vehicle-jolt.js';
import {contactMaterialId} from '../src/driving-surfaces.js';

const weather={wetness:WET_CLIMATE.initial,wind:.55,rainIntensity:0,daylight:.8,snowBlend:0};
const scene=new Scene(),spray=createTyreSpray(scene),mesh=scene.getObjectByName('Loose road wake');
const {debrisRoot:roots,debrisFlight:arcs,debrisStyle:styles}=mesh.geometry.attributes;
const wheel={contact:true,normalY:1,surface:'dirt',roll:13,scrub:.12,loadShare:.25,x:0,y:36,z:0};
const contact={sampleTime:0,speed:13,epoch:0,wheels:[-1,1,-1,1].map((x,i)=>({...wheel,x,z:i<2?-1:1}))};
const dt=1/30,program=mesh.material.customProgramCacheKey();
const tick=(metres=-.4,state=weather)=>{
  contact.sampleTime+=dt;
  for(const w of contact.wheels)w.z+=metres;
  spray.update(dt,contact,state);
};
const restart=(surface,metres,state)=>{
  contact.epoch++;
  for(const w of contact.wheels)w.surface=surface;
  tick(metres,state);
  assert.equal(spray.state.active,0,'an isolated reset patch has no measured travel');
  tick(metres,state);
};
for(const surface of ['asphalt','concrete','metal','grass','wood','snow','rock','terrain']){
  assert.equal(looseStrength({...wheel,surface},13,0),0);
}
for(const patch of [{roll:0},{loadShare:0},{contact:false},{normalY:.02}]){
  assert.equal(looseStrength({...wheel,...patch},13,0),0);
}
assert.equal(looseStrength(wheel,0,0),0);
assert.equal(looseStrength(wheel,13,1),0);
assert(looseDust('gravel',WET_CLIMATE.initial,0)>0,'mineral fines lift between showers');
assert.equal(looseDust('gravel',WET_CLIMATE.minimum,.4),0);
assert.equal(looseDust('gravel',1,0),0);
assert.equal(looseDust('dirt',WET_CLIMATE.minimum,0),0,'saturated earth throws clods rather than dry dust');
assert.equal(looseDust('mud',0,0),0);
assert.equal(mesh.geometry.instanceCount,spray.state.capacity);
assert.equal(roots.array.byteLength+arcs.array.byteLength+styles.array.byteLength,8640);
assert.equal(scene.children.length,2,'wet film and one batch for all loose surfaces');
assert.equal(spray.state.drawCalls,0);
restart('dirt');
assert.equal(spray.state.mud,6);
assert.equal(spray.state.dust,0);
assert.equal(spray.state.drawCalls,1);
for(let i=0;i<6;i++){
  assert(arcs.getZ(i)>0,'release behind forward travel');
  assert(Math.sign(arcs.getX(i))===Math.sign(roots.getX(i)),'chip thrown outboard');
  const peak=roots.getY(i)-wheel.y+9.81*arcs.getW(i)**2/8;
  assert(peak<(i===3||i===5 ? .40:.25),'only the outer tread lifts wet clay above the low spray');
}
assert.equal(roots.updateRanges.length,1);
assert.equal(roots.updateRanges[0].count,24,'only six new positions uploaded');
const before=roots.version;
spray.update(dt,contact,weather);
assert.equal(roots.version,before,'no repeat emission for a stale sample');
restart('mud',.4);
for(let i=0;i<6;i++)assert(arcs.getZ(i)<0,'reversed car throws behind its travel');
restart('gravel',-.4,{...weather,wind:0});
assert.equal(spray.state.dust,2);
assert.equal(spray.state.grit,4);
const quiet=arcs.array.slice();
restart('gravel',-.4,{...weather,wind:1});
for(let i=0;i<6;i++){
  if(styles.getZ(i)===2){
    assert(arcs.getX(i)>quiet[4*i]&&arcs.getZ(i)>quiet[4*i+2],'air carries the wisp downwind');
  }else assert.equal(arcs.getX(i),quiet[4*i],'wind cannot push a heavy chip sideways');
}
restart('rubble',-.4,{...weather,rainIntensity:.55});
assert.equal(spray.state.dust,0);
assert.equal(spray.state.grit,4);
restart('dirt',-.4,{...weather,wetness:.12});
assert.equal(spray.state.mud,0);
assert.equal(spray.state.dust,2);
restart('asphalt');
assert.equal(spray.state.drawCalls,0);
contact.wheels[3].surface='mud';
tick();
assert.equal(spray.state.mud,2,'one rear tyre on a muddy verge');
assert.equal(roots.getX(0),1);
for(let i=0;i<600;i++)tick();
assert(spray.state.active<=spray.state.capacity);
assert(roots.array.every(Number.isFinite)&&arcs.array.every(Number.isFinite));
assert.equal(mesh.material.customProgramCacheKey(),program,'no surface or weather shader swaps');
spray.update(1,contact,weather);
assert.equal(spray.state.drawCalls,0,'expired trail is culled');
tick(-40);
assert.equal(spray.state.drawCalls,0,'pose jump creates no trail');
tick();
contact.suppressed=true;tick();
assert.equal(spray.state.active,0);
assert.equal(spray.state.drawCalls,0);
let disposed=0;
for(const m of scene.children){
  m.geometry.addEventListener('dispose',()=>disposed++);
  m.material.addEventListener('dispose',()=>disposed++);
}
spray.dispose();
assert.equal(disposed,4);
assert.equal(scene.children.length,0);

// Drive a real sedan across one mesh with distinct triangle surface tags.
// Each sampled wake must originate at its loaded patch, including the point
// where the front wheels have left the gravel but the rear pair have not.
const p=await createJoltVehicle({mass:1350},0,1.2,0,{wetness:()=>weather.wetness});
const patches=createTyreSpray(scene),v=[],indices=[],tags=[];
for(const [front,back,surface] of [[-30,30,'asphalt'],[-65,-30,'gravel'],[-130,-65,'dirt']]){
  const i=v.length/3;
  v.push(-15,0,front,15,0,front,-15,0,back,15,0,back);
  indices.push(i,i+2,i+1,i+1,i+2,i+3);
  tags.push(contactMaterialId(surface),contactMaterialId(surface));
}
try{
  p.sim.createCollider(ColliderDesc.trimesh(new Float32Array(v),new Uint32Array(indices),new Uint32Array(tags)));
  const idle=new Set(),gas=new Set(['gas']);
  let dry=0,dust=0,mud=0,maxActive=0;
  for(let i=0;i<900;i++){
    p.input(1/60,-p.body.linvel().z,i<100?idle:gas);p.sim.timestep=1/60;p.sim.step();
    if(i%2)continue;
    const wheels=p.wheelAudio().map(w=>({...w,...w.point,surface:w.material}));
    patches.update(dt,{sampleTime:i/60,speed:Math.abs(p.body.linvel().z),epoch:1,wheels},weather);
    const z=p.body.translation().z,s=patches.state;
    assert.equal(patches.state.drawCalls,s.looseDraws);
    if(z<-5&&z>-25){assert.equal(s.active,0);dry++;}
    if(z<-36&&z>-56){assert(s.grit>0&&s.dust>0&&!s.mud);dust++;}
    if(z<-72&&z>-95){assert(s.mud>0);mud++;}
    maxActive=Math.max(s.active,maxActive);
    if(z<-95)break;
  }
  assert(dry&&dust&&mud);
  console.log({asphaltFrames:dry,gravelFrames:dust,muddyFrames:mud,maxActive,capacity:patches.state.capacity});
}finally{p.sim.free();patches.dispose();}
