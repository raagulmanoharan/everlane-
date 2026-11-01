import assert from 'node:assert/strict';
import {createRemoteInput,INPUT_TIMEOUT,LEASE_TIMEOUT,validInput} from '../src/remote-input.js';
import {readVehicleInput} from '../src/vehicle-input.js';
import {createTiltSteering,screenTilt} from '../src/phone-tilt.js';
import {createPhysics} from '../src/physics.js';
import {readFileSync} from 'node:fs';

const input=createRemoteInput(),keys=new Set();let now=10000,seq=0;
input.connect();
const packet=(extra={})=>({type:'input',v:1,seq:seq++,epoch:input.status(now).epoch,lease:now,active:true,steering:.4,gas:0,reverse:0,brake:0,handbrake:0,...extra});
assert(!input.receive(packet({gas:1}),now),'cannot connect with held accelerator');
assert(!input.receive(packet({reverse:1}),now),'cannot connect with held reverse');
assert(input.receive(packet(),now));assert(input.receive(packet({gas:.6}),now));
let controls=input.sample(keys,now);assert.equal(controls.gas,.6);assert.equal(controls.steering,.4);
keys.add('horn');assert(input.sample(keys,now).has('horn'));keys.clear();
assert(input.receive(packet({horn:true}),now));assert(input.sample(keys,now).has('horn'),'phone horn reaches game controls');
assert(input.receive(packet({horn:false}),now));assert(!input.sample(keys,now).has('horn'));
assert(input.receive(packet({reverse:1}),now));
assert.equal(readVehicleInput(input.sample(keys,now)).reverse,1,'remote reverse reaches vehicle input');
assert(input.receive(packet(),now));assert.equal(input.sample(keys,now).reverse,0,'released reverse returns to neutral');
const lease=now;now+=550;assert(input.state.armed);assert(input.receive(packet({lease,gas:.6}),now),'ordinary half-second network/render jitter does not discard control');
for(let i=0;i<8;i++){now+=250;assert(input.receive(packet({lease,gas:.6}),now),'fresh input survives delayed return-path status');}
const old=packet({gas:1});assert(input.receive(old,now));assert(!input.receive(old,now),'duplicate sequence rejected');
for(const extra of [{gas:2},{steering:NaN},{reverse:-1},{brake:'1'},{active:1},{horn:'yes'},{seq:Infinity},{epoch:0},{v:2}])assert(!validInput(packet(extra)));
assert(!input.receive(packet({lease:now+1}),now),'future lease rejected');
assert(!input.receive(packet({lease:now-LEASE_TIMEOUT-1}),now),'stale lease rejected');
now+=INPUT_TIMEOUT+1;controls=input.sample(keys,now);assert.equal(controls.gas,0);assert(controls.has('brake'));assert(!input.state.armed);
assert(!input.receive({...old,seq:seq++,lease:now},now),'old epoch cannot resume after timeout');
assert(!input.receive(packet({gas:1}),now));assert(input.receive(packet(),now));
input.setBlocked(true);assert(!input.receive(packet(),now));assert(!input.state.armed);
input.setBlocked(false);assert(!input.receive(packet({gas:1}),now));assert(input.receive(packet(),now));
keys.add('left');assert.equal(input.sample(keys,now),keys);assert.equal(input.state.reason,'keyboard');keys.clear();assert.equal(input.sample(keys,now),keys,'keyboard takeover releases remote braking latch');
assert(input.receive(packet(),now));input.disconnect();assert(input.sample(keys,now).has('brake'));assert(!input.receive(packet(),now));
input.connect();assert(!input.receive(packet({gas:1}),now));assert(input.receive(packet(),now));assert(input.receive(packet({active:false}),now)===false);assert(input.sample(keys,now).has('brake'));

assert.deepEqual(readVehicleInput(new Set(['gas','left'])),{gas:1,reverse:0,brake:0,handbrake:0,steering:-1});
assert.deepEqual(readVehicleInput({gas:.35,reverse:0,brake:.2,handbrake:0,steering:.28,has:()=>false}),{gas:.35,reverse:0,brake:.2,handbrake:0,steering:.28});
const tilt=createTiltSteering();assert.equal(screenTilt(null,0),null);assert.equal(screenTilt(0,0),null);
assert(!tilt.calibrate());tilt.update(65,0,0);assert(tilt.calibrate());assert.equal(tilt.value(),0);
tilt.update(65,2,0);assert.equal(tilt.value(),0,'dead zone');tilt.update(65,35,0);assert(tilt.value()<-.3);const slow=Math.abs(tilt.value(.6));assert(Math.abs(tilt.value(1.6))>slow);
tilt.update(0,-60,90);assert(!tilt.ready,'rotation needs new calibration');assert(tilt.calibrate());tilt.update(20,-60,90);assert(tilt.value()>.5);
tilt.update(0,60,270);assert(!tilt.ready);assert(tilt.calibrate());tilt.update(-20,60,270);assert(tilt.value()>.5,'opposite landscape orientation maps consistently');

const {vehicleConfig}=JSON.parse(readFileSync(new URL('../public/assets/uploaded-car-surfaces.json',import.meta.url)));
const ground={heightAt:()=>0,roadCenter:()=>0},p=await createPhysics(ground,0,0,vehicleConfig);
const frame=(axes={})=>({gas:0,reverse:0,brake:0,handbrake:0,steering:0,...axes,has:name=>(axes[name]||0)>0});
const tick=(count,controls)=>{for(let i=0;i<count;i++)p.step(1/60,controls);};
try {
  tick(120,frame());tick(120,frame({gas:.45}));assert(p.speed()<-1,'phone throttle reaches real Jolt drivetrain');
  tick(180,frame({brake:1}));assert(Math.abs(p.speed())<.1,'failsafe brake stops car');
  tick(120,frame({steering:.25,brake:1}));const partial=Math.abs(p.wheelState().wheels[0].steering);
  tick(120,frame({steering:1,brake:1}));const full=Math.abs(p.wheelState().wheels[0].steering);
  assert(partial>.02 && partial<full*.5,'tilt remains analogue through Jolt, not binary key presses');
  tick(120,frame({reverse:.5}));assert(p.speed()>1,'phone reverse propels backwards');
} finally {p.dispose();}
console.log('Phone controller: packet validation, neutral arming, stale input, pause, takeover, disconnect, horn, heartbeat jitter, portrait/landscape tilt, analogue Jolt throttle/steering/reverse and braking passed.');
