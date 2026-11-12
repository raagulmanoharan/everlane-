import {createEngineAudio} from './engine-audio.js';
import {createRoadAudio} from './road-audio.js';
import {createWeatherAudio} from './weather-audio.js';
import {rainfall} from './storm.js';
import {createWorldAudio} from './world-audio.js';
import { HexGLAudioBus } from './vendor/hexgl-audio.js';
import {createRecordedCarAudio} from './recorded-car-audio.js';

// No AudioContext, downloads or playback are created before a driving gesture.
export function createDrivingAudio({contextFactory,seed=1,recordings=true}={}) {
  let context,bus,master,pending,disposed=false,active=false,status='locked',volume=.7;
  const levels={engine:0,idle:0,wind:0,rain:0,intake:0,reverse:0};let speed=0,hornOn=false,engineAudio,lastShift=0,worldAudio,weatherAudio,roadAudio,limiter;
  let recordedAudio,engineFallbackGain,retireFallback;
  const motor={rpm:850,gear:'D1',load:0,shifting:false,rate:850/1080};
  function noiseBuffer(seed) {
    const length=Math.round(context.sampleRate*6),buffer=context.createBuffer(1,length,context.sampleRate),data=buffer.getChannelData(0);
    let value=seed>>>0;for(let i=0;i<length;i++){value=(Math.imul(value,1664525)+1013904223)>>>0;data[i]=(value/4294967296*2-1)*.48;}
    // Stationary white noise has the same distribution across the loop seam;
    // the persistent low-pass filter keeps its state when the source wraps.
    return buffer;
  }
  function hornBuffer() {
    const length=context.sampleRate*2,buffer=context.createBuffer(1,length,context.sampleRate),data=buffer.getChannelData(0);
    for(let i=0;i<length;i++){const t=i/context.sampleRate;data[i]=.35*Math.sin(2*Math.PI*330*t)+.25*Math.sin(2*Math.PI*392*t);}
    return buffer;
  }
  function makeFilter(type,frequency,q=.5){const f=context.createBiquadFilter();f.type=type;f.frequency.value=frequency;f.Q.value=q;return f;}
  function initialize(){
    const Factory=contextFactory||(()=>{const Constructor=globalThis.AudioContext||globalThis.webkitAudioContext;return Constructor?new Constructor():null;});
    context=Factory();if(!context){status='unsupported';return false;}
    master=context.createGain();master.gain.value=.6*volume;limiter=context.createDynamicsCompressor();limiter.threshold.value=-6;limiter.knee.value=8;limiter.ratio.value=6;limiter.attack.value=.008;limiter.release.value=.28;master.connect(limiter);limiter.connect(context.destination);bus=new HexGLAudioBus(context,master);
    const ambientNoise=noiseBuffer(8203);worldAudio=createWorldAudio(context,master,ambientNoise);
    weatherAudio=createWeatherAudio(context,master,{seed,noise:ambientNoise});
    engineFallbackGain=context.createGain();engineFallbackGain.connect(master);
    engineAudio=createEngineAudio(context,engineFallbackGain,{seed:731});
    if(recordings){recordedAudio=createRecordedCarAudio(context,master);void recordedAudio.ready.then(()=>{
      if(disposed||!recordedAudio.engineReady)return;
      engineFallbackGain.gain.setTargetAtTime(0,context.currentTime,.10);
      retireFallback=setTimeout(()=>engineAudio.dispose(),700);
    });}
    roadAudio=createRoadAudio(context,master,{seed});
    const shift=context.createBuffer(1,Math.round(context.sampleRate*.09),context.sampleRate),samples=shift.getChannelData(0);
    for(let i=0;i<samples.length;i++){const t=i/context.sampleRate;samples[i]=Math.sin(2*Math.PI*95*t)*Math.exp(-t*65)*.4;}
    bus.addSound(shift,'shift',false,makeFilter('lowpass',480));
    const reverse=context.createBuffer(1,context.sampleRate,context.sampleRate),r=reverse.getChannelData(0);for(let i=0;i<r.length;i++)r[i]=Math.sin(2*Math.PI*180*i/context.sampleRate)*.25;bus.addSound(reverse,'reverse',true);
    bus.addSound(noiseBuffer(3721),'wind',true,makeFilter('lowpass',220));
    bus.addSound(hornBuffer(),'horn',true);
    for(const id of ['wind','reverse'])bus.play(id);
    return true;
  }
  async function unlock(){
    if(disposed)return false;if(pending)return pending;
    pending=(async()=>{
      try{
        if(!context&&!initialize())return false;
        await context.resume();if(disposed)return false;active=context.state==='running';status=active?'running':'blocked';await Promise.all([weatherAudio?.ready,engineAudio?.ready,roadAudio?.ready,recordedAudio?.ready]);
        return active;
      }catch{active=false;if(!disposed)status='blocked';return false;}
      finally{pending=null;}
    })();return pending;
  }
  function update(speedKmh,dt,weather={},drivetrain={},spatial={}) {
    speed=Math.min(140,Math.max(0,Number.isFinite(speedKmh)?Math.abs(speedKmh):0));
    const rain=rainfall(weather);
    motor.rpm=drivetrain.rpm??850;motor.gear=drivetrain.displayGear||'D1';motor.load=drivetrain.load||0;motor.shifting=!!drivetrain.shifting;motor.rate=motor.rpm/1080;
    levels.engine=.075+motor.load*.035;
    levels.idle=0;
    levels.intake=0;levels.reverse=motor.gear==='R'?Math.min(speed/20,1)*.035:0;
    levels.wind=Math.pow(Math.min(1,speed/100),1.5)*.055*(spatial.cockpit===false?1:.45);
    levels.rain=rain*(spatial.cockpit===false?.105:.019);
    if(!active||!bus)return;
    worldAudio.update(weather,spatial);weatherAudio.update(weather,spatial);engineAudio.update(drivetrain,spatial);bus.volume('reverse',levels.reverse,.1);
    roadAudio.update(spatial.contact,weather,spatial);
    recordedAudio?.update(drivetrain,spatial.contact,weather,spatial);
    if((drivetrain.shiftId||0)!==lastShift){lastShift=drivetrain.shiftId||0;if(!recordedAudio?.gearReady){bus.play('shift');bus.volume('shift',.045,.008);}}bus.volume('wind',levels.wind,.3);
    bus.playbackRate('reverse',.65+speed*.06,.08);bus.playbackRate('wind',.85+speed/200);
  }
  function setHorn(on){hornOn=!!on;if(!active||!bus)return;if(hornOn)bus.play('horn');bus.volume('horn',hornOn?.22:0,.025);}
  function pause(){
    active=false;roadAudio?.reset();recordedAudio?.reset();if(!context||disposed)return Promise.resolve();status='paused';
    return context.suspend().catch(()=>{});
  }
  function dispose(){
    disposed=true;active=false;status='disposed';clearTimeout(retireFallback);engineAudio?.dispose();recordedAudio?.dispose();engineFallbackGain?.disconnect();worldAudio?.dispose();weatherAudio?.dispose();roadAudio?.dispose();bus?.dispose();master?.disconnect();limiter?.disconnect();context?.close().catch(()=>{});
  }
  return{unlock,update,setHorn,pause,dispose,setVolume(value){volume=Math.max(0,Math.min(1,Number.isFinite(value)?value:.7));if(master)master.gain.value=.6*volume;},get state(){return{status,running:active,volume,speed,horn:hornOn,motor:{...motor},levels:{...levels},engine:recordedAudio?.engineReady?recordedAudio.state:engineAudio?.state||{status:'locked'},recordings:recordedAudio?.state||{status:'disabled'},weather:weatherAudio?.state||{status:'locked'},surface:roadAudio?.state||{status:'locked'},world:worldAudio?.state||{capacity:3,active:0,emitters:[]},loops:bus?[...bus.sounds.values()].filter(s=>s.bufferNode).length:0,source:recordedAudio?.engineReady?'Local CC0 engine/surface recordings; procedural contact and weather DSP':'Original combustion AudioWorklet; procedural contact and weather DSP'};}};
}
