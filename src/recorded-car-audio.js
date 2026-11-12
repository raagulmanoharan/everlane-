// Small, local CC0 sample set. Source pin/credits: assets/car-audio/manifest.json.
// Crossfade concept adapted from Patch car (MIT); see Patch-Car-NOTICES.txt.
const base='/assets/car-audio/';
export {engineBlend} from './engine-sample-synthesis.js';
const engineFiles=[0,1,2,3,4].map(i=>`engine-rally-${i}.ogg`);
const surfaceFiles=['loop-road.ogg','loop-gravel.ogg','loop-squeal.ogg'];
const gears=[0,1,2].map(i=>`gear-heavy-${i}.ogg`);
const files=[...engineFiles,...surfaceFiles,...gears];
const clamp=(v,a=0,b=1)=>Number.isFinite(v)?Math.max(a,Math.min(b,v)):a;
export function createRecordedCarAudio(context,destination,{fetcher=globalThis.fetch?.bind(globalThis)}={}){
 const buffers=new Map(),loops=[],shots=new Set(),abort=new AbortController();
 const engineBus=context.createBiquadFilter(),surfaceBus=context.createBiquadFilter();engineBus.type=surfaceBus.type='lowpass';
 engineBus.connect(destination);surfaceBus.connect(destination);
 let disposed=false,status='loading',lastUpdate=-Infinity,lastShift=null,gearIndex=0,bytes=0,decodedBytes=0,engineReady=false,failures=[];
 let engineNode=null;
 const levels={engine:0,road:0,gravel:0,squeal:0},values={rpm:850,load:0,inside:1};
 const ramp=(param,value,seconds=.08)=>{param.cancelScheduledValues(context.currentTime);param.setTargetAtTime(value,context.currentTime,seconds);};
 function loop(file,bus){const source=context.createBufferSource(),gain=context.createGain();source.buffer=buffers.get(file);source.loop=true;gain.gain.value=0;source.connect(gain);gain.connect(bus);source.start();const voice={file,source,gain};loops.push(voice);return voice;}
 const timeout=setTimeout(()=>abort.abort(),8000);
 const ready=(async()=>{
  let cursor=0;
  // Bound parallel fetch/decode work; never decode in the driving frame.
  async function worker(){while(cursor<files.length&&!disposed){const file=files[cursor++];try{
   const response=await fetcher(base+file,{signal:abort.signal});if(!response.ok)throw Error(`HTTP ${response.status}`);
   const data=await response.arrayBuffer();if(data.byteLength>100000)throw Error('Audio file exceeds selected package budget');bytes+=data.byteLength;
   const buffer=await context.decodeAudioData(data);if(disposed)return;
   if(buffer.numberOfChannels!==1||buffer.duration>7)throw Error('Audio duration/channel budget exceeded');
   decodedBytes+=buffer.length*4;buffers.set(file,buffer);
  }catch(error){if(!disposed)failures.push({file,error:String(error.message)});}}}
  await Promise.all([worker(),worker()]);clearTimeout(timeout);if(disposed)return;
  if(engineFiles.every(f=>buffers.has(f)))try{
   if(!context.audioWorklet)throw Error('Recorded engine requires AudioWorklet; retaining continuous combustion fallback');
   await context.audioWorklet.addModule(new URL('./engine-sample-synthesis.js',import.meta.url));if(disposed)return;
   engineNode=new AudioWorkletNode(context,'everwild-recorded-engine',{numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[1]});
   engineNode.connect(engineBus);
   const samples=engineFiles.map(file=>buffers.get(file).getChannelData(0).slice());
   await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('Recorded engine initialization timed out')),3000);
    engineNode.port.onmessage=({data})=>{if(data.type==='ready'){clearTimeout(timer);resolve();}};
    engineNode.port.postMessage({type:'samples',samples},samples.map(s=>s.buffer));
   });
   if(disposed)return;engineReady=true;
  }catch(error){engineNode?.disconnect();engineNode?.port.postMessage({type:'dispose'});engineNode?.port.close();engineNode=null;failures.push({error:error.message});}
  // Engine PCM now belongs to the worklet. Do not retain duplicate AudioBuffers.
  for(const file of engineFiles)buffers.delete(file);
  if(disposed)return;
  for(const file of surfaceFiles)if(buffers.has(file))loop(file,surfaceBus);
  status=failures.length?(loops.length?'partial':'unavailable'):'running';
 })().catch(error=>{clearTimeout(timeout);if(!disposed){failures.push({error:error.message});status='unavailable';}});
 function reset(){lastUpdate=-Infinity;lastShift=null;if(engineNode)ramp(engineNode.parameters.get('level'),0,.025);for(const v of loops)ramp(v.gain.gain,0,.025);for(const v of [...shots]){v.source.stop();v.source.disconnect();v.gain.disconnect();shots.delete(v);}}
 return {ready,get engineReady(){return engineReady;},get gearReady(){return gears.every(f=>buffers.has(f));},
  update(drivetrain={},contact={},weather={},spatial={}){
   if(disposed||context.state!=='running')return;
   const now=context.currentTime;if(now-lastUpdate<1/30)return;lastUpdate=now;
   values.rpm=clamp(drivetrain.rpm??850,500,6500);values.load=drivetrain.shifting?0:clamp(drivetrain.load);values.inside=spatial.cockpit===false?0:1;
   const inside=values.inside,pace=clamp(((contact.speed||0)-.3)/32),wheels=contact.wheels||[];
   let asphalt=0,gravel=0,skid=0;
   for(const w of wheels){if(!w.contact)continue;const weight=1/Math.max(4,wheels.length),hard=['asphalt','concrete'].includes(w.surface);
    if(hard){asphalt+=weight;skid+=clamp(w.slip)*weight;}else if(['gravel','dirt','rock'].includes(w.surface))gravel+=weight;}
   const cover=1-clamp(weather.snowBlend),cabin=inside?.62:1;
   levels.engine=(.105+.065*values.load)*(inside?.8:1);levels.road=.065*Math.pow(pace,.8)*asphalt*cabin*cover;
   levels.gravel=.07*Math.pow(pace,.7)*gravel*cabin*cover;levels.squeal=.036*clamp((skid-.16)/.65)*clamp((contact.speed-2)/7)*cabin*cover;
   ramp(engineBus.frequency,(inside?900:1700)+values.load*(inside?1800:4200),.12);ramp(surfaceBus.frequency,inside?1100:4200,.15);
   if(engineNode){ramp(engineNode.parameters.get('rpm'),values.rpm,.04);ramp(engineNode.parameters.get('level'),levels.engine);}
   for(const v of loops){
    const level=levels[['road','gravel','squeal'][surfaceFiles.indexOf(v.file)]];
    ramp(v.gain.gain,level);
    // Surface recordings fade if frame updates stop, matching the contact DSP.
    v.gain.gain.setTargetAtTime(0,now+.6,.12);
    ramp(v.source.playbackRate,.8+pace*.42,.06);
   }
   const shift=drivetrain.shiftId??0;
   if(lastShift!==null&&shift!==lastShift&&this.gearReady&&shots.size<3){
    const source=context.createBufferSource(),gain=context.createGain();source.buffer=buffers.get(gears[gearIndex++%gears.length]);gain.gain.value=inside?.045:.025;
    source.connect(gain);gain.connect(engineBus);const voice={source,gain};shots.add(voice);source.onended=()=>{source.disconnect();gain.disconnect();shots.delete(voice);};source.start();
   }lastShift=shift;
  },reset,
  get state(){return {status,engineReady,loopCount:loops.length,engineReadHeads:engineReady?10:0,shotCount:shots.size,shotCapacity:3,bytes,decodedBytes,failures:[...failures],levels:{...levels},...values,model:'CC0 engine texture with overlapping phase-aligned excerpts',thread:engineReady?'AudioWorklet':'Web Audio surface sources'};},
  dispose(){if(disposed)return;disposed=true;abort.abort();clearTimeout(timeout);reset();engineNode?.port.postMessage({type:'dispose'});engineNode?.disconnect();engineNode?.port.close();engineReady=false;for(const v of loops){v.source.stop();v.source.disconnect();v.gain.disconnect();}loops.length=0;buffers.clear();engineBus.disconnect();surfaceBus.disconnect();status='disposed';},
 };
}
