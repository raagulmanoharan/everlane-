// Small, local CC0 sample set. Source pin/credits: assets/car-audio/manifest.json.
// Crossfade concept adapted from Patch car (MIT); see Patch-Car-NOTICES.txt.
const base='/assets/car-audio/';
const engineFiles=[0,1,2,3,4].map(i=>`engine-rally-${i}.ogg`),rpms=[750,3360,4099,4954,5775];
const surfaces={'loop-road.ogg':'road','loop-wet-road.ogg':'wetRoad','loop-gravel.ogg':'gravel','loop-squeal.ogg':'squeal'};
const surfaceFiles=Object.keys(surfaces);
const gears=[0,1,2].map(i=>`gear-heavy-${i}.ogg`);
const hornFile='horn-recorded.mp3',files=[...engineFiles,...surfaceFiles,...gears,hornFile];
const clamp=(v,a=0,b=1)=>Number.isFinite(v)?Math.max(a,Math.min(b,v)):a;
export function engineBlend(rpm,out=new Float32Array(5)){
 const revs=clamp(rpm,500,6500);let high=rpms.findIndex(r=>r>=revs);if(high<0)high=rpms.length-1;
 const low=Math.max(0,high-1),blend=high===low?1:clamp((revs-rpms[low])/(rpms[high]-rpms[low]));
 out.fill(0);out[high]=Math.sin(blend*Math.PI/2);if(low!==high)out[low]=Math.cos(blend*Math.PI/2);return out;
}
// Mix real samples by supported contact patches. Rain alone never makes
// an airborne wheel hiss, and a sliding gravel wheel never plays asphalt squeal.
export function tyreRecordingMix(contact={},weather={},inside=1,out={}){
 const wet=clamp(weather.wetness),cover=1-clamp(weather.snowBlend),cabin=inside?.70:1;
 let dry=0,water=0,rough=0,squeal=0,panMass=0,pan=0;
 for(const [i,w] of (contact.wheels||[]).entries()){
  if(!w.contact||(w.normalY??1)<.5)continue;
  const share=clamp(w.loadShare??.25,0,.38),roll=clamp((w.roll??contact.speed??0)/26),scrub=clamp(((w.scrub??0)-.45)/6);
  const side=clamp(((w.sideSlip??0)-.36)/3.4),effort=Math.pow(roll,.76)*share;
  const hard=w.surface==='asphalt'||w.surface==='concrete';
  if(hard){
   dry+=effort*(1-wet);
   water+=(effort+.2*scrub*share*roll)*wet;
   // A brake chirp is shorter/quieter than sustained sideways scrub.
   squeal+=share*clamp(side*.96+scrub*.23)*clamp(((w.roll??contact.speed??0)-2)/7);
  }else if(['gravel','dirt','rock','mud','grass'].includes(w.surface)){
   const mm=w.surface==='grass'?.26:w.surface==='mud'?.56:1;
   rough+=(effort+.4*scrub*share*roll)*mm;
  }else continue;
  const balance=share*(roll+scrub*.4);
  panMass+=balance;pan+=balance*(i%2?1:-1);
 }
 out.road=.11*clamp(dry)*cabin*cover;
 out.wetRoad=.135*clamp(water)*cabin*cover;
 out.gravel=.13*clamp(rough)*cabin*cover;
 out.squeal=.19*clamp(squeal)*cabin*cover*(1-.72*wet);
 out.pan=panMass?clamp(pan/panMass,-1,1)*.50:0;
 return out;
}
export function createRecordedCarAudio(context,destination,{fetcher=globalThis.fetch?.bind(globalThis)}={}){
 const buffers=new Map(),loops=[],shots=new Set(),weights=new Float32Array(5),abort=new AbortController();
 const engineBus=context.createBiquadFilter(),surfaceBus=context.createBiquadFilter(),tyrePan=context.createStereoPanner?.();engineBus.type=surfaceBus.type='lowpass';
 engineBus.connect(destination);surfaceBus.connect(tyrePan||destination);tyrePan?.connect(destination);
 let disposed=false,status='loading',lastUpdate=-Infinity,lastShift=null,gearIndex=0,bytes=0,decodedBytes=0,engineReady=false,loadedEngine=[],failures=[];
 const levels={engine:0,road:0,wetRoad:0,gravel:0,squeal:0,pan:0},values={rpm:850,load:0,inside:1};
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
  loadedEngine=engineFiles.filter(f=>buffers.has(f));engineReady=loadedEngine.length===engineFiles.length;
  for(const file of loadedEngine)loop(file,engineBus);
  for(const file of surfaceFiles)if(buffers.has(file))loop(file,surfaceBus);
  status=failures.length?(loops.length?'partial':'unavailable'):'running';
 })().catch(error=>{clearTimeout(timeout);if(!disposed){failures.push({error:error.message});status='unavailable';}});
 function playShot(file,level,bus){
  if(disposed||context.state!=='running'||!buffers.has(file)||shots.size>=3)return false;
  const source=context.createBufferSource(),gain=context.createGain();source.buffer=buffers.get(file);gain.gain.value=level;
  source.connect(gain);gain.connect(bus);
  const voice={source,gain};shots.add(voice);
  source.onended=()=>{source.disconnect();gain.disconnect();shots.delete(voice);};source.start();return true;
 }
 function reset(){lastUpdate=-Infinity;lastShift=null;for(const v of loops)ramp(v.gain.gain,0,.025);for(const v of [...shots]){v.source.stop();v.source.disconnect();v.gain.disconnect();shots.delete(v);}}
 return {ready,get engineReady(){return engineReady;},get gearReady(){return gears.every(f=>buffers.has(f));},
  update(drivetrain={},contact={},weather={},spatial={}){
   if(disposed||context.state!=='running')return;
   const now=context.currentTime;if(now-lastUpdate<1/30)return;lastUpdate=now;
   values.rpm=clamp(drivetrain.rpm??850,500,6500);values.load=drivetrain.shifting?0:clamp(drivetrain.load);values.inside=spatial.cockpit===false?0:1;
   const inside=values.inside,pace=clamp(((contact.speed||0)-.3)/32);
   tyreRecordingMix(contact,weather,inside,levels);
   levels.engine=(.105+.065*values.load)*(inside?.8:1);
   ramp(engineBus.frequency,(inside?900:1700)+values.load*(inside?1800:4200),.12);ramp(surfaceBus.frequency,inside?1700:5200,.15);
   if(tyrePan)ramp(tyrePan.pan,levels.pan,.09);
   engineBlend(values.rpm,weights);
   if(loadedEngine.length>0&&!engineReady){
    // Stay on recorded audio if a sample was blocked. Nearby RPM is less
    // distracting than replacing the vehicle with a synthetic engine.
    const nearest=loadedEngine.reduce((a,b)=>Math.abs(rpms[engineFiles.indexOf(a)]-values.rpm)<Math.abs(rpms[engineFiles.indexOf(b)]-values.rpm)?a:b);
    weights.fill(0);weights[engineFiles.indexOf(nearest)]=1;
   }
   for(const v of loops){const i=engineFiles.indexOf(v.file),isEngine=i>=0;
    const level=isEngine?weights[i]*levels.engine*(i===0?.7:1):levels[surfaces[v.file]];
    ramp(v.gain.gain,level);
    // Surface recordings fade if frame updates stop, matching the contact DSP.
    if(!isEngine)v.gain.gain.setTargetAtTime(0,now+.6,.12);
    ramp(v.source.playbackRate,isEngine?clamp(values.rpm/rpms[i],.4,2.4):.8+pace*.42,.06);
   }
   const shift=drivetrain.shiftId??0;
   if(lastShift!==null&&shift!==lastShift)playShot(gears[gearIndex++%gears.length],inside?.045:.025,engineBus);
   lastShift=shift;
  },reset,horn:()=>playShot(hornFile,.24,destination),
  get state(){return {status,engineReady,loopCount:loops.length,shotCount:shots.size,shotCapacity:3,bytes,decodedBytes,failures:[...failures],levels:{...levels},...values,model:'CC0 recorded flat-four loops, adapted sedan mix',thread:'Web Audio buffer sources'};},
  dispose(){if(disposed)return;disposed=true;abort.abort();clearTimeout(timeout);reset();for(const v of loops){v.source.stop();v.source.disconnect();v.gain.disconnect();}loops.length=0;buffers.clear();engineBus.disconnect();surfaceBus.disconnect();tyrePan?.disconnect();status='disposed';},
 };
}
