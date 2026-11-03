import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createGustFront} from '../src/gust-front.js';
import {Environment} from '../src/environment.js';
import {WET_CLIMATE} from '../src/climate.js';

const approaching={weather:.4,target:.94,wetness:.1},a=createGustFront('evergreen'),b=createGustFront('evergreen');
let previous={intensity:0,rainGate:0},peak=0,held=0;
for(let i=0;i<60*90;i++){
  const state=a.update(1/60,approaching);assert.deepEqual(state,b.update(1/60,approaching));
  assert(Math.abs(state.intensity-previous.intensity)<.004,'wind must swell rather than jump');
  if(state.active){assert(state.duration>=22&&state.duration<=38);if(state.rainGate<.01)held++;}
  if(i>1)assert(Math.abs(state.rainGate-previous.rainGate)<.004,'rain release must be continuous');
  peak=Math.max(peak,state.intensity);previous={...state};
  assert.equal(state.mist,0,'dry front produces dust without an extra wet mist layer');
}
assert(peak>.5&&peak<1);assert(held>60*15);assert.equal(a.state.active,false);assert.equal(a.state.id,1);
for(let i=0;i<60*600;i++)a.update(1/60,approaching);
assert.equal(a.state.id,1,'persistent weather cannot retrigger the front');
for(let i=0;i<60*30;i++)a.update(1/60,{weather:.2,target:.2});
for(let i=0;i<60*20;i++)a.update(1/60,approaching);
assert.equal(a.state.id,2,'dry recovery rearms a future storm after its cooldown');
for(const values of [{wetness:1},{rain:.3},{snow:1}]){
  const front=createGustFront('evergreen');for(let i=0;i<1200;i++)front.update(1/60,{...approaching,...values});
  assert.equal(front.state.dust,0,'wet ground/rain/snow must not emit dust');
  if(values.rain||values.snow)assert.equal(front.state.rainGate,1,'existing rain or snow is never interrupted');
  else assert(front.state.mist>0,'wet ground gets drifting air instead');
}
const cancelled=createGustFront('evergreen');for(let i=0;i<1200;i++)cancelled.update(1/60,approaching);
const intensity=cancelled.state.intensity;cancelled.update(1/60,{...approaching,target:.2});
assert(cancelled.state.intensity>intensity*.99&&cancelled.state.intensity<intensity);
for(let i=0;i<1200;i++)cancelled.update(1/60,{...approaching,target:.2});
assert(!cancelled.state.active&&cancelled.state.dust===0);

const env=new Environment(new THREE.Scene(),'evergreen'),anchor=new THREE.Vector3();
try{
  env.setState({elapsed:13320,solarElapsed:13320,weatherAmount:.30,wind:.3});
  env.climate={sample:()=>({weatherAmount:.94,mist:.8,cloudCover:.98,warmth:0,mood:.9,wind:.42})};
  let firstRain=null,firstWind=null,last=env.state,maxStep=0;
  for(let i=0;i<60*100;i++){
    env.update(1/60,anchor);const now=env.state;
    if(firstWind===null&&now.gustFront.intensity>.2)firstWind=i/60;
    if(firstRain===null&&now.rainIntensity>.01)firstRain=i/60;
    maxStep=Math.max(maxStep,now.rainIntensity-last.rainIntensity);
    if(now.gustFront.intensity>.4&&now.rainIntensity===0){assert(now.wetness>=WET_CLIMATE.minimum);assert.equal(now.gustFront.dust,0,'saturated roads do not emit a dry dust storm');assert(now.gustFront.mist>0,'wind carries low mist ahead of the rain');}
    last=now;
  }
  assert(firstRain>firstWind+10);assert(maxStep<.001);assert(env.state.wetness>.8);assert.equal(env.state.gustFront.id,1);
  console.log(JSON.stringify({passed:true,firstWind,firstRain,maxRainStep:maxStep}));
}finally{env.dispose();}

// Exercise the normal regional climate too: a feature that only triggers with
// the QA forecast override would never reach players driving through the world.
const natural=new Environment(new THREE.Scene(),'evergreen'),route=new THREE.Vector3(0,42,180);
try{
  let episodes=0,raining=false;
  for(let i=0;i<9000;i++){
    route.z=180-i*2.4;natural.update(.1,route);
    const rain=natural.state.rainIntensity>.04;if(rain&&!raining)episodes++;raining=rain;
  }
  assert(natural.gustFront.state.id>0&&natural.gustFront.state.id<=episodes);
  console.log(JSON.stringify({naturalRouteMinutes:15,fronts:natural.gustFront.state.id,rainEpisodes:episodes}));
}finally{natural.dispose();}
