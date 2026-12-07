import {neonPower} from './neon-state.js';
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export function acousticGain(distance){return distance>=65?0:(1/(1+(distance/9)**2))*(1-clamp((distance-45)/20,0,1));}
/** Fixed voice pool: electrical transformers, air and a distant structural resonance. */
export function createWorldAudio(context,destination,noise){
 const owned=[],sources=[],gain=()=>{const n=context.createGain();n.gain.value=0;owned.push(n);return n;};
 const filter=(type,hz,q=.7)=>{const n=context.createBiquadFilter();n.type=type;n.frequency.value=hz;n.Q.value=q;owned.push(n);return n;};
 const tone=(frequency,type,target)=>{const n=context.createOscillator();n.type=type;n.frequency.value=frequency;n.connect(target);n.start();sources.push(n);return n;};
 const noiseSource=target=>{const n=context.createBufferSource();n.buffer=noise;n.loop=true;n.connect(target);n.start();sources.push(n);return n;};
 const voices=Array.from({length:3},()=>{const hum=gain(),crackle=gain(),pan=context.createStereoPanner(),low=filter('lowpass',2200);owned.push(pan);hum.connect(low);crackle.connect(low);low.connect(pan);pan.connect(destination);const osc=tone(120,'triangle',hum),buzz=filter('bandpass',1900,1.4);noiseSource(buzz);buzz.connect(crackle);return{hum,crackle,pan,low,osc,id:null,distance:Infinity,power:0,gain:0};});
 let time=0,lastUpdate=-Infinity;
 const nearby=Array.from({length:3},()=>({emitter:null,distance:Infinity}));
 function target(param,v,s=.12){param.setTargetAtTime(v,context.currentTime,s);}
 return {update(weather,spatial={}){
  time=weather.elapsed||0;const pos=spatial.position||{x:0,y:0,z:0},forward=spatial.forward||{x:0,z:-1},inside=spatial.cockpit!==false;
  if(context.currentTime-lastUpdate<.08)return;lastUpdate=context.currentTime;
  for(const entry of nearby){entry.emitter=null;entry.distance=Infinity;}
  // Bounded nearest-three selection: no cloned emitters, array sort or
  // AudioParam scheduling on every rendered frame. Web Audio interpolates.
  for(const e of spatial.emitters||[]){
   const distance=Math.hypot(e.x-pos.x,e.y-pos.y,e.z-pos.z);if(distance>=65||distance>=nearby[2].distance)continue;
   let slot=2;while(slot>0&&distance<nearby[slot-1].distance){nearby[slot].emitter=nearby[slot-1].emitter;nearby[slot].distance=nearby[slot-1].distance;slot--;}
   nearby[slot].emitter=e;nearby[slot].distance=distance;
  }
  // Retain emitter-to-voice assignments as distances change, so stereo never swaps.
  for(const v of voices)if(!nearby.some(e=>e.emitter?.id===v.id))v.id=null;
  for(const {emitter:e} of nearby)if(e&&!voices.some(v=>v.id===e.id)){const v=voices.find(v=>v.id===null);if(v)v.id=e.id;}
  for(const v of voices){const entry=nearby.find(e=>e.emitter?.id===v.id),e=entry?.emitter;if(!e){v.gain=0;target(v.hum.gain,0);target(v.crackle.gain,0);continue;}
   const power=neonPower(e.seed,time),distance=entry.distance,level=acousticGain(distance)*(inside?.65:1),dx=e.x-pos.x,dz=e.z-pos.z;
   v.distance=distance;v.power=power;v.gain=.085*level*power;
   target(v.hum.gain,v.gain,.025);target(v.osc.frequency,118+(e.seed%5),.2);target(v.low.frequency,inside?950:2400,.2);
   target(v.pan.pan,clamp((-forward.z*dx+forward.x*dz)/Math.max(1,Math.hypot(dx,dz)),-1,1),.1);
   const faults=power<.5?1:.025;target(v.crackle.gain,level*(.012+faults*.09),.015);
  }
 },get state(){return {capacity:3,active:voices.filter(v=>v.gain>.0001).length,emitters:voices.filter(v=>v.id).map(v=>({id:v.id,distance:v.distance,power:v.power,gain:v.gain})),ambience:'spatial electrical infrastructure; weather uses the audio-thread synthesizer'};},dispose(){for(const s of sources){s.stop();s.disconnect();}for(const n of owned)n.disconnect();}};
}
