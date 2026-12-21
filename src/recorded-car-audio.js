// Small, local CC0 sample set. Source pin/credits: assets/car-audio/manifest.json.
// Crossfade concept adapted from Patch car (MIT); see Patch-Car-NOTICES.txt.
const base='/assets/car-audio/';
const engineFiles=[0,1,2,3,4].map(i=>`engine-rally-${i}.ogg`),rpms=[750,3360,4099,4954,5775];
const surfaces={'loop-road.ogg':'road','loop-wet-road.ogg':'wetRoad','loop-gravel.ogg':'gravel','loop-squeal.ogg':'squeal'};
const surfaceFiles=Object.keys(surfaces);
const gears=[0,1,2].map(i=>`gear-heavy-${i}.ogg`);
const hornFile='horn-recorded.mp3',tyreTake='tyre-brake-take.ogg';
export const RECORDED_AUDIO_BUDGET=Object.freeze({sampleRate:32000,encodedBytes:300000,decodedBytes:6000000});
export const ORIGINAL_AUDIO_FILES=Object.freeze([...engineFiles,...surfaceFiles,...gears,hornFile]);
const matchedRPM=[840,1475,2010,2550];
const matchedFile=(camera,i)=>`engine-bmw-${camera}-${i}.ogg`;
export function matchedRecordingRPM(rpm){
 return 840+(2550-840)*clamp(((Number.isFinite(rpm)?rpm:850)-850)/(4900-850));
}
function rpmBlend(revs,anchors,out){
 let hi=anchors.findIndex(r=>r>=revs);if(hi<0)hi=anchors.length-1;
 const lo=Math.max(0,hi-1),t=hi===lo?1:clamp(Math.log(revs/anchors[lo])/Math.log(anchors[hi]/anchors[lo]));
 out.fill(0);out[hi]=Math.sin(t*Math.PI/2);if(hi!==lo)out[lo]=Math.cos(t*Math.PI/2);return out;
}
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
   // Slip pushes a sheet of water out from the loaded contact patch.
   // Preserve the mechanical tread sound in the two dry wheel tracks.
   water+=(effort+(.31*scrub+.44*side)*share*roll)*wet*(1+.87*(w.retention||0));
   // A brake chirp is shorter/quieter than sustained sideways scrub.
   squeal+=share*clamp(side*.96+scrub*.23)*clamp(((w.roll??contact.speed??0)-2)/7);
  }else if(['gravel','dirt','rock','mud','grass'].includes(w.surface)){
   const mm=w.surface==='grass'?.26:w.surface==='mud'?.56:1;
   rough+=(effort+.4*scrub*share*roll)*mm;
  }else continue;
  const balance=share*(roll+scrub*.4+side*.58);
  panMass+=balance;pan+=balance*(i%2?1:-1);
 }
 out.road=.11*clamp(dry)*cabin*cover;
 out.wetRoad=.135*clamp(water)*cabin*cover;
 out.gravel=.13*clamp(rough)*cabin*cover;
 out.squeal=.19*clamp(squeal)*cabin*cover*(1-.72*wet);
 out.pan=panMass?clamp(pan/panMass,-1,1)*.50:0;
 return out;
}
// Load-weighted lateral work separates a sustained drift from a brief
// straight-line lock. Wheel speed alone cannot tell the two apart.
export function driftIntensity(contact,weather={}){
 let drift=0;
 for(const w of contact.wheels||[]){
  if(!w.contact||w.normalY<.5||(w.surface!=='asphalt'&&w.surface!=='concrete'))continue;
  const slide=clamp(((w.sideSlip||0)-.95)/4.6);
  const pace=clamp(((w.roll??contact.speed??0)-3)/8);
  drift+=clamp(w.loadShare??.25,0,.38)*slide*pace;
 }
 return clamp(drift*1.38)*(1-.58*clamp(weather.wetness))*(1-clamp(weather.snowBlend));
}
// From the driver's seat, tyre/water sound overtakes the motor at cruise.
export function quietCabinMix(load,pace){
 const throttle=clamp(load),speed=clamp(pace);
 return {engine:.038+.055*throttle-.012*speed*(1-throttle),
  cutoff:640+460*throttle, tyreCutoff:1150+300*speed};
}
export function createRecordedCarAudio(context,destination,{fetcher=globalThis.fetch?.bind(globalThis),bank='original',random=Math.random}={}){
 const touring=bank==='touring',quiet=bank==='quiet-cabin',matched=touring||quiet||bank==='matched-car';
 let instrument=null;
 const anchors=matched?matchedRPM:rpms;
 const engineVoices=new Map(matched?['cabin','exterior'].flatMap(p=>anchors.map((rpm,i)=>[matchedFile(p,i),{anchor:i,rpm,p}])):engineFiles.map((file,i)=>[file,{anchor:i,rpm:rpms[i],p:null}]));
 const soundClips=matched?[tyreTake]:gears;
 const files=[...engineVoices.keys(),...surfaceFiles,...soundClips,hornFile];
 // Older WebKit can play the starter MP3 but cannot decode the Vorbis loops.
 // Pick one format before downloading any samples.
 const media=matched&&globalThis.document?.createElement?.('audio');
 const mp3=!!media&&media.canPlayType?.('audio/ogg; codecs="vorbis"')==='';
 const audioPath=file=>mp3&&file.endsWith('.ogg')
   ? '/assets/field-audio/mp3/'+file.slice(0,-4)+'.mp3' : base+file;
 // decodeAudioData resamples to its context's rate. Decoding on a 96 kHz
 // output device otherwise triples this 32 kHz package's retained memory.
 // A one-frame offline context only decodes; playback uses the existing bus.
 let decoder=null;
 const buffers=new Map(),loops=[],shots=new Set(),weights=new Float32Array(5),abort=new AbortController();
 const engineBus=context.createBiquadFilter(),surfaceBus=context.createBiquadFilter(),tyrePan=context.createStereoPanner?.();engineBus.type=surfaceBus.type='lowpass';
 engineBus.connect(destination);surfaceBus.connect(tyrePan||destination);tyrePan?.connect(destination);
 let disposed=false,status='loading',lastUpdate=-Infinity,lastShift=null,gearIndex=0,lastTyre=-Infinity,scrubOn=false,bytes=0,decodedBytes=0,engineReady=false,loadedEngine=[],failures=[];
 const levels={engine:0,drift:0,road:0,wetRoad:0,gravel:0,squeal:0,pan:0},values={rpm:850,load:0,inside:1};
 const ramp=(param,value,seconds=.08)=>{param.cancelScheduledValues(context.currentTime);param.setTargetAtTime(value,context.currentTime,seconds);};
 // Short wall reflections of the engine and tyres. The dry path, passenger and
 // radio stay in place. No feedback, convolution or additional sources.
 let tunnel=null;
 function releaseTunnel(){
  if(!tunnel)return;
  engineBus.disconnect(tunnel.filter);surfaceBus.disconnect(tunnel.filter);
  for(const node of tunnel.nodes)node.disconnect();
  tunnel=null;
 }
 function reflect(cover,inside,now){
  if(!tunnel){
   if(!cover)return;
   const filter=context.createBiquadFilter(),mix=context.createGain(),stereo=context.createChannelMerger(2);
   filter.type='bandpass';filter.frequency.value=440;filter.Q.value=.58;
   mix.gain.value=0;stereo.connect(mix);mix.connect(destination);
   const nodes=[filter,stereo,mix];
   for(const [i,seconds] of [.023,.037].entries()){
    const tap=context.createDelay(.04);tap.delayTime.value=seconds;
    filter.connect(tap);tap.connect(stereo,0,i);nodes.push(tap);
   }
   engineBus.connect(filter);surfaceBus.connect(filter);
   tunnel={filter,mix,nodes,level:0,exit:Infinity};
  }
  const level=cover*(inside?.24:.34);
  if(tunnel.level!==level){
   ramp(tunnel.mix.gain,level,.085);
   tunnel.level=level;tunnel.exit=level?Infinity:now+.75;
  }else if(now>=tunnel.exit)releaseTunnel();
 }
 function loop(file,bus){const source=context.createBufferSource(),gain=context.createGain();source.buffer=buffers.get(file);source.loop=true;gain.gain.value=0;source.connect(gain);gain.connect(bus);
  // Independent sample phases avoid the entire road/engine bank restarting
  // at the same recognisable transient on each trip. No extra sources/buffers.
  source.start(0,random()*source.buffer.duration);
  const voice={file,source,gain,colour:1,nextColour:0};loops.push(voice);return voice;
 }
 const timeout=setTimeout(()=>abort.abort(),8000);
 const ready=(async()=>{
  const library=touring?import('./touring-engine.js').catch(error=>{
   failures.push({file:'Tone.js',error:error.message});return null;
  }):null;
  let cursor=0;
  // Bound parallel fetch/decode work; never decode in the driving frame.
  async function worker(){while(cursor<files.length&&!disposed){const file=files[cursor++];try{
   const response=await fetcher(audioPath(file),{signal:abort.signal});if(!response.ok)throw Error(`HTTP ${response.status}`);
   const data=await response.arrayBuffer();if(disposed)return;if(data.byteLength>100000)throw Error('Audio file exceeds selected package budget');bytes+=data.byteLength;
   if(!matched&&bytes>RECORDED_AUDIO_BUDGET.encodedBytes)throw Error('Audio bank exceeds encoded budget');
   decoder??=new (globalThis.OfflineAudioContext||globalThis.webkitOfflineAudioContext)(1,1,RECORDED_AUDIO_BUDGET.sampleRate);
   const buffer=await decoder.decodeAudioData(data);if(disposed)return;
   if(buffer.numberOfChannels!==1||buffer.duration>7)throw Error('Audio duration/channel budget exceeded');
   if(!matched&&decodedBytes+buffer.length*4>RECORDED_AUDIO_BUDGET.decodedBytes)throw Error('Audio bank exceeds decoded budget');
   decodedBytes+=buffer.length*4;buffers.set(file,buffer);
  }catch(error){if(!disposed)failures.push({file,error:String(error.message)});}}}
  await Promise.all([worker(),worker()]);decoder=null;clearTimeout(timeout);if(disposed)return;
  loadedEngine=[...engineVoices.keys()].filter(f=>buffers.has(f));engineReady=loadedEngine.length===engineVoices.size;
  const engine=await library;
  if(disposed)return;
  if(engine&&loadedEngine.length){
   instrument=engine.createTouringEngine(context,engineBus);
   for(const file of loadedEngine)instrument.add(buffers.get(file),engineVoices.get(file));
  }else for(const file of loadedEngine)loop(file,engineBus);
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
 function reset(){releaseTunnel();instrument?.reset();lastUpdate=-Infinity;lastShift=null;scrubOn=false;lastTyre=-Infinity;for(const v of loops)ramp(v.gain.gain,0,.025);for(const v of [...shots]){v.source.stop();v.source.disconnect();v.gain.disconnect();shots.delete(v);}}
 return {ready,get engineReady(){return engineReady;},get gearReady(){return gears.every(f=>buffers.has(f));},
  update(drivetrain={},contact={},weather={},spatial={}){
   if(disposed||context.state!=='running')return;
   const now=context.currentTime;if(now-lastUpdate<1/30)return;lastUpdate=now;
   values.rpm=clamp(drivetrain.rpm??850,500,6500);values.load=drivetrain.shifting?0:clamp(drivetrain.load);values.inside=spatial.cockpit===false?0:1;
   const inside=values.inside,quietInside=quiet&&inside,pace=clamp(((contact.speed||0)-.3)/32);
   reflect(clamp(spatial.shelter),inside,now);
   tyreRecordingMix(contact,weather,inside,levels);
   levels.drift=driftIntensity(contact,weather);
   const cabin=quietInside||touring&&inside?quietCabinMix(values.load,pace):null;
   levels.engine=cabin?.engine??(.105+.065*values.load)*(inside?.8:1);
   if(drivetrain.damage?.wrecked)levels.engine=0;
   ramp(engineBus.frequency,cabin?.cutoff??((inside?900:1700)+values.load*(inside?1800:4200)),.12);ramp(surfaceBus.frequency,cabin?.tyreCutoff??(inside?1700:5200),.15);
   if(tyrePan)ramp(tyrePan.pan,levels.pan,.09);
   const lateral=clamp(levels.squeal/.115);
   const spray=clamp(levels.wetRoad/.135);
   const audibleRPM=instrument?values.rpm:matched?matchedRecordingRPM(values.rpm):values.rpm;
   if(matched)rpmBlend(audibleRPM,anchors,weights);else engineBlend(values.rpm,weights);
   let nearest=null;
   if(!engineReady&&loadedEngine.length)nearest=loadedEngine.reduce((a,b)=>Math.abs(engineVoices.get(a).rpm-audibleRPM)<Math.abs(engineVoices.get(b).rpm-audibleRPM)?a:b);
   const idleGain=drivetrain.idleGain??1;
   if(instrument){
    const coupled=clamp(drivetrain.clutch??1);
    const effort=values.load*(.45+.55*coupled);
    levels.engine=drivetrain.damage?.wrecked?0:(inside?.084:.108)+effort*(inside?.096:.106)+.015*clamp((values.rpm-900)/3000);
    instrument.update(audibleRPM,weights,inside,levels.engine*idleGain,drivetrain.shifting,engineVoices.get(nearest));
   }
   for(const v of loops){
    const spec=engineVoices.get(v.file),surface=surfaces[v.file];
    const cameraGain=!matched||!engineReady||(inside?spec?.p==='cabin':spec?.p==='exterior')?1:0;
    let level=spec?(nearest?(nearest===v.file?1:0):weights[spec.anchor])*levels.engine*idleGain*cameraGain*(matched?1:(spec.anchor===0?.7:1)):levels[surface];
    if(surface==='squeal'){
     if(matched)level*=quietInside?.10:.42;
     // The tyre recording follows actual sliding load through the entire
     // corner. Ease off on wet tarmac where water takes over from scrub.
     level+=levels.drift*(quietInside?.08:inside?.24:.39);
    }
    // Irregular, slowly interpolated timbral movement; never wobble the RPM
    // pitch or modulate every layer with a shared periodic LFO.
    if(now>=v.nextColour){v.colour=1+(random()*2-1)*(spec?.035:.10);v.nextColour=now+1.7+random()*4.3;}
    // Tread rumble follows road speed. A slide has a much faster
    // attack and pitch follows the scrub energy at the tyres.
    const skid=surface==='squeal',water=surface==='wetRoad';
    ramp(v.gain.gain,level*v.colour,spec?.12:skid?.055:water?.14:.24);
    if(!spec)v.gain.gain.setTargetAtTime(0,now+.6,.12);
    const rate=spec?clamp(audibleRPM/spec.rpm,matched?.66:.4,matched?1.55:2.4)
      :skid?.75+.17*lateral+.12*pace+.19*levels.drift:water?.76+.34*pace+.15*spray:.8+pace*.42;
    ramp(v.source.playbackRate,rate,.06);
   }
   const shift=drivetrain.shiftId??0;
   if(!matched&&lastShift!==null&&shift!==lastShift){gearIndex=(gearIndex+1+Math.floor(random()*(gears.length-1)))%gears.length;playShot(gears[gearIndex],inside?.045:.025,engineBus);}
   if(matched){
    const trigger=levels.drift<.08&&levels.squeal>(quietInside?.026:inside?.014:.02);
    if(trigger&&!scrubOn&&now-lastTyre>(quietInside?1.1:.65)&&playShot(tyreTake,Math.min(quietInside?.046:.14,levels.squeal*(quietInside?.9:2.2)),surfaceBus))lastTyre=now;
    scrubOn=trigger||(scrubOn&&levels.squeal>(quietInside?.012:.006));
   }
   lastShift=shift;
  },reset,horn:()=>playShot(hornFile,.24,destination),
  get state(){return {status,engineReady,format:mp3?'mp3':'vorbis',loopCount:loops.length+(instrument?loadedEngine.length:0),shotCount:shots.size,shotCapacity:3,bufferCount:buffers.size,decodeSampleRate:RECORDED_AUDIO_BUDGET.sampleRate,bytes,decodedBytes,failures:[...failures],levels:{...levels},...values,model:matched?'GiocoSound BMW 120d, matched cabin and exterior recordings':'CC0 recorded flat-four loops, adapted sedan mix',bank,thread:instrument?'Tone.js / Web Audio':'Web Audio buffer sources'};},
  dispose(){if(disposed)return;disposed=true;abort.abort();clearTimeout(timeout);reset();for(const v of loops){v.source.stop();v.source.disconnect();v.gain.disconnect();}loops.length=0;buffers.clear();instrument?.dispose();instrument=null;decodedBytes=0;engineBus.disconnect();surfaceBus.disconnect();tyrePan?.disconnect();status='disposed';},
 };
}
