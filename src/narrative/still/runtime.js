import {createPassenger} from '../passenger.js';
import {createShore} from '../v7/shore.js';
import {createRoadSampler} from '../v7-road.js';
import {windowPane} from '../window.js';
import {createStillShot} from './shot.js';
import {active,CHECKOUT,curtain,DAWN,effects,END,endTitle,OPENING,fresh,insert,lines,observe,pane,pose,read,sceneAt,weather} from './director.js';
import '../v7/hour.css';

export async function createStill(options){
  const {app,car,physics,knowledge,places,environment,cockpit,sound,storage,qa}=options;
  const key='elsewhere.main-session.v1'+(qa?'.qa':'');
  let stored;
  try{stored=read(storage?.getItem(key));}catch{}
  const s=stored||fresh(),frame={};
  const road=createRoadSampler(options),house=createStillShot(options),shore=createShore(options);
  const rider=createPassenger({...options,mirrors:cockpit.mirrors});
  const offer={id:'teacher',site:places.site('narrows'),resume:true};
  const glass=windowPane(cockpit.cabin.getObjectByName('Weather_Glass')?.geometry);
  if(s.elapsed<DAWN)await rider.ready(offer);
  knowledge.setStory(s);places.setStory({variants:{house:true}});
  environment.storyClimate=target=>{
    if(s.elapsed>=DAWN)return;
    const {rain,summer,day}=weather(s.elapsed);
    target.weatherAmount=.22+.57*rain-.13*summer;
    target.cloudCover=.78+.17*rain-.24*summer;
    target.mist=.42+.14*rain-.22*summer;
    target.wind=.21+.12*rain;
    target.warmth=.06+.14*summer;
    return 7+day;
  };
  const overlay=document.createElement('div');
  overlay.className='hour';
  overlay.innerHTML='<div class="hour-night"></div><div class="recollection-title" hidden>Elsewhere</div><div class="hour-end" style="bottom:48%" hidden>The Long Way Home</div>';
  const [veil,title,closing]=overlay.children;
  app.append(overlay);
  let list=lines(s),playing,scheduledThrough,wipers,ducking=false,shot=null,blurred=false,suspended=false,saveIn=0,parked=0;
  function save(){
    if(!s.elapsed)return;
    try{storage?.setItem(key,JSON.stringify(s));}catch{}
    saveIn=4;
  }
  function interrupt(){
    if(suspended)return;
    suspended=true;playing=null;scheduledThrough=undefined;parked=0;
    sound.stop();road.interrupt();places.interrupt();rider.interrupt();
  }
  function blur(){blurred=true;interrupt();save();}
  function focus(){blurred=false;}
  function leave(e){
    save();interrupt();
    if(e.persisted)return;
    window.removeEventListener('blur',blur);
    window.removeEventListener('focus',focus);
    window.removeEventListener('pagehide',leave);
    house.dispose();shore.dispose();rider.dispose();places.dispose();sound.dispose();overlay.remove();
  }
  window.addEventListener('blur',blur);
  window.addEventListener('focus',focus);
  window.addEventListener('pagehide',leave);
  function stage(t){
    const previous=shot;
    shot=sceneAt(t);
    if(shot&&!previous){
      options.setView('cockpit');
      if(shot.kind==='inside'||shot.kind==='facility')void sound.prepareBoarding('driver');
      if(t>=CHECKOUT){options.parkHere(false);cockpit.radio.off();}
    }
    if(previous?.kind==='coast'&&shot?.kind!=='coast')shore.dispose();
    if(shot?.kind==='coast')shore.update(shot,shot.local);
    else if(shot||previous)cockpit.glazing.recollect(shot?.57*(1-shot.vanish):0);
    if(!shot&&previous){
      if(previous.stationary)sound.releaseBoarding();
      if(t>=DAWN){options.parkHere(true);rider.reset();}
      options.setView(s.camera);options.releaseShot(t<DAWN);
    }
    // The room has no weather. Let the existing crank finish one return
    // stroke and restore the driver's setting when the county comes back.
    if(shot?.stationary&&(shot.motor===0||shot.vanish>.5)&&wipers===undefined){
      wipers=cockpit.glazing.wiperMode;
      cockpit.glazing.setWiperMode('Off');
    }else if(!shot&&wipers!==undefined){
      cockpit.glazing.setWiperMode(wipers);
      wipers=undefined;
    }
    if(shot||previous)cockpit.reachKey(shot?.key||0);
    glass?.(.116*pane(t));
  }
  function present(t,dt,line,next){
    if(playing&&!line)sound.finishPhrase();
    sound.update(dt);
    if(playing?.id!==line?.id){
      // The caption can outlast the voice. The scheduled buffer and the
      // passenger's mouth both stop at the original recorded length.
      if(line)sound.say({...line,seconds:line.captionSeconds},'dialogue',t-line.at);
      playing=line;
    }
    if(next&&next.at-t<6){
      sound.prepare(next,'dialogue');
      if(next.at-t<=2.5)sound.schedule(next,next.at-t);
    }
    const quiet=!!line||!!next&&next.at-t<1||!!shot;
    if(quiet!==ducking){ducking=quiet;options.duck(quiet);}
    const room=shot?.kind==='facility'?shot.vanish:0;
    sound.fade((1-room)*(quiet?.54:1),(shot?.motor??1)*(quiet?.48:1),1);
    sound.mix({speed:shot?.kph??Math.abs(frame.speed)*3.6,rain:frame.rain,window:pane(t),decline:shot?.stationary?1:0});
    sound.room(room*.39);
    title.hidden=!(t>=24&&t<29);
    const lettering=endTitle(t);
    closing.hidden=lettering===0;
    if(lettering)closing.style.opacity=String(lettering);
    const fade=shot?.black??curtain(t);
    veil.style.opacity=String(fade);
    veil.toggleAttribute('data-film',!!shot||fade>0);
    app.classList.toggle('quiet-view',quiet||fade>0);
  }
  function update(dt,position,speed,climate,mode,controls,enabled,transitioning,engineOn,hit,input,elapsed=dt){
    if(!enabled||document.hidden||blurred){interrupt();return;}
    const before=s.elapsed;
    let seconds=suspended?0:Math.min(2,Math.max(elapsed,0));
    if(seconds>.25){
      const next=active(list,before).next;
      if(next&&before+seconds>next.at+.25)seconds=next.at-before;
    }
    suspended=false;
    if(before===END){
      // Free driving can continue for hours. Do not queue another title or
      // bring Clara back when restoring a completed drive.
      if(s.camera!==mode){s.camera=mode;save();}
      return;
    }
    if(!shot&&(!stored||before>0))s.camera=mode;
    if(before<CHECKOUT&&before+seconds>=CHECKOUT)options.bookmark();
    const t=s.elapsed=Math.min(END,before+seconds),old=shot;
    stage(t);
    const {x,y,z,w}=car.quaternion,heading=Math.atan2(2*(x*z+w*y),1-2*(x*x+y*y));
    const grounded=physics.vehicle.hasGroundContact();
    const danger=!grounded||hit||transitioning;
    Object.assign(frame,{dt,seconds,position,speed,heading,mode,controls,active:true,transitioning,engineOn,grounded,
      collision:hit,hazard:danger,unsafe:danger,climate,weather:climate.weather,daylight:climate.daylight,
      rain:climate.rainIntensity,wetness:climate.wetness,storyTime:t,offer,presence:1,canCross:false});
    frame.places=places.update(frame);
    if(!shot&&!curtain(t)&&!danger&&seconds>0){
      parked=Math.abs(speed)<.15&&!engineOn?parked+Math.min(seconds,.25):0;
      const event=observe(s,{...road.sample(frame),position,where:frame.places,parked:parked>8,moving:Math.abs(speed)>.8});
      if(event)list=insert(s,list,event);
    }
    const {line,next}=active(list,t);
    present(t,seconds,line,next);
    if(t<DAWN)rider.update(Object.assign(frame,pose(t,line)));
    // The three pulses of each ring and the receding footsteps must not
    // collapse to one hit on a slow frame. Interrupt cancels queued sources.
    const from=scheduledThrough??before;
    scheduledThrough=t+1.15;
    for(const [at,id,level] of effects){
      if(at<=from||at>scheduledThrough)continue;
      const pan=['lid','window','phone','record'].includes(id)?undefined:.31;
      sound.fx(id,level,pan,Math.max(0,at-t));
    }
    if((saveIn-=seconds)<=0||!!old!==!!shot||t===END)save();
  }
  return {update,save,interrupt,
    skip(){if(s.elapsed<OPENING){s.elapsed=OPENING;save();}},
    get coastal(){return shot;},
    renderShore(draw){return shot.kind==='coast'?shore.render(draw):house.render(draw,shot);},
    get ducking(){return ducking;},get camera(){return stored?s.camera:null;},
    get locked(){return !!shot||s.elapsed===0||curtain(s.elapsed)>0;},get elapsed(){return s.elapsed;},
    get phase(){return s.elapsed===END?'continued':shot?'film':'drive';},
    get riderPhase(){return rider.status.phase;},canReplay:false,
    qa:__STORY_QA__&&qa?{
      inspect:()=>structuredClone(s),context:()=>({sound:sound.state,where:frame.places,rider:rider.status,shot}),
      seek(t){
        interrupt();s.elapsed=Math.min(END,Math.max(0,t));s.seen={};s.roads=[];list=lines(s);
      }
    }:undefined
  };
}
