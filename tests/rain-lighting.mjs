import assert from 'node:assert/strict';
import {Scene} from 'three';
import {Environment} from '../src/environment.js';

const env=new Environment(new Scene());
const sample=(time,weatherAmount,snowBlend=0)=>{
 env.setState({elapsed:time*1800,mist:.78,cloudCover:.93,weatherAmount,snowBlend,wetness:.92});
 return {sky:env.state.skyBounce,fill:env.ambient.intensity,sun:env.sun.intensity,fog:env.state.fogDensity};
};
const day=sample(7.4,.83);
assert(day.sky>.85&&day.sky<=1);
assert(day.fill>.65&&day.fill<1.1);
assert(day.sun>0&&day.sun<sample(7.4,.35).sun);
assert.equal(sample(7.4,.24).sky,0);
assert(sample(7.4,.83,1).sky<.32);
const dark=sample(7.94,.83);
assert.equal(dark.sky,0);
assert.equal(dark.fill,.36);
assert.equal(dark.sun,0);
assert.deepEqual(day,sample(7.4,.83),'seeking the time of day must not accumulate gains');
const fogColor=env.scene.fog.color.clone();
env.update(0,undefined,1);
assert.equal(env.state.skyBounce,day.sky,'shelter should not switch off the cloud deck');
assert.equal(env.state.fogDensity,day.fog);
assert(env.scene.fog.color.equals(fogColor));
env.dispose();
console.log({day,dark});
