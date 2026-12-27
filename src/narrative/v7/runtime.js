import {createShore} from './shore.js';
import {minute} from './minute.js';
import {createPicture} from './picture.js';
import {createDish} from './dish.js';
import {createLifts} from './riders.js';
import {fresh,read,timeline,activeLift} from './director.js';
import {createRoadSampler,collect,cut} from '../v7-road.js';
import {bindStoryWeather} from '../v6-weather.js';
import {createCrossing} from './ferry.js';
import {anticipate,speakingRider} from './score.js';
import './hour.css';

export function createHour(options){
  const {app,car,physics,knowledge,places,environment,storage,sound,qa}=options;
  const key='elsewhere.main-session.v1'+(qa?'.qa':'');
  let stored;
  try{stored=read(storage?.getItem(key));}catch{}
  const shore=createShore(options);
  let sample=null,entered=false;
  const picture=createPicture(options),dish=createDish(options);
  const crossing=createCrossing(options),lifts=createLifts(options);
  const s=stored||fresh(),road=createRoadSampler(options),events=[];
  cut(s);
  const trace=event=>{if(qa&&events.length<1024)events.push(event);};
  let clock=timeline(s,trace),playing=null,blurred=false,suspended=false,saveIn=0,impact=0;
  let recoveries=physics.recovery.count,lastView=null,creditTime=stored?.phase==='continued'?30:0;
  const frame={};
  knowledge.setStory(s);
  bindStoryWeather(environment,s);
  const overlay=document.createElement('div');
  overlay.className='hour';
  overlay.innerHTML='<div class="recollection-title">Elsewhere</div><button type="button" class="recollection-skip">Skip</button>';
  const title=overlay.firstChild,skipButton=overlay.lastChild;
  const veil=document.createElement('div'),credits=document.createElement('div');
  veil.className='hour-night';credits.className='hour-end';
  credits.innerHTML='<span>The Minute You Keep</span><span>Character models · Microsoft Rocketbox</span><span>Voices · Qwen3 VoiceDesign and Kyutai Pocket TTS</span><span>Elsewhere</span>';
  credits.hidden=true;
  overlay.prepend(veil);overlay.append(credits);
  title.hidden=skipButton.hidden=true;
  app.append(overlay);
  skipButton.onclick=skip;
  // A replay borrows the same voice channel while the saved hour is frozen.
  let replay=null,transport=false,ducking=false;
  function startReplay(){
    interrupt();
    const copy=fresh();
    replay={state:copy,clock:timeline(copy)};
    lastView=null;
  }
  function save(){
    if(!s.elapsed)return;
    try{storage?.setItem(key,JSON.stringify(s));}catch{}
    saveIn=4;
  }
  function skip(){
    if(replay){replay.state.elapsed=40;return;}
    if(s.elapsed>=40)return;
    clock.advance(40-s.elapsed);
    sound.stop();playing=null;save();
  }
  function interrupt(){
    if(suspended)return;
    suspended=true;playing=null;sound.stop();lifts.interrupt();places.interrupt();road.interrupt();cut(s);
  }
  function blur(){blurred=true;interrupt();save();}
  function focus(){blurred=false;}
  function leave(e){
    save();interrupt();
    if(e.persisted)return;
    window.removeEventListener('blur',blur);
    window.removeEventListener('focus',focus);
    window.removeEventListener('pagehide',leave);
    shore.dispose();picture.dispose();dish.dispose();crossing.dispose();lifts.dispose();overlay.remove();places.dispose();sound.dispose();
  }
  window.addEventListener('blur',blur);
  window.addEventListener('focus',focus);
  window.addEventListener('pagehide',leave);
  function present(current,seconds,saved=s){
    const {line,next}=current;
    sound.update(seconds);
    if(playing?.id!==line?.id){
      if(line)sound.say(line,'dialogue',saved.offset);
      else sound.cancel();
      playing=line;
    }
    const t=saved.elapsed;
    const predicted=anticipate(saved);
    if(predicted||next&&next.at-t<=6)sound.prepare(predicted||next,'dialogue');
    if(!predicted&&next&&next.at-t<=3)sound.schedule(next,next.at-t);
    // Leave air between voices. Only tape has a mechanical in and out.
    const tape=line?.medium==='tape'||line?.medium==='seat';
    const held=transport&&next?.key===transport&&next.at-t<9;
    const roll=tape?line.key:held?transport:false;
    if(roll!==transport){
      if(!suspended)sound.fx('record',roll?.60:.42);
      transport=roll;
    }
    sound.room(roll?.76:line?.medium==='room'?.49:0,!!roll);
    const duck=!!line||!!roll||!!next&&next.at-t<2;
    if(duck!==ducking){
      ducking=duck;options.duck(duck);
      sound.fade(duck?.62:1,duck?.54:1,1);
    }
    sound.mix({speed:Math.abs(frame.speed)*3.6,rain:frame.rain});
    const ended=t===3600;
    const night=saved.phase==='film'?minute(t-3450):null;
    veil.toggleAttribute('data-film',!!night||ended&&creditTime<5);
    veil.style.opacity=night?String(night.black):ended?String(Math.max(0,Math.min(1,(5-creditTime)*.6))):'0';
    credits.hidden=!ended||creditTime<5||creditTime>=25;
    if(!credits.hidden){
      const at=(creditTime-5)%5;
      for(const [i,item] of Array.from(credits.children).entries())item.hidden=i!==Math.floor((creditTime-5)/5);
      credits.style.opacity=String(Math.min(1,at,5-at));
    }
    if(night){
      if(!entered&&t>=3451.3){
        entered=true;options.parkHere(false);options.setView('cockpit');
      }
      sample=entered?night:null;
      shore.update(night,t-3450);
    }else if(entered||sample){
      sample=null;entered=false;shore.dispose();
      if(ended)options.parkHere(true);
    }
    title.hidden=!(t>=33&&t<37||t===3600&&creditTime<5);
    skipButton.hidden=t>=40;
    app.classList.toggle('quiet-view',!!line||t<40||t>=3450&&t<3600);
    if(saved.phase!==lastView){
      if(saved.phase==='opening')options.setView('cockpit');
      if(lastView==='opening'||lastView==='film'){
        options.setView(s.camera);options.releaseShot();
      }
      lastView=saved.phase;
    }
  }
  function update(dt,position,speed,climate,mode,controls,active,transitioning,engineOn,hit,input,elapsed=dt){
    if(!active||document.hidden||blurred){interrupt();return;}
    const seconds=suspended?0:(replay?.clock||clock).frameStep(Math.max(0,Math.min(elapsed,2)));
    suspended=false;
    if(replay){
      const cue=replay.clock.advance(seconds);
      if(replay.state.elapsed<40){present(cue,seconds,replay.state);return;}
      replay=null;sound.stop();playing=null;lastView='opening';
    }
    if(s.phase==='continued'){
      creditTime+=seconds;present({},seconds);return;
    }
    // A seek into the film, like a reload, already carries a camera.
    // A previous QA shot may still have the glass camera mounted.
    if(s.phase==='drive'||lastView===null&&!stored&&s.elapsed===0)s.camera=mode;
    const {x,y,z,w}=car.quaternion;
    const heading=Math.atan2(2*(x*z+w*y),1-2*(x*x+y*y));
    const grounded=physics.vehicle.hasGroundContact();
    impact=hit||physics.recovery.count!==recoveries?3:Math.max(0,impact-dt);
    recoveries=physics.recovery.count;
    const collision=impact>0;
    Object.assign(frame,{dt,elapsed,position,speed,heading,mode,controls,active,transitioning,engineOn,
      grounded,collision,reversing:controls.has('reverse'),driving:controls.has('gas')||controls.has('reverse'),
      hazard:collision||!grounded||Math.abs(speed)>4&&Math.abs(physics.drivetrain.handling?.steer||0)>.15,unsafe:collision||!grounded,input,climate,weather:climate.weather,
      daylight:climate.daylight,rain:climate.rainIntensity,wetness:climate.wetness,storyTime:s.elapsed});
    frame.places=places.update(frame);
    // Do not repeat the sightline sweep after the one route has been
    // committed. A stationary start never receives this crossing.
    frame.canCross=!s.effects.ferry&&(s.departed||Math.abs(speed)>.5);
    const facts={...road.sample(frame),cinemaDistrict:frame.places.cinema};
    if(frame.hazard||transitioning||!grounded||controls.has('gas'))facts.screen=false;
    if(!s.departed&&Math.abs(speed)>.5)s.departed=true;
    if(!s.departed){facts.district=null;facts.affinity=null;facts.sea=null;}
    if(s.elapsed>=40&&s.elapsed<2280){
      if(activeLift(s)||s.offer&&!s.offer.missed||s.cinema?.take==='field'&&s.elapsed<s.cinema.at+24)cut(s);
      else if(seconds>.25&&Math.abs(speed)<.15){
        // A long frame does not witness a full interval of quiet parking.
        collect(s,facts,frame,Math.min(dt,2280-s.elapsed));
      }else collect(s,facts,frame,Math.min(seconds,2280-s.elapsed));
    }
    frame.actor=speakingRider(playing);
    facts.accept=lifts.update(s,frame,s.elapsed+seconds,seconds,facts);
    const previous=s.phase;
    if(s.elapsed<3130&&s.elapsed+seconds>=3130)saveIn=0;
    if(s.elapsed<3450&&s.elapsed+seconds>=3450)options.bookmark();
    const current=clock.advance(seconds,facts);
    crossing.update(s,frame);picture.update(s);dish.update(s,frame,facts);
    present(current,seconds);
    if((saveIn-=seconds)<=0||current.changed||previous!==s.phase)save();
  }
  return {update,save,interrupt,skip,replay:startReplay,renderShore:shore.render,
    get coastal(){return sample;},
    get canReplay(){return !replay&&s.phase==='drive'&&!playing&&!activeLift(s)&&!s.offer;},
    get ducking(){return ducking;},
    get elapsed(){return s.elapsed;},get phase(){return s.phase;},
    get camera(){return stored?s.camera:null;},
    get locked(){return !!replay||s.phase==='opening'||s.phase==='film';},
    get pickup(){return lifts.shot;},get riderPhase(){return lifts.status.phase;},
    qa:__STORY_QA__&&qa?{
      inspect:()=>structuredClone(s),events:()=>events.slice(),sites:()=>[...places.sites.values()],
      context:()=>({sound:sound.state,where:frame.places,rider:lifts.status}),
      seek(t,choices={}){
        interrupt();shore.dispose();entered=false;sample=null;creditTime=0;lifts.reset();Object.assign(s,fresh(),choices);clock=timeline(s,trace);lastView=null;
        clock.advance(t);
      }
    }:undefined
  };
}
