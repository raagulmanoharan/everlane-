import {createCarFoley} from './field-audio.js';
import {createIgnition} from './ignition.js';
import {createRoadAudio} from './road-audio.js';
import {createWeatherAudio} from './weather-audio.js';
import {rainfall} from './storm.js';
import {createWorldAudio} from './world-audio.js';
import {createRecordedCarAudio} from './recorded-car-audio.js';
import {createPatrolAudio} from './patrol-audio.js';
import {CUTS} from './patrol-script.js';

// Initialise only on entry. The opening may need an explicit sound gesture.
export function createDrivingAudio({contextFactory,seed=1,recordingBank='original',voiceClips}={}) {
  let context,master,pending,resumed,disposed=false,active=false,status='locked',volume=.7;
  const levels={engine:0,idle:0,wind:0,rain:0,intake:0,reverse:0};let speed=0,hornOn=false,worldAudio,weatherAudio,roadAudio,limiter;
  // A suspended sound context must not let a key turn advance off screen.
  // Use the same adjusted wall clock for a muted or unsupported device.
  let heldAt=null,heldSeconds=0;
  const ignitionClock=()=>(heldAt??performance.now()/1000)-heldSeconds;
  let ignition=createIgnition(ignitionClock);
  let foley,inside=true,handbrake=false,parking=false;
  let recordedAudio,patrol,weatherBus,vehicleBus,ambientNoise,door=0,archive=false,away=false;
  let ambienceBus,aperture=0,weatherGain=1,vehicleGain=1,ambienceGain=1,rainFloor=0;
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
    weatherBus=context.createGain();weatherBus.connect(master);
    vehicleBus=context.createGain();vehicleBus.connect(master);
    ambienceBus=context.createGain();ambienceBus.connect(vehicleBus);
    weatherBus.gain.value=weatherGain;vehicleBus.gain.value=vehicleGain;ambienceBus.gain.value=ambienceGain;
    ambientNoise=noiseBuffer(8203);worldAudio=createWorldAudio(context,ambienceBus,ambientNoise);
    weatherAudio=createWeatherAudio(context,weatherBus,{seed,noise:ambientNoise});
    foley=createCarFoley(context,vehicleBus);
    recordedAudio=createRecordedCarAudio(context,vehicleBus,{bank:recordingBank});
    patrol=createPatrolAudio(context,master,{voiceClips});
    // Retain separate collision/terrain Foley and wind, but don't stack a
    // synthesized roll or squeal over the recordings for supported surfaces.
    roadAudio=createRoadAudio(context,vehicleBus,{seed,recordedSurfaces:true});
    return true;
  }
  async function unlock(onRunning){
    if(disposed)return false;
    if(pending){
      // Autoplay policy can leave the original resume pending until a tap.
      if(context?.state==='suspended'&&globalThis.navigator?.userActivation?.isActive)void context.resume().catch(()=>{});
    }else{
      pending=(async()=>{
        try{
          if(!context&&!initialize())return false;
          resumed=context.resume();
          await resumed;
          if(disposed)return false;
          active=context.state==='running';status=active?'running':'blocked';
          await Promise.all([weatherAudio?.ready,roadAudio?.ready,recordedAudio?.ready]);
          return active;
        }catch{active=false;if(!disposed)status='blocked';return false;}
        finally{pending=resumed=null;}
      })();
    }
    // The opening can prime its first word while local banks are decoding.
    // Only that caller waits for it. Shared driving readiness is independent.
    if(resumed&&typeof onRunning==='function'){
      const first=resumed.then(()=>active&&!disposed&&onRunning()).catch(()=>{});
      const [ready]=await Promise.all([pending,first]);
      return ready;
    }
    return pending;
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
    inside=spatial.cockpit!==false;
    if(parking!==!!spatial.parkingLights){
      parking=!!spatial.parkingLights;
      foley.light(parking,inside);
    }
    if(handbrake!==!!spatial.handbrake){
      handbrake=!!spatial.handbrake;
      foley.brake(handbrake,inside);
    }
    worldAudio.update(weather,spatial);
    weatherAudio.update(rainFloor>rain?{...weather,rainIntensity:rainFloor}:weather,spatial,Math.max(door,aperture));
    roadAudio.update(spatial.contact,weather,spatial);
    recordedAudio?.update(drivetrain,spatial.contact,weather,spatial);

  }
  function setHorn(on){
    const next=!!on;
    if(next&&!hornOn&&active)recordedAudio?.horn();
    hornOn=next;
  }
  function opening(t){
    if(disposed||!patrol)return;
    // Keep the real rain running under the print, reveal it right on the
    // splash. Leave the running car behind when we cut to the forecourt.
    const print=t!=null&&t<CUTS[4],remote=t!=null&&(t<CUTS[7]||(t>=CUTS[10]&&t<CUTS[11]));
    if(archive!==print){
      archive=print;
      weatherBus.gain.setTargetAtTime(print?0:1,context.currentTime,.028);
    }
    if(away!==remote){
      away=remote;
      vehicleBus.gain.setTargetAtTime(remote?0:1,context.currentTime,.035);
    }
    patrol.opening(t);
  }
  // Replace the clock so a pending decode from the previous key turn can
  // never catch a later one. Only skipping the film can settle a cold start.
  function rearmIgnition(){ignition.finish();ignition=createIgnition(ignitionClock);}
  function finishIgnition(){if(ignition.elapsed()<0)void ignition.begin();ignition.finish();}
  function holdRecollection(held){
    if(disposed||held===(heldAt!==null))return;
    const now=performance.now()/1000;
    if(held)heldAt=now;
    else {heldSeconds+=now-heldAt;heldAt=null;}
    if(context&&active)void (held?context.suspend():context.resume()).catch(()=>{});
  }
  function setNarrativeMix({weather=1,vehicle=1,ambience=1,window=0,rainFloor:rain=0}={}){
    if(disposed)return;
    if(weather!==weatherGain)weatherBus?.gain.setTargetAtTime(weather,context.currentTime,.055);
    if(vehicle!==vehicleGain)vehicleBus?.gain.setTargetAtTime(vehicle,context.currentTime,.045);
    if(ambience!==ambienceGain)ambienceBus?.gain.setTargetAtTime(ambience,context.currentTime,.18);
    weatherGain=weather;vehicleGain=vehicle;ambienceGain=ambience;aperture=window;rainFloor=rain;
  }
  function pause(){
    ignition.finish();active=false;foley?.stop();handbrake=false;patrol?.pause();roadAudio?.reset();recordedAudio?.reset();if(!context||disposed)return Promise.resolve();status='paused';
    return context.suspend().catch(()=>{});
  }
  function dispose(){
    foley?.dispose();patrol?.dispose();weatherBus?.disconnect();vehicleBus?.disconnect();ambienceBus?.disconnect();ambientNoise=null;
    ignition.finish();disposed=true;active=false;status='disposed';recordedAudio?.dispose();worldAudio?.dispose();weatherAudio?.dispose();roadAudio?.dispose();master?.disconnect();limiter?.disconnect();context?.close().catch(()=>{});
  }
  return{unlock,update,setHorn,pause,dispose,opening,rearmIgnition,finishIgnition,holdRecollection,setNarrativeMix,
    wipe(back,duration){
      if(active)foley.stroke(back,duration,(back ? .089 : .102) * (inside ? 1 : .38));
    },
    get running(){return active;},holdOpening(){patrol?.pause();},
    echo:kind=>active?patrol.echo(kind):null,
    // Only the opening rides the vehicle fader through the key turn.
    startEngine:({recollection=false}={})=>ignition.begin(context,recollection?vehicleBus:master,()=>active&&!disposed&&heldAt!==null),
    ignitionTime:()=>ignition.elapsed(),
    // Optional encounters share the same gesture gate, master level, limiter
    // and context lifetime. This accessor never creates/unlocks audio itself.
    getBus:()=>active&&!disposed?{context,destination:master,noise:ambientNoise}:null,
    setPassengerDoor(open){door=open;},
    setVolume(value){volume=Math.max(0,Math.min(1,Number.isFinite(value)?value:.7));if(master)master.gain.value=.6*volume;},get state(){return{status,running:active,patrol:patrol?.state,volume,speed,horn:hornOn,foley:foley?.state,motor:{...motor},levels:{...levels},engine:recordedAudio?.state||{status:'locked'},recordings:recordedAudio?.state||{status:'disabled'},weather:weatherAudio?.state||{status:'locked'},surface:roadAudio?.state||{status:'locked'},world:worldAudio?.state||{capacity:3,active:0,emitters:[]},loops:recordedAudio?.state.loopCount||0,source:'Recorded motor, shifts, horn and road surfaces over native Web Audio; separate ambience and collision Foley'};}};
}
