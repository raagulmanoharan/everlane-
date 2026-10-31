// Original four-stroke inline-four sound model. Shared by AudioWorklet and
// offline tests; no recordings, engine-sim code, or external audio assets.
const TAU=2*Math.PI;
const CYLINDER_BALANCE=[1,.94,1.035,.97];
const bounded=(v,fallback,lo,hi)=>Number.isFinite(v)?Math.max(lo,Math.min(hi,v)):fallback;
class Resonator {
 constructor(rate,hz,q){const w=TAU*hz/rate,a=Math.sin(w)/(2*q);this.b=a/(1+a);this.a1=-2*Math.cos(w)/(1+a);this.a2=(1-a)/(1+a);this.x1=this.x2=this.y1=this.y2=0;}
 sample(x){const y=this.b*(x-this.x2)-this.a1*this.y1-this.a2*this.y2;this.x2=this.x1;this.x1=x;this.y2=this.y1;this.y1=y;return y;}
}
export class EngineSynth {
 constructor(rate=48000,seed=731){
  this.rate=rate;this.seed=(seed>>>0)||731;this.rpm=this.targetRpm=850;this.load=this.targetLoad=0;this.inside=this.targetInside=1;
  this.phase=0;this.interval=1;this.cylinder=0;this.envelope=0;this.turbulence=0;this.air=0;this.low=0;this.low2=0;this.dc=0;this.outputDc=0;this.gain=0;this.firings=0;
  this.body=new Resonator(rate,64,.8);this.exhaust=new Resonator(rate,108,.75);this.block=new Resonator(rate,205,.6);
  this.pedalSmooth=1-Math.exp(-1/(rate*.10));this.rpmSmooth=1-Math.exp(-1/(rate*.045));this.airSmooth=1-Math.exp(-TAU*650/rate);this.turbSmooth=1-Math.exp(-TAU*320/rate);this.dcSmooth=1-Math.exp(-TAU*22/rate);
 }
 set({rpm,load,inside}={}){this.targetRpm=bounded(rpm,850,500,6500);this.targetLoad=bounded(load,0,0,1);this.targetInside=bounded(inside,1,0,1);}
 random(){let x=this.seed;x^=x<<13;x^=x>>>17;x^=x<<5;this.seed=x>>>0;return this.seed/4294967296*2-1;}
 process(out){
  // Two combustion events per revolution for a four-cylinder four-stroke.
  // Exhaust/body resonances stay fixed as RPM changes; they aren't pitched loops.
  for(let i=0;i<out.length;i++){
   this.rpm+=(this.targetRpm-this.rpm)*this.rpmSmooth;this.load+=(this.targetLoad-this.load)*this.pedalSmooth;this.inside+=(this.targetInside-this.inside)*this.pedalSmooth;
   this.phase+=this.rpm/(30*this.rate);
   if(this.phase>=this.interval){this.phase-=this.interval;this.interval=1+this.random()*(.008+.018*(1-this.load));const balance=CYLINDER_BALANCE[this.cylinder];this.cylinder=(this.cylinder+1)%4;this.envelope+=balance*(.85+.15*this.random());this.firings++;}
   this.envelope*=Math.exp(-1/(this.rate*(.0028+.0015*this.load)));
   const noise=this.random();this.turbulence+=(noise-this.turbulence)*this.turbSmooth;this.air+=(noise-this.air)*this.airSmooth;
   // Airflow is gated by combustion and load, rather than an always-on hiss.
   const pulse=this.envelope*(1+this.turbulence*.65);
   const exhaust=this.body.sample(pulse)*1.6+this.exhaust.sample(pulse)*.85;
   const mechanical=this.block.sample(pulse)*(.11+.10*this.load);
   const intake=this.air*(.012+.06*this.load)*(.18+this.envelope);
   const raw=exhaust+mechanical+intake;
   const cutoff=420+(1-this.inside)*550+this.load*180,lp=1-Math.exp(-TAU*cutoff/this.rate);
   this.low+=(raw-this.low)*lp;this.low2+=(this.low-this.low2)*lp;
   this.dc+=(this.low2-this.dc)*this.dcSmooth;
   this.gain+=(1-this.gain)*this.pedalSmooth;
   // Quiet continuous bed, with headroom for horn/weather; no hard clipping.
   const level=(.12+.06*this.load)*(1-.22*this.inside);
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
