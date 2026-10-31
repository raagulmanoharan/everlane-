import {createWeatherAudio} from './weather-audio.js';
import {rainfall} from './storm.js';
import {createWorldAudio} from './world-audio.js';
import { HexGLAudioBus } from './vendor/hexgl-audio.js';

// No AudioContext, downloads or playback are created before a driving gesture.
export function createDrivingAudio({contextFactory,seed=1}={}) {
  let context,bus,master,pending,disposed=false,active=false,status='locked';
  const levels={engine:0,idle:0,wind:0,rain:0,intake:0,reverse:0};let speed=0,hornOn=false,engineFilter,lastShift=0,worldAudio,weatherAudio,limiter;
  const motor={rpm:850,gear:'D1',load:0,shifting:false,rate:850/1080};
  function noiseBuffer(seed) {
    const length=Math.round(context.sampleRate*6),buffer=context.createBuffer(1,length,context.sampleRate),data=buffer.getChannelData(0);
    let value=seed>>>0;for(let i=0;i<length;i++){value=(Math.imul(value,1664525)+1013904223)>>>0;data[i]=(value/4294967296*2-1)*.48;}
    // Stationary white noise has the same distribution across the loop seam;
    // the persistent low-pass filter keeps its state when the source wraps.
    return buffer;
  }
  function engineBuffer() {
    const length=Math.round(context.sampleRate*4),buffer=context.createBuffer(1,length,context.sampleRate),data=buffer.getChannelData(0);
    for(let i=0;i<length;i++){const t=i/context.sampleRate;let pulse=0;for(let h=1;h<=10;h++)pulse+=Math.sin(t*Math.PI*2*36*h+.12*h)/(h*h*.32+1);data[i]=pulse*.32*(1+.04*Math.sin(t*Math.PI*2*7)+.025*Math.sin(t*Math.PI*2*3));}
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
    master=context.createGain();master.gain.value=.42;limiter=context.createDynamicsCompressor();limiter.threshold.value=-6;limiter.knee.value=8;limiter.ratio.value=6;limiter.attack.value=.008;limiter.release.value=.28;master.connect(limiter);limiter.connect(context.destination);bus=new HexGLAudioBus(context,master);
    const ambientNoise=noiseBuffer(8203);worldAudio=createWorldAudio(context,master,ambientNoise);
    weatherAudio=createWeatherAudio(context,master,{seed,noise:ambientNoise});
    bus.addSound(engineBuffer(),'idle',true,makeFilter('lowpass',180));
    engineFilter=makeFilter('lowpass',420);bus.addSound(engineBuffer(),'engine',true,engineFilter);
    bus.addSound(noiseBuffer(4171),'intake',true,makeFilter('bandpass',650,.7));
    const shift=context.createBuffer(1,Math.round(context.sampleRate*.09),context.sampleRate),samples=shift.getChannelData(0);
    for(let i=0;i<samples.length;i++){const t=i/context.sampleRate;samples[i]=Math.sin(2*Math.PI*95*t)*Math.exp(-t*65)*.4;}
    bus.addSound(shift,'shift',false,makeFilter('lowpass',480));
    const reverse=context.createBuffer(1,context.sampleRate,context.sampleRate),r=reverse.getChannelData(0);for(let i=0;i<r.length;i++)r[i]=Math.sin(2*Math.PI*180*i/context.sampleRate)*.25;bus.addSound(reverse,'reverse',true);
    bus.addSound(noiseBuffer(3721),'wind',true,makeFilter('lowpass',220));
    bus.addSound(hornBuffer(),'horn',true);
    for(const id of ['engine','idle','wind','intake','reverse'])bus.play(id);
    return true;
  }
  async function unlock(){
    if(disposed)return false;if(pending)return pending;
    pending=(async()=>{
      try{
        if(!context&&!initialize())return false;
        await context.resume();active=context.state==='running';status=active?'running':'blocked';await weatherAudio?.ready;
        return active;
      }catch{active=false;status='blocked';return false;}
      finally{pending=null;}
    })();return pending;
  }
  function update(speedKmh,dt,weather={},drivetrain={},spatial={}) {
    speed=Math.min(140,Math.max(0,Number.isFinite(speedKmh)?Math.abs(speedKmh):0));
    const rain=rainfall(weather);
    motor.rpm=drivetrain.rpm??850;motor.gear=drivetrain.displayGear||'D1';motor.load=drivetrain.load||0;motor.shifting=!!drivetrain.shifting;motor.rate=motor.rpm/1080;
    levels.engine=.105+motor.load*.085+(motor.rpm/5500)*.025;
    levels.idle=.085*(1-Math.min(1,motor.load)*.65);
    levels.intake=motor.load*.052;levels.reverse=motor.gear==='R'?Math.min(speed/20,1)*.035:0;
    levels.wind=Math.pow(Math.min(1,speed/100),1.5)*.055*(spatial.cockpit===false?1:.45);
    levels.rain=rain*(spatial.cockpit===false?.105:.019);
    if(!active||!bus)return;
    worldAudio.update(weather,spatial);weatherAudio.update(weather,spatial);bus.volume('idle',levels.idle,.12);bus.playbackRate('idle',.72+.025*Math.sin((weather.elapsed||0)*1.7),.08);
    bus.volume('engine',levels.engine,.045);bus.volume('intake',levels.intake,.055);bus.volume('reverse',levels.reverse,.1);
    engineFilter.frequency.setTargetAtTime(300+motor.rpm*.16+motor.load*360,context.currentTime,.08);
    if((drivetrain.shiftId||0)!==lastShift){lastShift=drivetrain.shiftId||0;bus.play('shift');bus.volume('shift',.045,.008);}bus.volume('wind',levels.wind,.3);
    bus.playbackRate('engine',motor.rate,.045);bus.playbackRate('reverse',.65+speed*.06,.08);bus.playbackRate('wind',.85+speed/200);
  }
  function setHorn(on){hornOn=!!on;if(!active||!bus)return;if(hornOn)bus.play('horn');bus.volume('horn',hornOn?.22:0,.025);}
  function pause(){
    active=false;if(!context||disposed)return Promise.resolve();status='paused';
    return context.suspend().catch(()=>{});
  }
  function dispose(){
    disposed=true;active=false;status='disposed';worldAudio?.dispose();weatherAudio?.dispose();bus?.dispose();master?.disconnect();limiter?.disconnect();context?.close().catch(()=>{});
  }
  return{unlock,update,setHorn,pause,dispose,get state(){return{status,running:active,speed,horn:hornOn,motor:{...motor},levels:{...levels},weather:weatherAudio?.state||{status:'locked'},world:worldAudio?.state||{capacity:3,active:0,emitters:[]},loops:bus?[...bus.sounds.values()].filter(s=>s.bufferNode).length:0,source:'HexGL Audio.js (MIT), adapted; procedural local buffers'};}};
}
