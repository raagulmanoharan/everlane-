import assert from 'node:assert/strict';
import {Scene} from 'three';
import {WET_CLIMATE} from '../src/climate.js';
import {createTyreSpray,sprayStrength} from '../src/tyre-spray.js';

const weather={wetness:1,rainIntensity:1,snowBlend:0,daylight:.25};
const wheel={contact:true,surface:'asphalt',normalY:1,loadShare:.22,sideSlip:2,x:-1,y:1,z:4};
const contact={wheels:[null,null,wheel,{...wheel,x:1}],speed:24,epoch:1,sampleTime:1};
const scene=new Scene(),spray=createTyreSpray(scene),mesh=spray.mesh;
assert(sprayStrength(wheel,24,weather)>.8);
for(const patch of [{contact:false},{surface:'soil'},{normalY:.25},{loadShare:0}]){
  assert.equal(sprayStrength({...wheel,...patch},24,weather),0);
}
assert.equal(sprayStrength(wheel,6,weather),0,'no spray at parking speeds');
assert.equal(sprayStrength(wheel,24,{...weather,wetness:.8}),0,'ordinary damp asphalt has no wake');
assert(sprayStrength(wheel,24,{...weather,wetness:.9,rainIntensity:0})<.08,'little water thrown up after the shower');
assert(sprayStrength({...wheel,retention:1},24,{...weather,wetness:.9})>sprayStrength(wheel,24,{...weather,wetness:.9}));
assert.equal(sprayStrength(wheel,24,{...weather,wetness:.24}),0);
assert.equal(sprayStrength(wheel,24,{...weather,snowBlend:1}),0);
spray.update(.01,contact,{...weather,wetness:WET_CLIMATE.initial,rainIntensity:0});
assert(!mesh.visible,'default overcast driving skips the spray draw');
contact.sampleTime+=1/30;
spray.update(.01,contact,weather);
const jets=mesh.geometry.attributes.sprayJet;
assert(mesh.visible&&jets.getX(0)<0&&jets.getX(1)>0);
const roots=mesh.geometry.attributes.sprayRoot;
assert(roots.getY(0)-wheel.y+jets.getY(0)<.16,'peak stays below the axle');
assert(Math.abs(jets.getX(0))<.4,'spray stays close to the tyre');
spray.update(.01,contact,weather);
assert.equal(jets.getW(2),0,'rendering twice cannot emit from a stale tyre sample');
for(let i=0;i<100;i++){
  contact.sampleTime+=1/30;
  spray.update(1/30,contact,weather);
}
assert.equal(jets.count,12,'six contact samples per rear tyre');
spray.update(.12,contact,weather);
assert(mesh.visible,'spray has a brief tail');
spray.update(.08,contact,weather);
assert(!mesh.visible);
contact.sampleTime++;
spray.update(.01,contact,weather);
contact.epoch++;
contact.suppressed=true;
spray.update(.01,contact,weather);
assert(!mesh.visible&&jets.array.every(v=>v===0),'no trail on recovery');
spray.dispose();
assert.equal(scene.children.length,0);
console.log('Tyre load, surface, wetness, contact cadence, expiry and reset passed');
