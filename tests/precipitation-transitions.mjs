import assert from 'node:assert/strict';
import * as THREE from 'three';
import {Environment} from '../src/environment.js';
import {winterBlend} from '../src/climate.js';
import {rainfall} from '../src/storm.js';

const environment=new Environment(new THREE.Scene(),'precipitation-transition');
const anchor=new THREE.Vector3(0,70,180),seasonSeconds=1800*7,dt=1/60;
environment.climate={sample:()=>({weatherAmount:.94,mist:.85,cloudCover:.98,warmth:0,mood:.9,wind:.3})};
const geometry=environment.rainGeometry,positions=geometry.attributes.position.array,rainPositions=environment.streakGeometry.attributes.position.array;
const rainGeometry=environment.streakGeometry,drawCount=rainGeometry.attributes.position.count;
try{
  for(const boundary of [3,4,7,8]){
    assert(Math.abs(winterBlend(boundary-1e-5)-winterBlend(boundary+1e-5))<.0001,'winter coverage is continuous across classification and wrap boundaries');
    environment.setState({elapsed:(boundary-.001)*seasonSeconds,weatherAmount:.94});
    const before=environment.state,opacity=environment.rainMaterial.opacity;
    environment.elapsed=(boundary+.001)*seasonSeconds;environment.update(dt,anchor);
    assert(Math.abs(environment.state.snowIntensity-before.snowIntensity)<.001,'crossing a season boundary must not switch particles');
    assert(Math.abs(environment.rainMaterial.opacity-opacity)<.001,'no snow opacity step at a season boundary');
    assert(Math.abs(rainfall(environment.state)-rainfall(before))<.001,'audio follows the same continuous rain intensity');
  }
  environment.setState({elapsed:2.2*seasonSeconds,weatherAmount:.94});
  assert(environment.streaks.visible&&!environment.rain.visible);
  // Jump to a cold region without the explicit QA snapshot override.
  environment.elapsed=3.5*seasonSeconds;environment.update(dt,anchor);
  assert(environment.state.snowIntensity>0&&environment.state.snowIntensity<.002,'new snowfall starts almost transparent');
  const rainVersion=rainGeometry.attributes.position.version,time=environment.gpuRain.uniforms.rainTime.value,yRain=rainPositions[1],ySnow=positions[1];environment.update(dt,anchor);
  const fall=(before,after)=>(before-after+25)%25;
  assert(fall(ySnow,positions[1])>0,'snow retains independent slow motion during the overlap');
  assert.equal(rainPositions[1],yRain,'rain motion runs on the GPU without rewriting vertices');
  assert.equal(rainGeometry.attributes.position.version,rainVersion,'rain must not upload a new buffer per frame');
  assert(Math.abs(environment.gpuRain.uniforms.rainTime.value-time-dt)<1e-8,'GPU precipitation follows simulation time');
  const drift=environment.gpuRain.uniforms.rainDrift.value.clone();
  environment.gpuRain.update(environment.elapsed,anchor,.99,environment.state.rainIntensity);
  assert(environment.gpuRain.uniforms.rainDrift.value.equals(drift),'changing wind without elapsed time must not teleport the particle field');
  let previous=environment.state,overlap=false;
  for(let i=0;i<60*60;i++){
    environment.update(dt,anchor);const state=environment.state;
    assert(state.snowIntensity>=previous.snowIntensity-1e-7);
    assert(Math.abs(state.snowIntensity-previous.snowIntensity)<.002);
    assert(Math.abs(state.rainIntensity-previous.rainIntensity)<.002);
    assert(state.rainIntensity+state.snowIntensity<=1.000001);
    overlap||=state.rainIntensity>.2&&state.snowIntensity>.2;
    previous=state;
  }
  assert(overlap&&environment.state.snowIntensity>.99,'rain gradually crossfades to established snowfall');
  environment.elapsed=2.2*seasonSeconds;previous=environment.state;environment.update(dt,anchor);
  assert(Math.abs(previous.snowIntensity-environment.state.snowIntensity)<.002,'leaving winter also crossfades');
  environment.setState({elapsed:2.2*seasonSeconds,weatherAmount:.3});
  assert(!environment.streaks.visible&&!environment.rain.visible);
  let onset=null;previous=environment.state;
  for(let i=0;i<60*90;i++){
    environment.update(dt,anchor);const state=environment.state;
    assert(state.rainIntensity-previous.rainIntensity<.001,'a wet front fades into view instead of spawning a particle field');
    if(onset===null&&environment.streaks.visible)onset=environment.streakMaterial.opacity;
    previous=state;
  }
  assert(onset!==null&&onset<.001&&environment.state.rainIntensity>.8);
  assert.equal(environment.rainGeometry,geometry);assert.equal(geometry.attributes.position.array,positions);
  assert.equal(environment.streakGeometry.attributes.position.array,rainPositions);assert.equal(environment.streakGeometry,rainGeometry);
  assert.equal(rainGeometry.attributes.position.count,drawCount,'transitions reuse bounded particle buffers');
  console.log('PASS: continuous seasonal precipitation, gradual onset, independent fall speeds, matching audio and bounded buffers.');
}finally{environment.dispose();}
