// Original procedural weather DSP. Shared by the AudioWorklet and offline tests.
// No recordings or per-block allocations. Each channel owns two roof modes.
const TAU=Math.PI*2;
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
class Noise {
 constructor(seed){this.seed=(seed>>>0)||1;}
 next(){let x=this.seed;x^=x<<13;x^=x>>>17;x^=x<<5;this.seed=x>>>0;return this.seed/4294967296;}
}
class BandPass {
 constructor(rate,hz,q){const w=TAU*hz/rate,alpha=Math.sin(w)/(2*q),a0=1+alpha;this.b=alpha/a0;this.a1=-2*Math.cos(w)/a0;this.a2=(1-alpha)/a0;this.x1=this.x2=this.y1=this.y2=0;}
 sample(x){const y=this.b*(x-this.x2)-this.a1*this.y1-this.a2*this.y2;this.x2=this.x1;this.x1=x;this.y2=this.y1;this.y1=y;return y;}
}
const channel=(rate,seed)=>({noise:new Noise(seed),windNoise:new Noise(seed^0x51a703),drops:new Noise(seed^0x712eb9),dropEnergy:0,dropBody:0,roof:new BandPass(rate,385,6.4),glass:new BandPass(rate,1380,4.6),windLow:0,windBody:0,sub:0,rainLow:0,rainSoft:0,rainBass:0,canopy:0,cabin:0,dcIn:0,dcOut:0,rainBand:new BandPass(rate,700,.6)});
export class WeatherSynth {
 constructor(rate=48000,seed=1){
  this.rate=rate;this.frame=0;this.random=new Noise(seed);this.channels=[channel(rate,seed^0x61732),channel(rate,seed^0x31ef91)];
  this.target={wind:.25,rain:0,inside:1,canopy:.3,gloom:.5,shelter:0,door:0,front:0};this.mix={...this.target,wind:0,gloom:0};
  this.gust=.5;this.gustTarget=.5;this.gustWait=0;this.swell=.5;this.swellTarget=.5;this.swellWait=0;
  this.voices=Array.from({length:4},()=>({active:false,segments:new Float64Array(12),noise:new Noise(1),low:0,body:0,soft:0}));
  this.coeff={wind:1-Math.exp(-TAU*100/rate),sub:1-Math.exp(-TAU*24/rate),rainLow:1-Math.exp(-TAU*2200/rate),rainBass:1-Math.exp(-TAU*180/rate),canopy:1-Math.exp(-TAU*300/rate),cabin:1-Math.exp(-TAU*800/rate),dc:Math.exp(-TAU*22/rate)};
  this.thunderCount=0;this.disposed=false;
  this.dropDecay=Math.exp(-1/(rate*.042));this.dropSmooth=1-Math.exp(-1/(rate*.008));
 }
 set(values){for(const k in this.target)if(Number.isFinite(values[k]))this.target[k]=clamp(values[k]);}
 thunder(event){
  const v=this.voices.find(v=>!v.active);if(!v)return false;
  const r=new Noise(event.seed||1),distance=clamp(event.distance||1000,150,6000);
  v.active=true;v.id=event.id;v.start=Math.round((event.when??this.frame/this.rate)*this.rate);v.duration=5+distance/1100+r.next()*4;
  v.strength=(event.energy??.8)*(.14/(1+distance/1800));v.pan=clamp(event.pan||0,-1,1);v.low=v.body=v.soft=0;v.noise.seed=event.seed||1;
  v.bodyCoeff=1-Math.exp(-TAU*(65+r.next()*85)/this.rate);v.subCoeff=1-Math.exp(-TAU*(20+r.next()*18)/this.rate);
  v.segmentCount=2+Math.floor(r.next()*3);v.attack=.32+r.next()*.38;
  for(let i=0;i<v.segmentCount;i++){v.segments[i*3]=i===0?0:(i*.55+r.next()*1.8);v.segments[i*3+1]=(i===0?1:.3+r.next()*.4);v.segments[i*3+2]=.7+r.next()*1.9+distance/2400;}
  this.thunderCount++;return true;
 }
 pan(id,value){const v=this.voices.find(v=>v.active&&v.id===id);if(v)v.pan=clamp(value,-1,1);}
 process(left,right){
  if(this.disposed){left.fill(0);right.fill(0);return;}
  const rate=this.rate,n=left.length,dt=n/rate,m=this.mix,c=this.coeff;
  // A portal passes much faster than a weather front.
  const rainTime=(this.target.shelter>0||m.shelter>.05) ? .22 : 1.4;
  for(const k in m){
   const seconds=k==='inside' ? .18 : k==='rain' ? rainTime : k==='door' ? .055 : .8;
   m[k]+=(this.target[k]-m[k])*(1-Math.exp(-dt/seconds));
  }
  this.gustWait-=dt;if(this.gustWait<=0){this.gustTarget=.15+this.random.next()*.85;this.gustWait=2.3+this.random.next()*5.2;}
  this.swellWait-=dt;if(this.swellWait<=0){this.swellTarget=this.random.next();this.swellWait=8+this.random.next()*14;}
  this.gust+=(this.gustTarget-this.gust)*(1-Math.exp(-dt/1.8));this.swell+=(this.swellTarget-this.swell)*(1-Math.exp(-dt/5));
  const gust=.42+this.gust*.8,wind=m.wind*gust,wet=m.rain,inside=m.inside;
  // Let the same exterior drops through the open left door. Never add a
  // second wash to the outside camera or pan the rest of the atmosphere.
  const nearDoor=.39*m.door*inside,farDoor=.10*m.door*inside;
  const lowGain=(.004+wind*.028+m.front*.006)*(1-m.shelter*.55),leafGain=.0021*wind*m.canopy;
  const rainGain=.065*Math.pow(wet,.82),voidGain=.006*m.gloom*(.25+this.swell*.75);
  for(let i=0;i<n;i++){
   let thunderL=0,thunderR=0;
   for(let j=0;j<4;j++){
    const v=this.voices[j];if(!v.active)continue;const t=(this.frame+i-v.start)/rate;if(t<0)continue;if(t>v.duration){v.active=false;continue;}
    let envelope=0;for(let k=0;k<v.segmentCount;k++){const age=t-v.segments[k*3];if(age>=0)envelope+=v.segments[k*3+1]*(1-Math.exp(-age/v.attack))*Math.exp(-age/v.segments[k*3+2]);}
    const noise=v.noise.next()*2-1;v.body+=v.bodyCoeff*(noise-v.body);v.soft+=v.bodyCoeff*(v.body-v.soft);v.low+=v.subCoeff*(v.soft-v.low);
    // A slowly swelling, twice-filtered roll. No sharp crack or high-band burst.
    const tail=clamp((v.duration-t)/1.5);
    const sample=(v.soft-v.low)*4.5*envelope*v.strength*tail;
    thunderL+=sample*Math.sqrt((1-v.pan)*.5);thunderR+=sample*Math.sqrt((1+v.pan)*.5);
   }
   for(let ch=0;ch<2;ch++){
    const s=this.channels[ch],noise=s.noise.next()*2-1,windNoise=s.windNoise.next()*2-1;
    s.windLow+=c.wind*(windNoise-s.windLow);s.windBody+=c.wind*(s.windLow-s.windBody);s.sub+=c.sub*(s.windBody-s.sub);
    s.canopy+=c.canopy*(s.windBody-s.canopy);
    const rumble=(s.windBody-s.sub)*4.5,rustle=s.windBody-s.canopy;
    // Normal play streams the recorded rain. Skip the drop, glass, roof
    // and rain filters when the fallback is silent.
    let wash=0,cabinRain=0;
    if(wet>1e-6){
      s.rainLow+=c.rainLow*(noise-s.rainLow);
      s.rainSoft+=c.rainLow*(s.rainLow-s.rainSoft);
      s.rainBass+=c.rainBass*(s.rainSoft-s.rainBass);
      // Gentle mid-band rain, with the brittle white-noise top rolled away.
      // Sparse soft water contacts under the continuous rain bed. A Poisson
      // process gives each channel fresh timing, with an 8 ms rounded attack and
      // 42 ms tail rather than a repeating sample or a sharp metallic tick.
      let strike=0;
      if(s.drops.next()<(3+wet*24)/rate){
        const mass=s.drops.next();
        s.dropEnergy=Math.min(1,s.dropEnergy+.2+mass*.65);
        // Rare large drops excite both the roof and windshield. The wet
        // factor also gates the release when entering a sheltered area.
        strike=mass*mass*wet;
      }
      const taps=s.roof.sample(strike)*.064+s.glass.sample(strike)*.034;
      s.dropEnergy*=this.dropDecay;s.dropBody+=(s.dropEnergy-s.dropBody)*this.dropSmooth;
      wash=(s.rainSoft-s.rainBass)*rainGain*(.84+this.gust*.2+s.dropBody*.42);
      cabinRain=s.rainBand.sample(wash)*.18+taps;
    }
    const atmosphere=rumble*(lowGain+voidGain)+rustle*leafGain+(ch===0?thunderL:thunderR);
    s.cabin+=c.cabin*(atmosphere-s.cabin);
    const sample=(atmosphere+wash)*(1-inside)+(s.cabin*.48+cabinRain)*inside+wash*(ch===0?nearDoor:farDoor);
    // Remove inaudible DC/subsonics and softly catch exceptional overlapping peaks.
    const dc=sample-s.dcIn+c.dc*s.dcOut;s.dcIn=sample;s.dcOut=dc;
    (ch===0?left:right)[i]=dc/(1+Math.abs(dc)*.3);
   }
  }
  this.frame+=n;
 }
}
// A single standalone module is copied by Vite; it has no runtime imports.
if(typeof registerProcessor==='function'){
 class WeatherProcessor extends AudioWorkletProcessor {
  constructor(options){super();this.synth=new WeatherSynth(sampleRate,options.processorOptions?.seed||1);this.synth.frame=Math.round(currentTime*sampleRate);this.port.onmessage=({data})=>{if(data.type==='weather')this.synth.set(data.values);else if(data.type==='thunder')this.synth.thunder(data.event);else if(data.type==='pan')this.synth.pan(data.id,data.pan);else if(data.type==='dispose')this.synth.disposed=true;};}
  process(inputs,outputs){if(this.synth.disposed)return false;const channels=outputs[0];if(channels?.length>=2)this.synth.process(channels[0],channels[1]);return true;}
 }
 registerProcessor('everwild-weather',WeatherProcessor);
}
