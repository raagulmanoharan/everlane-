import {Vector3} from 'three';

import {CUTS,DIALOGUE} from './patrol-script.js';
export {CUTS,DIALOGUE};

export function openingCue(t) {
  const time=Math.min(30,Math.max(0,t));
  let shot=1;
  while(shot<12&&time>=CUTS[shot])shot++;
  return {time,shot,u:(time-CUTS[shot-1])/(CUTS[shot]-CUTS[shot-1]),
    plate:shot<8||shot===11,cabin:shot===9||shot===10,
    line:DIALOGUE.find(([a,b])=>a<=time&&time<b)};
}

export function wantsPatrol(params,firstVisit) {
  if(['route','destination','seed','mood','encounter'].some(k=>params.has(k)))return false;
  const request=params.get('opening');
  return request==='replay'||request==='1'||(!!firstVisit&&request!=='0'&&!params.has('qa'));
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

export function createPatrolOpening({app,coast,cockpit,audio,cut,finish,reducedMotion}){
  const layer=document.createElement('section');
  layer.className='patrol-film';
  layer.hidden=true;
  layer.tabIndex=-1;
  layer.setAttribute('aria-label','Elsewhere opening');
  layer.innerHTML=`<div class="patrol-archive"></div>
    <span class="patrol-date" hidden>Mere County, Summer 1978</span>
    <span class="patrol-title" hidden>Elsewhere</span>
    <div class="patrol-dialogue" role="status" hidden><small></small><span></span></div>
    <button class="patrol-skip" type="button"><kbd>Esc</kbd> Skip</button>`;
  const [host,date,title,dialogue,skip]=layer.children;
  app.append(layer);
  let active=false,disposed=false,started=false,ready=false,archive,failed=false,wait=0;
  let cue=openingCue(0),line,priorShot=0,paintedFrame=-1;
  // Fetch only for a first drive or an explicit replay. No art dependency may
  // prevent getting into the car, even on a partially cached/offline build.
  const prepared=import('./patrol-archive.js').then(async m=>{
    if(disposed)return;
    archive=m.createPatrolArchive(host);
    await archive.ready;
    ready=true;
  }).catch(error=>{
    failed=true;
    console.warn('County film could not load',error);
  });

  function start(){
    if(disposed||active)return;
    active=true;
    layer.hidden=false;app.classList.add('opening-active');
    layer.focus({preventScroll:true});
    advance(0);
  }
  function stop(){
    if(!active)return;
    active=false;disposed=true;
    audio.opening(null);
    audio.finishIgnition();
    archive?.dispose();
    layer.remove();app.classList.remove('opening-active');
    finish();
  }
  skip.addEventListener('click',stop);
  function advance(dt){
    if(!active)return;
    if(!ready){
      if(failed||(wait+=dt)>4)stop();
      return;
    }
    const t=cue.time+dt;
    cue=openingCue(t);
    if(t>=CUTS[12]){stop();return;}
    const {shot,u,plate,cabin}=cue;
    if(!started&&t>=CUTS[9]){
      started=true;
      audio.startEngine();
    }
    const changed=shot!==priorShot;
    if(changed){
      priorShot=shot;
      cut(cabin);
      host.hidden=!plate;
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
    audio.opening(t);
    // Skip intermediate repaints on high refresh rate displays. The clock,
    // cuts, controls and audio remain independent of the film cadence.
    const frame=Math.floor(t*30);
    if(!changed&&(!plate||frame===paintedFrame))return;
    paintedFrame=frame;
    try{archive.show(shot,u);}
    catch(error){console.warn('County film interrupted',error);stop();}
  }
  function frame(camera,car){
    const {shot,u,cabin}=cue;
    if(cabin)cockpit.caretaker.frame(camera,shot,u);
    else if(shot===8)coast.frame(camera,car,u);
    else if(shot===12&&!reducedMotion.matches)settleOnRoad(camera,car,u);
    camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  }
  return {start,stop,advance,frame,prepared,
    get active(){return active;},
    get time(){return active?cue.time:null;},
    get plate(){return active&&cue.plate;},
    get state(){return {active,ready,failed,time:cue.time,shot:cue.shot,started};}
  };
}
