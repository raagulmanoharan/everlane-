import Alea from 'alea';
const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
export const SOUND_SPEED=343;
export const MIN_STORM_GAP=28;
export function rainfall(weather={}) {return Number.isFinite(weather.rainIntensity)?clamp(weather.rainIntensity):weather.seasonIndex===3?0:clamp(((weather.weatherAmount||0)-.42)/.5);}
const defaultFlash=[{offset:0,attack:.018,decay:.1,gain:1.5}];
export function flashEnvelope(age,energy=1,pulses=defaultFlash){
 if(age<0||age>.9)return 0;
 const pulse=(t,attack,decay)=>t<0?0:(1-Math.exp(-t/attack))*Math.exp(-t/decay);
 let light=0;for(const p of pulses)light+=pulse(age-p.offset,p.attack,p.decay)*p.gain;
 return energy*clamp(light);
}
/** Session entropy varies storms without changing deterministic terrain generation. */
export function createStorm(seed,{sessionSeed=globalThis.crypto?.randomUUID?.()??`${Date.now()}-${Math.random()}`}={}){
 const random=Alea('everwild-storm-v3',String(seed),String(sessionSeed));
 const nextInterval=()=>MIN_STORM_GAP+random()*48;
 let event=null,serial=0,charge=0,lastTime=null,lastStrike=-Infinity,threshold=nextInterval();
 function strike(time,position,{distance,angle,energy,cloudOnly}={}){
  const range=distance??(random()<.25?500+random()*400:900+random()*1100),bearing=angle??random()*Math.PI*2;
  const x=position.x+Math.sin(bearing)*range,z=position.z+Math.cos(bearing)*range;
  const count=random()<.75?1:random()<.8?2:3,pulses=[];let offset=0;
  for(let i=0;i<count;i++){
   pulses.push(Object.freeze({offset,attack:.012+random()*.023,decay:.07+random()*.07,gain:i?(.18+random()*.48):(1.4+random()*.3)}));
   offset+=.12+random()*.15;
  }
  event=Object.freeze({id:`storm:${++serial}`,time,x,y:position.y+430,z,distance:Math.hypot(range,180),energy:energy??(.55+random()*.3),cloudOnly:cloudOnly??(random()<.35),seed:Math.floor(random()*4294967295),pulses:Object.freeze(pulses)});
  lastStrike=time;charge=0;threshold=nextInterval();return event;
 }
 return{
  update(dt,weather,position){const time=weather.elapsed||0;
   if(lastTime!==null&&(time<lastTime||time-lastTime>2)){event=null;charge=0;lastStrike=time;threshold=nextInterval();}
   lastTime=time;
   const rain=rainfall(weather),strength=rain*clamp(((weather.cloudCover??.8)-.82)/.16);
   if(rain>.42&&strength>.35)charge+=clamp(dt,0,.1)*(.45+strength*.55);
   else charge=Math.max(0,charge-Math.max(0,dt));
   if(charge>=threshold&&time-lastStrike>=MIN_STORM_GAP)strike(time,position);
   return this.state(time);
  },
  state(time=lastTime||0){const age=event?time-event.time:Infinity;return{flash:event?flashEnvelope(age,event.energy,event.pulses):0,event:age<32?event:null};},
  strike,
 };
}
