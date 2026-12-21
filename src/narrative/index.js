import {boardingShot} from './boarding-shot.js';
import {createDirector} from './director.js';
import {createPassenger} from './passenger.js';
import {createVariants} from './variants.js';
import {createWindowMemory} from './window.js';
import {rememberedAir} from './return.js';
import {createEnding} from './ending.js';

// The host samples the car once. No second update loop and no new renderer.
export async function createNarrative(options){
  const {flags,app,places,physics,cockpit,car,sound,environment,storage,qa,knowledge}=options;
  const passenger=flags.passenger?createPassenger({...options,mirrors:cockpit.mirrors}):null;
  const memory=flags.memory?createWindowMemory(options):null;
  const ending=flags.ending?createEnding(options):null;
  const variants=flags.variants?createVariants(options):null;
  function onEvent(type,data){
    if(type==='window')return memory?.play(data) ?? false;
    if(type==='restart'){places.interrupt?.();ending?.restore();}
    if(type==='credits'){
      if(data?.paneOffset!=null)memory?.play({physical:true,final:true,offset:data.paneOffset});
      ending?.titles(data?.offset);
    }
  }
  const previewOffer=passenger&&options.previewSite?{id:'photographer',site:options.previewSite}:null;
  const director=createDirector({flags,sound,passenger,storage,qa,knowledge,onEvent,previewOffer});
  options.lab?.prepare(director.qa);
  const initial=options.lab?director.qa.inspect().offer:director.resumeOffer??previewOffer;
  if(initial)await passenger?.ready(initial);

  let impactHold=0,hidden=false,locked=false,blurred=false;
  const frame={};
  function interrupt(){
    if(hidden)return;
    director.interrupt();
    passenger?.interrupt();
    variants?.interrupt();
    places.interrupt?.();
    hidden=true;
  }
  function blur(){blurred=true;interrupt();director.save();}
  function focus(){blurred=false;}
  function save(){director.save();}
  function leave(e){
    save();
    if(e.persisted){interrupt();return;}
    window.removeEventListener('blur',blur);
    window.removeEventListener('focus',focus);
    window.removeEventListener('pagehide',leave);
    director.dispose();passenger?.dispose();memory?.dispose();ending?.dispose();
    variants?.dispose?.();places.dispose?.();sound.dispose();
  }
  window.addEventListener('blur',blur);
  window.addEventListener('focus',focus);
  window.addEventListener('pagehide',leave);
  function update(dt,position,speed,weather,mode,controls,active,transitioning,engineOn,impact,input,elapsed=dt){
    active=active&&!document.hidden&&!blurred;
    if(!active){
      if(!hidden)interrupt();
      return;
    }
    hidden=false;
    const {x,y,z,w}=car.quaternion;
    const heading=Math.atan2(2*(x*z+w*y),1-2*(x*x+y*y));
    const grounded=physics.vehicle.hasGroundContact();
    impactHold=impact?3:Math.max(0,impactHold-dt);
    const collision=impactHold>0;
    const steering=Math.abs(physics.drivetrain.handling?.steer||0);
    const driving=controls.has('gas')||controls.has('reverse');
    const hazard=collision||!grounded||Math.abs(speed)>4&&steering>.15;
    Object.assign(frame,{dt,elapsed,position,speed,heading,mode,active,paused:false,grounded,transitioning,
      engineOn,collision,hazard,unsafe:collision||!grounded,input,driving,
      climate:weather,weather:weather.weather,daylight:weather.daylight,wetness:weather.wetness,rain:weather.rainIntensity});
    frame.places=places.update(frame);
    sound.update(dt);
    director.update(frame);
    const state=director.state;
    if(!variants)sound.setSignal(state.reversed||state.phase==='disconnection'?0:frame.places.signal);
    const decline=flags.ending?state.decline:0;
    if(memory)memory.update(frame,passenger&&passenger.status.phase!=='idle',decline);
    else sound.mix({window:0,sea:0,speed:Math.abs(speed)*3.6,rain:frame.rain,decline});
    variants?.update(frame,state,director.witness);
    if(ending){
      environment.recollectionAir=rememberedAir(state,position);
      environment.recollectionMist=Math.max(0,decline-.58)*.012;
      cockpit.caretaker.setDecline(decline);
      ending.update(frame,state);
      if(locked!==ending.locked){
        locked=ending.locked;app.classList.toggle('disconnected',locked);
      }
    }
  }
  return {update,interrupt,save,
    get phase(){return director.state.phase;},
    get roadsideHint(){return hidden?null:director.roadsideHint;},
    get pickup(){const status=passenger?.status;return boardingShot(status)?status:null;},
    get riderPhase(){return passenger?.status.phase??'idle';},
    get locked(){return locked;},
    get canTurn(){return ending?.ready;},
    get canReplay(){
      return !locked&&!director.state.sequence&&!director.state.finale&&(!passenger||passenger.status.phase==='idle');
    },
    restart(){director.restart();},
    qa:qa?{
      ...director.qa,
      sites:()=>[...places.sites.values()],
      context:()=>({variants:variants?.state,sound:sound.state,where:frame.places,rider:passenger?.status,window:memory?.state,ending:ending?.state}),
      reset(){
        places.interrupt?.();
        passenger?.reset();director.qa.reset();ending?.reset();memory?.reset();sound.stop();
        impactHold=0;locked=false;app.classList.remove('disconnected');
      },
    }:undefined
  };
}
