import Alea from 'alea';

const clamp=n=>Math.min(1,Math.max(0,n));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};

/** A storm approach, not another repeating weather oscillator. The short gate
 * postpones new rain while the gust arrives; existing rain/snow is never stopped. */
export function createGustFront(seed){
  const random=Alea('everwild-gust-front-v1',String(seed));
  const state={active:false,id:0,age:0,duration:0,intensity:0,dust:0,mist:0,rainGate:1};
  let armed=true,dryTime=0,cooldown=0,cancelled=false,energy=0,phase=0;
  return {get state(){return state;},
    reset(wet=false){state.active=false;state.intensity=state.dust=state.mist=0;state.rainGate=1;state.age=0;armed=!wet;dryTime=0;cooldown=0;},
    update(dt,{weather=0,target=0,rain=0,snow=0,wetness=0}={}){
      dt=Number.isFinite(dt)?Math.max(0,Math.min(.1,dt)):0;
      cooldown=Math.max(0,cooldown-dt);
      dryTime=weather<.34&&rain<.015?dryTime+dt:0;
      if(dryTime>24&&cooldown===0)armed=true;
      if(dt>0&&!state.active&&armed&&target>.55&&weather>.32&&weather<.50&&rain<.02&&snow<.15){
        armed=false;
        // Some fronts pass gently. A rejected episode stays latched until dry.
        if(random()<.78){state.active=true;state.id++;state.age=0;state.duration=22+random()*16;energy=.68+random()*.27;phase=random()*6.28;cancelled=false;}
      }
      if(state.active){
        state.age+=dt;
        if(target<.40||snow>.35)cancelled=true;
        const attack=smooth(0,8,state.age),release=1-smooth(state.duration-2,state.duration+14,state.age);
        const swell=.86+.14*Math.sin(state.age*.32+phase);
        const desired=cancelled?0:energy*attack*release*swell;
        state.intensity+=(desired-state.intensity)*(1-Math.exp(-dt/2));
        state.rainGate=cancelled?1:smooth(state.duration-6,state.duration+2,state.age);
        if((state.age>state.duration+16||cancelled)&&state.intensity<.001){state.active=false;state.intensity=0;state.rainGate=1;cooldown=180+random()*180;}
      }else{state.intensity=0;state.rainGate=1;}
      const dry=1-smooth(.20,.65,wetness),wash=1-smooth(.015,.12,rain);
      state.dust=state.intensity*dry*wash*(1-smooth(.05,.25,snow));
      // Damp places get thin drifting air; established rain removes the event.
      state.mist=state.intensity*(1-dry)*(.4+.6*wetness)*(1-smooth(.18,.55,rain));
      return state;
    },
  };
}
