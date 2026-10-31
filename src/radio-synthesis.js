// Receiver-inspired FM tuning noise. Pure DSP is shared by the worklet and
// offline verification. See docs/audio/WORLD-RADIO.md for the measured sources.
const TAU=Math.PI*2,clamp=x=>Math.max(0,Math.min(1,x));
export class RadioScanSynth {
 constructor(rate=48000){
  this.rate=rate;this.seed=1;this.time=0;this.duration=1;this.active=false;this.locked=false;
  this.gain=0;this.low=0;this.bass=0;this.previous=0;this.deemphasis=0;this.tick=0;this.flutter=0;this.nextFlutter=0;this.flutterTarget=0;
  this.carriers=new Float64Array(24);this.count=0;
  this.deCoeff=1-Math.exp(-1/(rate*75e-6));this.bassCoeff=1-Math.exp(-TAU*180/rate);this.smooth=1-Math.exp(-1/(rate*.025));
 }
 random(){let x=this.seed;x^=x<<13;x^=x>>>17;x^=x<<5;this.seed=x>>>0;return this.seed/4294967296;}
 scan({duration=1.5,seed=1}={}){
  this.seed=(seed>>>0)||1;this.duration=Math.max(.35,Math.min(5,duration));this.time=0;this.active=true;this.locked=false;
  this.count=2+Math.floor(this.random()*6);
  for(let i=0;i<this.count;i++){this.carriers[i*3]=.1+((i+this.random()*.65)/this.count)*.76;this.carriers[i*3+1]=.018+this.random()*.045;this.carriers[i*3+2]=.30+this.random()*.55;}
 }
 lock(){this.locked=true;}
 stop(){this.active=false;}
 process(out){
  if((!this.active||this.locked)&&this.gain<.00001){out.fill(0);return;}
  const dt=out.length/this.rate,p=clamp(this.time/this.duration);
  let carrier=0;for(let j=0;j<this.count;j++){const d=(p-this.carriers[j*3])/this.carriers[j*3+1];carrier=Math.max(carrier,this.carriers[j*3+2]*Math.exp(-d*d));}
  // The incoming station begins quieting the receiver near the end of the scan.
  carrier=Math.max(carrier,clamp((p-.83)/.17)*.88);
  const waiting=this.time>this.duration,elapsed=this.time;
  const amplitude=this.active&&!this.locked?(waiting?.12:1)*Math.min(1,elapsed/.045)*(1-carrier*.91):0;
  const lp=1-Math.exp(-TAU*(3600+1800*(1-carrier))/this.rate);
  this.nextFlutter-=dt;if(this.nextFlutter<=0){this.flutterTarget=this.random();this.nextFlutter=.018+this.random()*.095;}
  this.flutter+=(this.flutterTarget-this.flutter)*.22;
  for(let i=0;i<out.length;i++){
   const white=this.random()*2-1;
   // Off-channel noise is muffled; at weak carriers the discriminator's rising
   // noise spectrum adds a brighter component before 75 µs de-emphasis.
   const discriminated=white*(.65-carrier*.2)+(white-this.previous)*carrier*.6;this.previous=white;
   this.deemphasis+=(discriminated-this.deemphasis)*this.deCoeff;
   this.low+=(this.deemphasis-this.low)*lp;this.bass+=(this.low-this.bass)*this.bassCoeff;
   // Small irregular threshold ticks, strongest near partial signal capture.
   if(this.active&&!this.locked&&this.random()<(3+carrier*(1-carrier)*90)/this.rate)this.tick+=(this.random()-.5)*.32;
   this.tick*=.976;
   this.gain+=(amplitude-this.gain)*this.smooth;
   const sample=((this.low-this.bass)*(.72+this.flutter*.36)+this.tick*.22)*this.gain*.14;
   out[i]=Math.tanh(sample*1.4)/1.4;
  }
  this.time+=dt;
 }
}

if(typeof registerProcessor==='function'){
 class RadioReceiver extends AudioWorkletProcessor {
  constructor(){super();this.synth=new RadioScanSynth(sampleRate);this.disposed=false;this.port.onmessage=({data})=>{if(data.type==='scan')this.synth.scan(data);else if(data.type==='lock')this.synth.lock();else if(data.type==='stop')this.synth.stop();else if(data.type==='dispose')this.disposed=true;};}
  process(_input,outputs){if(this.disposed)return false;const out=outputs[0];if(!out?.[0])return true;this.synth.process(out[0]);for(let i=1;i<out.length;i++)out[i].set(out[0]);return true;}
 }
 registerProcessor('everwild-radio-receiver',RadioReceiver);
}
