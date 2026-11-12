import {EngineSynth} from './engine-synthesis.js';
/** One continuous combustion voice; starts only after the caller's user gesture. */
export function createEngineAudio(context,destination,{seed=731}={}){
 let node,source,filter,gain,disposed=false,status='loading',error=null,lastUpdate=-Infinity;
 const values={rpm:850,load:0,inside:1};
 const ready=(async()=>{try{
  if(!context.audioWorklet)throw Error('AudioWorklet unavailable');
  await context.audioWorklet.addModule(new URL('./engine-synthesis.js',import.meta.url));if(disposed)return;
  node=new AudioWorkletNode(context,'everwild-combustion',{numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[1],processorOptions:{seed}});node.connect(destination);node.port.postMessage({type:'engine',values});status='running';node.onprocessorerror=()=>{status='error';error='Engine audio processor stopped';};
 }catch(e){error=e.message;if(disposed)return;status='fallback';
  // Older browsers retain a quiet single voice. Only this fallback pitches a
  // loop; modern browsers keep physical exhaust resonances at fixed frequencies.
  const synth=new EngineSynth(context.sampleRate,seed);synth.set({rpm:1080,load:.25,inside:1});const warm=new Float32Array(context.sampleRate);synth.process(warm);
  const buffer=context.createBuffer(1,context.sampleRate*8,context.sampleRate),data=buffer.getChannelData(0);synth.process(data);
  const fade=Math.round(context.sampleRate*.04);for(let i=0;i<fade;i++){const t=i/fade;data[data.length-fade+i]=data[data.length-fade+i]*(1-t)+data[i]*t;}
  source=context.createBufferSource();source.buffer=buffer;source.loop=true;source.loopStart=fade/context.sampleRate;filter=context.createBiquadFilter();filter.type='lowpass';filter.frequency.value=300;gain=context.createGain();gain.gain.value=0;source.connect(filter);filter.connect(gain);gain.connect(destination);source.start();
 }})();
 return{ready,update(drivetrain={},spatial={}){if(disposed)return;values.rpm=Number.isFinite(drivetrain.rpm)?Math.max(500,Math.min(6500,drivetrain.rpm)):850;values.load=Number.isFinite(drivetrain.load)?Math.max(0,Math.min(1,drivetrain.load)):0;values.inside=spatial.cockpit===false?0:1;const now=context.currentTime;
  if(now-lastUpdate>=1/30){lastUpdate=now;node?.port.postMessage({type:'engine',values});}
  source?.playbackRate.setTargetAtTime(values.rpm/1080,now,.06);gain?.gain.setTargetAtTime(.65+values.load*.35,now,.12);filter?.frequency.setTargetAtTime(values.inside?300:650,now,.15);
 },get state(){return{status,error,...values,model:'four-stroke inline-four',thread:node?'AudioWorklet':'buffer fallback'};},dispose(){if(disposed)return;disposed=true;node?.port.postMessage({type:'dispose'});node?.disconnect();node?.port.close();source?.stop();source?.disconnect();filter?.disconnect();gain?.disconnect();status='disposed';}};
}
