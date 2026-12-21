import {createRecordedRain} from './field-audio.js';
import {rainfall,SOUND_SPEED} from './storm.js';
const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
const panTo=(event,spatial)=>{const p=spatial.position||{x:0,z:0},f=spatial.forward||{x:0,z:-1},dx=event.x-p.x,dz=event.z-p.z;return clamp((-f.z*dx+f.x*dz)/Math.max(1,Math.hypot(dx,dz)),-1,1);};
/** One audio-thread synthesizer, a bounded thunder queue and no render-loop DSP. */
export function createWeatherAudio(context,destination,{seed=1,noise}={}){
 let node,disposed=false,status='loading',error=null,lastUpdate=-Infinity,lastEvent=null,scheduled=0;const pending=new Map(),fallback=[];
 const values={wind:.25,rain:0,inside:1,canopy:.3,gloom:.5,shelter:0,door:0,front:0};
 // Wind and delayed thunder stay on the audio thread. Only a failed
 // recording request enables its procedural precipitation fallback.
 let fallbackRain=false;
 const sendWeather=()=>node?.port.postMessage({type:'weather',values:{...values,rain:fallbackRain?values.rain:0}});
 const recording=createRecordedRain(context,destination,()=>{
  fallbackRain=true;
  sync();
 });
 function sync(){
  const now=context.currentTime;
  lastUpdate=now;sendWeather();
  for(const v of fallback){
   if(v.kind==='rain'){
    const opening=values.door*values.inside;
    v.filter.type=values.inside?'bandpass':'lowpass';
    v.filter.frequency.setTargetAtTime(values.inside?700+620*opening:1200,now,.06);
    v.pan?.pan.setTargetAtTime(-.58*opening,now,.06);
    const level=fallbackRain?values.rain*(values.inside?.006+.013*opening:.022):0;
    v.gain.gain.setTargetAtTime(v.pan?level*Math.SQRT2:level,now,.06);
   }else v.gain.gain.setTargetAtTime(values.wind*(values.inside?.006:.012)*(1-values.shelter*.55),now,.6);
  }
 }
 let seedNumber=2166136261;for(const c of String(seed))seedNumber=Math.imul(seedNumber^c.charCodeAt(0),16777619);
 seedNumber^=globalThis.crypto?.getRandomValues?.(new Uint32Array(1))[0]??Math.floor(Math.random()*4294967296);
 const ready=(async()=>{
  try{
   if(!context.audioWorklet)throw new Error('AudioWorklet unavailable');
   await context.audioWorklet.addModule(new URL('./weather-synthesis.js',import.meta.url));if(disposed)return;
   node=new AudioWorkletNode(context,'everwild-weather',{numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[2],processorOptions:{seed:seedNumber>>>0}});node.connect(destination);
   sendWeather();node.onprocessorerror=()=>{status='error';error='Weather audio processor stopped';};status='running';
  }catch(e){
   error=e.message;if(disposed)return;status='fallback';
   // Native audio nodes preserve weather and engine sound on older browsers.
   for(const [kind,hz]of [['wind',100],['rain',700]]){
    const source=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain();
    const pan=kind==='rain'?context.createStereoPanner?.():null;
    source.buffer=noise;source.loop=true;filter.type=kind==='rain'?'bandpass':'lowpass';
    filter.frequency.value=hz;filter.Q.value=.6;gain.gain.value=0;
    source.connect(filter);filter.connect(gain);gain.connect(pan||destination);pan?.connect(destination);
    source.start();fallback.push({kind,source,filter,gain,pan});
   }
  }
 })();
 return{ready,update(weather={},spatial={},door=0){
  if(disposed)return;const now=context.currentTime;
  values.wind=clamp(weather.wind??.25);values.front=clamp(weather.gustFront?.intensity??0);values.rain=rainfall(weather);values.inside=spatial.cockpit===false?0:1;values.canopy=clamp(spatial.canopy??.3);values.shelter=clamp(spatial.shelter??0);values.gloom=clamp((weather.mist??.5)*.6+(1-(weather.daylight??1))*.4);
  // The live environment already accounts for overhead cover in rainIntensity.
  if(!Number.isFinite(weather.rainIntensity))values.rain*=1-values.shelter;
  if(now-lastUpdate>=.09||(!door&&values.door)){
   values.door=clamp(door);
   recording.update(values);sync();
   for(const [id,item]of pending){if(now>item.end){pending.delete(id);continue;}node?.port.postMessage({type:'pan',id,pan:panTo(item.event,spatial)});}
  }
  const event=weather.storm?.event;
  if(event&&event.id!==lastEvent&&node){lastEvent=event.id;const age=weather.elapsed-event.time,delay=event.distance/SOUND_SPEED-age;
   // Do not replay past thunder after unlocking sound, seeking or loading a save.
   if(delay>=-.15&&age>=0&&pending.size<4){const when=now+Math.max(0,delay);node.port.postMessage({type:'thunder',event:{...event,when,pan:panTo(event,spatial)}});pending.set(event.id,{event,when,end:when+15});scheduled++;}
  }
 },get state(){return{status,error,thread:status==='running'?'AudioWorklet':'native audio nodes',...values,recording:recording.state,thunderScheduled:scheduled,thunderVoices:pending.size,thunderCapacity:4,pending:[...pending].map(([id,e])=>({id,delay:Math.max(0,e.when-context.currentTime),distance:e.event.distance}))};},dispose(){disposed=true;recording.dispose();node?.port.postMessage({type:'dispose'});node?.disconnect();node?.port.close();for(const v of fallback){v.source.stop();v.source.disconnect();v.filter.disconnect();v.gain.disconnect();v.pan?.disconnect();}pending.clear();status='disposed';}};
}
