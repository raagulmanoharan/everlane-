import assert from 'node:assert/strict';
import {Scene} from 'three';
import {createTyreSpray,sprayStrength} from '../src/tyre-spray.js';

const weather={wetness:1,rainIntensity:1,snowBlend:0,daylight:.25};
const wheel={contact:true,surface:'asphalt',normalY:1,loadShare:.22,sideSlip:2,x:-1,y:1,z:4};
const contact={wheels:[null,null,wheel,{...wheel,x:1}],speed:24,epoch:1,sampleTime:1};
const scene=new Scene(),spray=createTyreSpray(scene),mesh=spray.mesh;
assert(sprayStrength(wheel,24,weather)>.8);
for(const patch of [{contact:false},{surface:'soil'},{normalY:.25},{loadShare:0}]){
  assert.equal(sprayStrength({...wheel,...patch},24,weather),0);
}
assert.equal(sprayStrength(wheel,3,weather),0);
assert.equal(sprayStrength(wheel,24,{...weather,wetness:.24}),0);
assert.equal(sprayStrength(wheel,24,{...weather,snowBlend:1}),0);
spray.update(.01,contact,weather);
const jets=mesh.geometry.attributes.sprayJet;
assert(mesh.visible&&jets.getX(0)<0&&jets.getX(1)>0);
spray.update(.01,contact,weather);
assert.equal(jets.getW(2),0,'rendering twice cannot emit from a stale tyre sample');
for(let i=0;i<100;i++){
  contact.sampleTime+=1/30;
  spray.update(1/30,contact,weather);
}
assert.equal(jets.count,40,'bounded ring');
spray.update(.6,contact,weather);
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
