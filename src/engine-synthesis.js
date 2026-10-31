// Original four-stroke inline-four sound model. Shared by AudioWorklet and
// offline tests; no recordings, engine-sim code, or external audio assets.
const TAU=2*Math.PI;
const CYLINDER_BALANCE=[1,.76,1.08,.88];
const bounded=(v,fallback,lo,hi)=>Number.isFinite(v)?Math.max(lo,Math.min(hi,v)):fallback;
class Resonator {
 constructor(rate,hz,q){const w=TAU*hz/rate,a=Math.sin(w)/(2*q);this.b=a/(1+a);this.a1=-2*Math.cos(w)/(1+a);this.a2=(1-a)/(1+a);this.x1=this.x2=this.y1=this.y2=0;}
 sample(x){const y=this.b*(x-this.x2)-this.a1*this.y1-this.a2*this.y2;this.x2=this.x1;this.x1=x;this.y2=this.y1;this.y1=y;return y;}
}
export class EngineSynth {
 constructor(rate=48000,seed=731){
  this.rate=rate;this.noiseScale=Math.sqrt(rate/48000);this.seed=(seed>>>0)||731;this.rpm=this.targetRpm=850;this.load=this.targetLoad=0;this.inside=this.targetInside=1;
  this.phase=0;this.interval=1;this.cylinder=0;this.envelope=0;this.turbulence=0;this.air=0;this.low=0;this.low2=0;this.dc=0;this.outputDc=0;this.gain=0;this.firings=0;
  this.body=new Resonator(rate,58,.48);this.exhaust=new Resonator(rate,94,.42);this.block=new Resonator(rate,260,.55);
  this.pressure=0;this.pressure2=0;this.wander=0;this.wanderTarget=0;this.wanderTime=0;this.knock=0;this.pulseDecay=Math.exp(-1/(rate*.006));
  this.pressureSmooth=1-Math.exp(-TAU*115/rate);this.pressure2Smooth=1-Math.exp(-TAU*85/rate);this.wanderSmooth=1-Math.exp(-1/(rate*.35));this.knockDecay=Math.exp(-1/(rate*.014));
  this.pedalSmooth=1-Math.exp(-1/(rate*.10));this.rpmSmooth=1-Math.exp(-1/(rate*.045));this.airSmooth=1-Math.exp(-TAU*650/rate);this.turbSmooth=1-Math.exp(-TAU*320/rate);this.dcSmooth=1-Math.exp(-TAU*18/rate);
 }
 set({rpm,load,inside}={}){this.targetRpm=bounded(rpm,850,500,6500);this.targetLoad=bounded(load,0,0,1);this.targetInside=bounded(inside,1,0,1);}
 random(){let x=this.seed;x^=x<<13;x^=x>>>17;x^=x<<5;this.seed=x>>>0;return this.seed/4294967296*2-1;}
 process(out){
  // Two combustion events per revolution for a four-cylinder four-stroke.
  // Exhaust/body resonances stay fixed as RPM changes; they aren't pitched loops.
  for(let i=0;i<out.length;i++){
   this.rpm+=(this.targetRpm-this.rpm)*this.rpmSmooth;this.load+=(this.targetLoad-this.load)*this.pedalSmooth;this.inside+=(this.targetInside-this.inside)*this.pedalSmooth;
   // Slow, nonperiodic uneven running; do not add a repeating idle oscillator.
   if(--this.wanderTime<=0){this.wanderTarget=this.random();this.wanderTime=this.rate*(.22+(this.random()+1)*.32);}
   this.wander+=(this.wanderTarget-this.wander)*this.wanderSmooth;
   this.phase+=this.rpm/(30*this.rate)*(1+this.wander*.006);
   if(this.phase>=this.interval){
    this.phase-=this.interval;this.interval=1+this.random()*.018;
    const weak=this.load<.35&&this.random()>.88?.42:1;
    const strength=CYLINDER_BALANCE[this.cylinder]*(.78+.22*this.random())*weak;
    this.cylinder=(this.cylinder+1)%4;this.envelope+=strength;this.firings++;
    // Occasional dull valve/body chatter, excited by firing, never a regular tick.
    if(this.random()>.45)this.knock+=(.3+.7*this.load)*(.5+.5*this.random());
   }
   this.envelope*=this.pulseDecay;this.knock*=this.knockDecay;
   const noise=this.random()*this.noiseScale;this.pressure+=(noise-this.pressure)*this.pressureSmooth;this.pressure2+=(this.pressure-this.pressure2)*this.pressure2Smooth;
   this.turbulence+=(noise-this.turbulence)*this.turbSmooth;this.air+=(noise-this.air)*this.airSmooth;
   // Mostly irregular low pressure fluctuations. A small coherent pulse keeps
   // the motor rhythm, but no narrow firing-order tone dominates steady cruise.
   const pressure=this.pressure2*5*(.65+this.envelope*.8)*(1+this.wander*.22);
   const pulse=this.envelope*(.055+.025*this.load);
   const exhaust=this.body.sample(pressure+pulse)*1.5+this.exhaust.sample(pressure+pulse)*.45;
   const mechanical=this.block.sample(this.turbulence*this.knock)*(.16+.10*this.load);
   // Soft nonlinear sputter under load, before the cabin muffling filters.
   const raw=Math.tanh(exhaust*1.3)*.8+mechanical;
   const cutoff=240+(1-this.inside)*420+this.load*100,lp=1-Math.exp(-TAU*cutoff/this.rate);
   this.low+=(raw-this.low)*lp;this.low2+=(this.low-this.low2)*lp;
   this.dc+=(this.low2-this.dc)*this.dcSmooth;
   this.gain+=(1-this.gain)*this.pedalSmooth;
   // Quiet continuous bed, with headroom for horn/weather; no hard clipping.
   const level=(.075+.035*this.load)*(1-.25*this.inside);
   const shaped=Math.tanh((this.low2-this.dc)*1.5)*level*this.gain;
   this.outputDc+=(shaped-this.outputDc)*this.dcSmooth;out[i]=shaped-this.outputDc;
  }
 }
}
if(typeof AudioWorkletProcessor!=='undefined'){
 class EngineProcessor extends AudioWorkletProcessor {
  constructor(options){super();this.synth=new EngineSynth(sampleRate,options.processorOptions?.seed);this.active=true;this.port.onmessage=({data})=>{if(data.type==='dispose')this.active=false;else if(data.type==='engine')this.synth.set(data.values);};}
  process(inputs,outputs){if(!this.active)return false;const channels=outputs[0];this.synth.process(channels[0]);for(let c=1;c<channels.length;c++)channels[c].set(channels[0]);return true;}
 }
 registerProcessor('everwild-combustion',EngineProcessor);
}
