import {createIgnition} from './ignition.js';
import {createRoadAudio} from './road-audio.js';
import {createWeatherAudio} from './weather-audio.js';
import {rainfall} from './storm.js';
import {createWorldAudio} from './world-audio.js';
import {createRecordedCarAudio} from './recorded-car-audio.js';

// No AudioContext, downloads or playback are created before a driving gesture.
export function createDrivingAudio({contextFactory,seed=1,recordingBank='original'}={}) {
  let context,master,pending,disposed=false,active=false,status='locked',volume=.7;
  const levels={engine:0,idle:0,wind:0,rain:0,intake:0,reverse:0};let speed=0,hornOn=false,worldAudio,weatherAudio,roadAudio,limiter;
  const ignition=createIgnition();
  let recordedAudio;
  const motor={rpm:850,gear:'D1',load:0,shifting:false,rate:850/1080};
  function noiseBuffer(seed) {
    const length=Math.round(context.sampleRate*6),buffer=context.createBuffer(1,length,context.sampleRate),data=buffer.getChannelData(0);
    let value=seed>>>0;for(let i=0;i<length;i++){value=(Math.imul(value,1664525)+1013904223)>>>0;data[i]=(value/4294967296*2-1)*.48;}
    // Stationary white noise has the same distribution across the loop seam;
    // the persistent low-pass filter keeps its state when the source wraps.
    return buffer;
  }
  function initialize(){
    const Factory=contextFactory||(()=>{const Constructor=globalThis.AudioContext||globalThis.webkitAudioContext;return Constructor?new Constructor():null;});
    context=Factory();if(!context){status='unsupported';return false;}
    master=context.createGain();master.gain.value=.6*volume;limiter=context.createDynamicsCompressor();limiter.threshold.value=-6;limiter.knee.value=8;limiter.ratio.value=6;limiter.attack.value=.008;limiter.release.value=.28;master.connect(limiter);limiter.connect(context.destination);
    const ambientNoise=noiseBuffer(8203);worldAudio=createWorldAudio(context,master,ambientNoise);
    weatherAudio=createWeatherAudio(context,master,{seed,noise:ambientNoise});
    recordedAudio=createRecordedCarAudio(context,master,{bank:recordingBank});
    // Retain separate collision/terrain Foley and wind, but don't stack a
    // synthesized roll or squeal over the recordings for supported surfaces.
    roadAudio=createRoadAudio(context,master,{seed,recordedSurfaces:true});
    return true;
  }
  async function unlock(){
    if(disposed)return false;if(pending)return pending;
    pending=(async()=>{
      try{
        if(!context&&!initialize())return false;
        await context.resume();if(disposed)return false;active=context.state==='running';status=active?'running':'blocked';await Promise.all([weatherAudio?.ready,roadAudio?.ready,recordedAudio?.ready]);
        return active;
      }catch{active=false;if(!disposed)status='blocked';return false;}
      finally{pending=null;}
    })();return pending;
  }
  function update(speedKmh,dt,weather={},drivetrain={},spatial={}) {
    speed=Math.min(140,Math.max(0,Number.isFinite(speedKmh)?Math.abs(speedKmh):0));
    const rain=rainfall(weather);
    const stalled=drivetrain.damage?.wrecked;
    motor.rpm=stalled?0:drivetrain.rpm??850;motor.gear=drivetrain.displayGear||'D1';motor.load=drivetrain.load||0;motor.shifting=!!drivetrain.shifting;motor.rate=motor.rpm/1080;
    levels.engine=stalled?0:.075+motor.load*.035;
    levels.idle=0;
    levels.intake=levels.reverse=0;
    levels.wind=Math.pow(Math.min(1,speed/100),1.5)*.055*(spatial.cockpit===false?1:.45);
    levels.rain=rain*(spatial.cockpit===false?.105:.019);
    if(!active||!recordedAudio)return;
    worldAudio.update(weather,spatial);weatherAudio.update(weather,spatial);
    roadAudio.update(spatial.contact,weather,spatial);
    recordedAudio?.update(drivetrain,spatial.contact,weather,spatial);

  }
  function setHorn(on){
    const next=!!on;
    if(next&&!hornOn&&active)recordedAudio?.horn();
    hornOn=next;
  }
  function pause(){
    ignition.finish();active=false;roadAudio?.reset();recordedAudio?.reset();if(!context||disposed)return Promise.resolve();status='paused';
    return context.suspend().catch(()=>{});
  }
  function dispose(){
    ignition.finish();disposed=true;active=false;status='disposed';recordedAudio?.dispose();worldAudio?.dispose();weatherAudio?.dispose();roadAudio?.dispose();master?.disconnect();limiter?.disconnect();context?.close().catch(()=>{});
  }
  return{unlock,update,setHorn,pause,dispose,
    startEngine:()=>ignition.begin(context,master),
    ignitionTime:ignition.elapsed,
    // Optional encounters share the same gesture gate, master level, limiter
    // and context lifetime. This accessor never creates/unlocks audio itself.
    getBus:()=>active&&!disposed?{context,destination:master}:null,
    setVolume(value){volume=Math.max(0,Math.min(1,Number.isFinite(value)?value:.7));if(master)master.gain.value=.6*volume;},get state(){return{status,running:active,volume,speed,horn:hornOn,motor:{...motor},levels:{...levels},engine:recordedAudio?.state||{status:'locked'},recordings:recordedAudio?.state||{status:'disabled'},weather:weatherAudio?.state||{status:'locked'},surface:roadAudio?.state||{status:'locked'},world:worldAudio?.state||{capacity:3,active:0,emitters:[]},loops:recordedAudio?.state.loopCount||0,source:'Recorded motor, shifts, horn and road surfaces over native Web Audio; separate ambience and collision Foley'};}};
}
