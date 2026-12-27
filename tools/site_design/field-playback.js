// Only the same-origin field gallery creates this player, inside its inert
// game view. The main drive stays paused. No solver, player input or save.
import {createTracePose} from './drive-pose.js';
import {hz} from './field-records.js';
import {finishOpeningFrame} from '../../src/render/runtime.js';

export function connectGallery(){
  let host;
  try{host=window.parent.fieldDriveGallery;}catch{return null;}
  if(!host)return null;
  // Merely opening photography refreshes the photo index in localStorage.
  // The passive chase view has no shutter or album.
  const photography={active:false,capturing:false,galleryOpen:false,render(){},resize(){},updateView(){}};
  return {start:host.first[0].position,photography,mount:context=>mount(host,context)};
}

async function mount(host,context){
  const {renderer,world,camera,position,environment,render,post,usePose}=context;
  const queue=renderer.userData.runtime.frameQueue;
  const pose=createTracePose(context);
  let frames,index,playing=false,loading=false,origin=0,requested=null;
  const update=()=>host.update(index,playing);
  const play=()=>{
    if(index===frames.length-1)requested=0;
    origin=performance.now()-(requested??index)*1000/hz;
    playing=true;
    update();
  };
  const pause=()=>{playing=false;update();};
  const seek=n=>{
    requested=Math.max(0,Math.min(frames.length-1,Math.round(n)));
    if(playing)origin=performance.now()-requested*1000/hz;
  };

  async function load(next){
    loading=true;
    playing=false;
    requested=null;
    const initial=!frames;
    frames=next;
    index=0;
    pose.load(frames);
    usePose(pose);
    environment.setState({elapsed:13158,solarElapsed:13158,weatherAmount:.4,cloudCover:.93,wetness:.94,mist:.57,wind:.26});
    environment._applyFogImmediately=true;
    post.resetMotion();
    if(!initial){
      await Promise.all([world.headlandModels?.prepare(position),world.scannedProps.prepare(position)]);
      await world.preloadAsync(position,{viewer:camera.position,initialDistance:220});
    }
    await Promise.all([world.vegetation.settled(),world.siteDetails.ready()]);
    pose.load(frames);
    render(0);
    await finishOpeningFrame(renderer);
    loading=false;
    update();
    if(!document.hidden&&!matchMedia('(prefers-reduced-motion: reduce)').matches)play();
  }

  function animate(now){
    if(loading||document.hidden||(!playing&&requested===null))return;
    const next=requested??Math.min(frames.length-1,Math.max(index,Math.floor((now-origin)*hz/1000)));
    if(next===index&&requested===null||!queue.available(now))return;
    try{
      const jump=requested!==null||Math.abs(next-index)>hz;
      requested=null;
      if(jump){
        pose.load(frames,next);
        post.resetMotion();
      }else pose.moveTo(next);
      render(jump?0:Math.min(.1,(next-index)/hz));
      queue.submitted();
      index=next;
      if(index===frames.length-1)playing=false;
      update();
    }catch(error){
      renderer.setAnimationLoop(null);
      host.fail(error);
    }
  }
  await load(host.first);
  document.body.dataset.uiState='field-review';
  document.getElementById('loading')?.remove();
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
  window.addEventListener('resize',()=>{if(!playing&&!loading)seek(index);});
  renderer.setAnimationLoop(animate);
  host.ready({load,play,pause,seek});
}
