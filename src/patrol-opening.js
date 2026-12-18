import {Vector3} from 'three';

import {CUTS,DIALOGUE} from './patrol-script.js';
export {CUTS,DIALOGUE};

export function openingCue(t) {
  const time=Math.min(CUTS.at(-1),Math.max(0,t));
  let shot=1;
  while(shot<12&&time>=CUTS[shot])shot++;
  return {time,shot,u:(time-CUTS[shot-1])/(CUTS[shot]-CUTS[shot-1]),
    plate:shot<12,cabin:shot===9||shot===10,
    line:DIALOGUE.find(([a,b])=>a<=time&&time<b)};
}

export function wantsPatrol(params) {
  if(['route','destination','seed','mood','encounter'].some(k=>params.has(k)))return false;
  const request=params.get('opening');
  return request==='replay'||request==='1'||(request!=='0'&&!params.has('qa')&&!params.has('menu'));
}

// Compose the last push against the *current* collision-tested chase rig.
// At u=1 every value, including projection, belongs to the driving camera.
const approach=new Vector3();
export function settleOnRoad(camera,car,u){
  const ease=(1-u)**2*(1+2*u);
  approach.set(-.78,.49,.92).applyQuaternion(car.quaternion);
  camera.position.addScaledVector(approach,ease);
  camera.rotateY(-.084*ease);
  camera.rotateX(-.023*ease);
  camera.fov-=4*ease;
}

export function createPatrolOpening({app,audio,cut,finish,reducedMotion}){
  const layer=document.createElement('section');
  layer.className='patrol-film';
  layer.hidden=true;
  layer.tabIndex=-1;
  layer.setAttribute('aria-label','Elsewhere opening');
  layer.innerHTML=`<video muted playsinline preload="metadata" aria-hidden="true" disablepictureinpicture></video>
    <span class="patrol-date" hidden>Mere County, Summer 1978</span>
    <span class="patrol-title" hidden>Elsewhere</span>
    <div class="patrol-dialogue" role="status" hidden><small></small><span></span></div>
    <button class="patrol-sound" type="button" hidden>Enable sound</button>
    <button class="patrol-skip" type="button"><kbd>Esc</kbd> Skip</button>`;
  const [video,date,title,dialogue,sound,skip]=layer.children;
  app.append(layer);
  let active=false,disposed=false,started=false,failed=false,wait=0;
  let cue=openingCue(0),line,priorShot=0;
  // Only the picture is encoded. The real weather, ignition and receiver
  // remain on the game's audio buses, including when sound is enabled late.
  video.muted=true;
  video.addEventListener('error',()=>{if(!disposed&&cue.plate)failed=true;});
  video.src='/assets/patrol/memory.mp4';

  function play(){
    if(!active||!cue.plate||document.hidden||video.ended)return;
    video.play().catch(error=>{
      if(active&&cue.plate&&!document.hidden&&error.name!=='AbortError')failed=true;
    });
  }
  function visibility(){
    if(document.hidden)video.pause();
    else play();
  }
  function start(){
    if(disposed||active)return;
    active=true;
    layer.hidden=false;app.classList.add('opening-active');
    layer.focus({preventScroll:true});
    document.addEventListener('visibilitychange',visibility);
    play();
    advance(0);
  }
  function release(){
    video.pause();
    video.removeAttribute('src');
    video.load();
    video.remove();
  }
  function stop(){
    if(!active)return;
    active=false;disposed=true;
    document.removeEventListener('visibilitychange',visibility);
    audio.opening(null);
    audio.finishIgnition();
    if(cue.plate)release();
    layer.remove();app.classList.remove('opening-active');
    finish();
  }
  skip.addEventListener('click',stop);
  sound.addEventListener('click',()=>{void audio.unlock();layer.focus({preventScroll:true});});
  function advance(dt){
    if(!active||document.hidden)return;
    // Follow decoded media time through network stalls. The final shot
    // switches back to the live chase camera and the simulation clock.
    const t=cue.plate?(video.ended?CUTS[11]:video.currentTime):cue.time+dt;
    wait=t===cue.time?wait+dt:0;
    if(failed||wait>=4||t>=CUTS[12]){stop();return;}
    cue=openingCue(t);
    const {shot,u}=cue;
    if(!started&&t>=CUTS[9]){
      started=true;
      audio.startEngine();
    }
    if(shot!==priorShot){
      priorShot=shot;
      if(shot===12){release();cut();}
      date.hidden=shot!==1;
      title.hidden=shot!==12;
      layer.dataset.shot=shot;
    }
    if(shot===12)title.style.opacity=String(Math.max(0,Math.min(1,(u-.05)*5,(.92-u)*5)));
    if(line!==cue.line){
      line=cue.line;
      dialogue.hidden=!line;
      if(line){
        dialogue.firstChild.textContent=line[2];
        dialogue.lastChild.textContent=line[3];
      }
    }
    sound.hidden=audio.running;
    if(wait>.15)audio.holdOpening();
    else audio.opening(t);
  }
  function frame(camera,car){
    if(!cue.plate&&!reducedMotion.matches)settleOnRoad(camera,car,cue.u);
    camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  }
  return {start,stop,advance,frame,
    get active(){return active;},
    get time(){return active?cue.time:null;},
    get plate(){return active&&cue.plate;},
    get cabin(){return cue.cabin;},
    get state(){return {active,ready:!cue.plate||video.readyState>=2,failed,time:cue.time,shot:cue.shot,started};}
  };
}
