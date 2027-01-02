// Original contact-driven tyre/foley synthesis. Standalone AudioWorklet module;
// no samples, downloads, allocations or trigonometry inside the sample loop.
const TAU=Math.PI*2;
const clamp=(n,a=0,b=1)=>Number.isFinite(n)?Math.max(a,Math.min(b,n)):a;
export const ROAD_SURFACES=['asphalt','concrete','gravel','dirt','grass','rock','snow'];
// Tyre knocks and small stone ticks sit well below the continuous road bed.
// Keep chassis collisions separate from these frequent contact transients.
const TYRE_IMPACT_GAIN=.06;
class Noise {
  constructor(seed){this.seed=(seed>>>0)||1;}
  next(){let x=this.seed;x^=x<<13;x^=x>>>17;x^=x<<5;this.seed=x>>>0;return this.seed/2147483648-1;}
}
class Band {
  constructor(rate,hz,q){const w=TAU*hz/rate,a=Math.sin(w)/(2*q);this.b=a/(1+a);this.a1=-2*Math.cos(w)/(1+a);this.a2=(1-a)/(1+a);this.x1=this.x2=this.y1=this.y2=0;}
  sample(x){const y=this.b*(x-this.x2)-this.a1*this.y1-this.a2*this.y2;this.x2=this.x1;this.x1=x;this.y2=this.y1;this.y1=y;return y;}
}
const channel=(rate,seed)=>({noise:new Noise(seed),low:0,mid:0,high:0,sub:0,grain:0,grainBody:0,patch:0,cabin:0,dcIn:0,dcOut:0,
  tyre:new Band(rate,115,.65),rustle:new Band(rate,1050,.65),slip:new Band(rate,920,3.2),metal:new Band(rate,1580,5),grind:new Band(rate,310,.8),
  flex:new Band(rate,280,2.3),airLow:new Band(rate,70,.55),airHigh:new Band(rate,760,.65)});

export class RoadSynth {
  constructor(rate=48000,seed=1){
    this.rate=rate;this.frame=0;this.random=new Noise(seed);this.disposed=false;this.impactCount=0;
    this.target={speed:0,airflow:0,flex:0,slip:0,wet:0,inside:1,scrape:0,metal:0,pan:0,...Object.fromEntries(ROAD_SURFACES.map(s=>[s,0]))};
    this.mix={...this.target};this.steps={...this.target};this.keys=Object.keys(this.target);this.channels=[channel(rate,seed^731),channel(rate,seed^83717)];
    this.voices=Array.from({length:6},()=>({active:false,foley:false,age:0,noise:new Noise(seed),modes:new Float64Array(20),low:0}));
    this.coeff={sub:1-Math.exp(-TAU*28/rate),patch:1-Math.exp(-TAU*7/rate),dc:Math.exp(-TAU*24/rate),grain:Math.exp(-1/(rate*.009)),grainBody:Math.exp(-1/(rate*.035))};
  }
  set(values={}){for(const key in this.target)if(Number.isFinite(values[key]))this.target[key]=clamp(values[key],key==='pan'?-1:0,key==='speed'?45:key==='scrape'?25:1);}
  reset(){for(const v of this.voices)v.active=false;for(const k in this.target)if(k!=='inside')this.target[k]=0;}
  foley(event={}){
    // Share the six existing contact voices, reserving four for true impacts.
    if(this.voices.filter(v=>v.active&&v.foley).length>=2)return false;
    return this.impact({...event,kind:'suspension',material:event.kind==='landing'?'dirt':'wood'});
  }
  impact(event={}){
    const strength=clamp(event.strength);if(strength<.025)return false;
    const v=this.voices.find(v=>!v.active);if(!v)return false;
    const foley=event.kind==='suspension',metal=event.material==='metal',rock=event.material==='rock',wood=event.material==='wood',soft=['grass','dirt','snow'].includes(event.material);
    const frequencies=metal?[83,430,1037,1861]:rock?[72,187,473,810]:wood?[85,216,510,1110]:[65,152,337,697];
    const tails=metal?[.10,.33,.22,.12]:rock?[.10,.055,.045,.025]:wood?[.13,.11,.07,.035]:[.13,.07,.04,.022];
    const gains=metal?[.50,.22,.13,.08]:[.66,.24,.12,.06];
    const detune=1+this.random.next()*.09;
    for(let i=0;i<4;i++){
      const offset=i*5,r=Math.exp(-1/(this.rate*tails[i]*(soft?.45:1))),w=TAU*frequencies[i]*detune*(soft?.7:1)/this.rate;
      v.modes[offset]=2*r*Math.cos(w);v.modes[offset+1]=-r*r;v.modes[offset+2]=Math.sin(w)*gains[i];v.modes[offset+3]=0;v.modes[offset+4]=gains[i];
    }
    v.active=true;v.foley=foley;v.age=0;v.length=Math.round(this.rate*(metal?1.9:foley?.45:.8));v.strength=strength*(.28+this.random.next()*.025)*(soft?.45:1)*(foley?.055:event.kind==='tyre'?TYRE_IMPACT_GAIN:1);v.pan=clamp(event.pan??0,-.9,.9);v.left=Math.sqrt((1-v.pan)*.5);v.right=Math.sqrt((1+v.pan)*.5);v.low=0;v.noise.seed=(this.random.seed^0x18731)>>>0;this.impactCount++;return true;
  }
  process(left,right){
    if(this.disposed){left.fill(0);right.fill(0);return;}
    const n=left.length,dt=n/this.rate,m=this.mix,c=this.coeff;
    // Interpolate every sample, including material changes and sudden stops.
    const steps=this.steps;for(const key of this.keys)steps[key]=(this.target[key]-m[key])*(1-Math.exp(-dt/(key==='scrape'?.06:.11)))/n;
    const speed=(m.speed+this.target.speed)*.5;
    const low=1-Math.exp(-TAU*(150+speed*4)/this.rate),mid=1-Math.exp(-TAU*(750+speed*22)/this.rate),high=1-Math.exp(-TAU*3300/this.rate);
    const cabin=1-Math.exp(-TAU*950/this.rate),noiseScale=Math.sqrt(this.rate/48000);
    for(let i=0;i<n;i++){
      // Keep full-rate ramps. Indexed property lookups here used to run
      // 768,000 times per second on the audio thread at 48 kHz.
      m.speed+=steps.speed; m.airflow+=steps.airflow; m.flex+=steps.flex;
      m.slip+=steps.slip; m.wet+=steps.wet; m.inside+=steps.inside;
      m.scrape+=steps.scrape; m.metal+=steps.metal; m.pan+=steps.pan;
      m.asphalt+=steps.asphalt; m.concrete+=steps.concrete;
      m.gravel+=steps.gravel; m.dirt+=steps.dirt; m.grass+=steps.grass;
      m.rock+=steps.rock; m.snow+=steps.snow;
      const motion=clamp((m.speed-.12)/22),roll=Math.sqrt(motion),hard=m.asphalt+m.concrete,loose=m.gravel+m.rock*.65;
      let impactL=0,impactR=0;
      for(let j=0;j<6;j++){
        const v=this.voices[j];if(!v.active)continue;
        let tone=0;for(let k=0;k<4;k++){const o=k*5,next=v.modes[o]*v.modes[o+2]+v.modes[o+1]*v.modes[o+3];v.modes[o+3]=v.modes[o+2];v.modes[o+2]=next;tone+=next;}
        const t=v.age/this.rate,noise=v.noise.next();v.low+=(noise-v.low)*high;
        // Short irregular crush plus damped panel resonances, never a stock bang.
        const attack=Math.min(1,t/(v.foley?.008:.002)),sample=(tone+v.low*Math.exp(-t*105)*.55)*v.strength*attack*(v.foley?.35+.65*m.inside:1);
        impactL+=sample*v.left;impactR+=sample*v.right;if(++v.age>=v.length)v.active=false;
      }
      for(let ch=0;ch<2;ch++){
        const s=this.channels[ch],noise=s.noise.next()*noiseScale;
        s.low+=(noise-s.low)*low;s.mid+=(noise-s.mid)*mid;s.high+=(noise-s.high)*high;s.sub+=(s.low-s.sub)*c.sub;s.patch+=(noise-s.patch)*c.patch;
        // Small irregular stone/soil contacts have a distance-driven arrival rate.
        const looseRate=(loose*19+m.dirt*8+m.grass*3+m.snow*9)*m.speed;
        if((s.noise.next()+1)*.5<looseRate/this.rate){const hit=(s.noise.next()+1)*.5;s.grain+=hit*.12;s.grainBody+=hit*.07;}
        s.grain*=c.grain;s.grainBody*=c.grainBody;
        const body=s.tyre.sample((s.low-s.sub)*3.5),rustle=s.rustle.sample(s.high-s.mid);
        const patch=clamp(.8+s.patch*7,.4,1.5);
        const rolling=roll*(body*(hard*.105+loose*.12+m.dirt*.14+m.grass*.105+m.snow*.09)
          +(s.mid-s.low)*(m.asphalt*.035+m.concrete*.05+loose*.055+m.dirt*.018+m.grass*.014+m.snow*.022)
          +rustle*(m.grass*.17+m.snow*.09)*patch
          +(s.grain*(s.high-s.low)+s.grainBody*body)*(.22+loose*.20)*TYRE_IMPACT_GAIN);
        const scrub=s.slip.sample(noise)*m.slip*roll*(hard*.045+loose*.012);
        const spray=(s.high-s.mid)*m.wet*roll*(hard*.035+loose*.014);
        const scrapeNoise=s.grind.sample(noise)*.065+s.metal.sample(noise)*m.metal*.045;
        const scrape=scrapeNoise*Math.sqrt(clamp(m.scrape/15))*Math.sqrt((1+(ch?1:-1)*m.pan)*.5);
        // Low body strain follows suspension travel, not a repeating rattle.
        // Airflow remains present in flight and grows with chassis speed.
        const strain=s.flex.sample(s.mid-s.low)*m.flex*.035*(.35+.65*m.inside)*patch;
        const airflow=(s.airLow.sample(noise)*.10*patch+s.airHigh.sample(noise)*.026)*m.airflow;
        const raw=rolling+scrub+spray+scrape+strain+airflow+(ch?impactR:impactL);
        s.cabin+=(raw-s.cabin)*cabin;
        const sample=raw*(1-m.inside)+s.cabin*.65*m.inside;
        const dc=sample-s.dcIn+c.dc*s.dcOut;s.dcIn=sample;s.dcOut=dc;
        (ch?right:left)[i]=Math.tanh(dc*1.15)*.8;
      }
    }
    this.frame+=n;
  }
}
if(typeof registerProcessor==='function'){
  class RoadProcessor extends AudioWorkletProcessor {
    constructor(options){super();this.synth=new RoadSynth(sampleRate,options.processorOptions?.seed);this.lastMessage=currentTime;this.port.onmessage=({data})=>{
      this.lastMessage=currentTime;if(data.type==='surface')this.synth.set(data.values);else if(data.type==='impact')this.synth.impact(data.event);else if(data.type==='foley')this.synth.foley(data.event);else if(data.type==='reset')this.synth.reset();else if(data.type==='dispose')this.synth.disposed=true;
    };}
    process(inputs,outputs){if(this.synth.disposed)return false;if(currentTime-this.lastMessage>.6)this.synth.reset();const channels=outputs[0];if(channels?.length>=2)this.synth.process(channels[0],channels[1]);return true;}
  }
  registerProcessor('everwild-road',RoadProcessor);
}
