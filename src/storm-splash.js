import {createSplashAudio} from './splash-audio.js';
import './storm-splash.css';

// A title backdrop only. Do not compete with the running game's renderer,
// audio graph or pointer listeners once the player starts or skips the film.
export function openStormSplash() {
  const app=document.getElementById('app');
  const loading=document.getElementById('loading');
  if(!app||!loading||loading.hidden||document.body.dataset.uiState!=='loading')return;
  const events=new AbortController(),signal=events.signal;
  const sound=createSplashAudio(),motion=matchMedia('(prefers-reduced-motion: reduce)');
  const layer=document.createElement('div');
  layer.className='storm-scene';
  layer.setAttribute('aria-hidden','true');
  const toggle=document.createElement('button');
  toggle.type='button';
  toggle.className='storm-sound';
  toggle.innerHTML=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
   <path d="M3 9h4l6-5v16l-6-5H3z"/><path class="sound-on" d="M16 8q4 4 0 8m3-11q7 7 0 14"/>
   <path class="sound-off" d="m16.5 10 5 5m0-5-5 5"/></svg><span>Sound</span>`;
  const plate=new Image();
  let worker,local,timer,canvas,active=false,quiet=false,initialised=false;
  const prefersReduced=()=>motion.matches||document.body.classList.contains('reduce-ui-motion');
  function dimensions(){
    const w=Math.max(1,app.clientWidth),h=Math.max(1,app.clientHeight);
    const compact=document.documentElement.dataset.device==='mobile'||!!local;
    const scale=Math.min(compact?1.3:1.65,devicePixelRatio||1,Math.sqrt((compact?690000:1700000)/(w*h)));
    return {width:Math.round(w*scale),height:Math.round(h*scale),hidden:document.hidden,
      reduced:prefersReduced(),slow:!!local,loading:document.body.dataset.uiState==='loading'};
  }
  function send(options){if(worker)worker.postMessage(options);else local?.configure(options);}
  function emit(event,delay){
    if(signal.aborted||!active||document.hidden)return;
    if(event==='stroke')sound.stroke();
    if(event==='thunder')sound.thunder(delay);
  }
  function refresh(){
    if(signal.aborted)return;
    sound.setHidden(document.hidden||!active);
    send(dimensions());
  }
  function label(){
    toggle.setAttribute('aria-pressed',String(active));
    toggle.setAttribute('aria-label',active?'Mute storm sounds':'Play rain and thunder');
    toggle.title=toggle.getAttribute('aria-label');
  }
  function setSound(on){
    active=on;
    quiet=!on;
    sound.setHidden(!on||document.hidden);
    if(on){
      void sound.unlock();
      if(prefersReduced())sound.thunder(1.6);
      else send({rumble:true});
    }
    label();
  }
  function stop(){
    if(signal.aborted)return;
    events.abort();
    observer.disconnect();
    clearTimeout(timer);
    worker?.terminate();
    local?.dispose();
    sound.dispose();
    app.classList.remove('storm-active');
    layer.remove();
    toggle.remove();
  }
  function sync(){
    const state=document.body.dataset.uiState;
    if(!['loading','home'].includes(state)||loading.hidden){stop();return;}
    const menu=app.querySelector('.game-menu');
    if(state==='home'&&menu&&toggle.parentNode!==menu)menu.append(toggle);
    refresh();
  }
  const observer=new MutationObserver(sync);
  observer.observe(document.body,{attributes:true,attributeFilter:['data-ui-state','class']});
  observer.observe(loading,{attributes:true,attributeFilter:['hidden']});
  toggle.addEventListener('click',()=>setSound(!active),{signal});
  document.addEventListener('click',event=>{
    if(!active&&!quiet&&event.isTrusted&&!event.target.closest('button,input,a,select,dialog'))setSound(true);
  },{signal});
  document.addEventListener('input',event=>{
    if(event.target.matches('[data-setting="sound"]'))sound.setVolume(Number(event.target.value)/100);
  },{signal});
  document.addEventListener('visibilitychange',refresh,{signal});
  motion.addEventListener('change',refresh,{signal});
  window.addEventListener('resize',()=>{clearTimeout(timer);timer=setTimeout(refresh,120);},{signal});
  window.addEventListener('pagehide',event=>{if(!event.persisted)stop();},{signal});
  label();
  app.append(layer,toggle);
  if(navigator.getAutoplayPolicy?.('audiocontext')==='allowed')setSound(true);
  function surface(){
    canvas=document.createElement('canvas');
    layer.replaceChildren(canvas);
  }
  async function useMainThread(){
    if(signal.aborted||initialised)return;
    initialised=true;
    worker?.terminate();worker=null;
    try {
      const {startGlass}=await import('./splash-glass.js');
      if(signal.aborted)return;
      surface();
      local=startGlass(canvas,plate,emit);
      refresh();
    } catch { canvas?.remove(); } // The still remains a usable fallback.
  }
  plate.onload=async()=>{
    if(signal.aborted)return;
    app.classList.add('storm-active');
    surface();
    if(!canvas.transferControlToOffscreen||!globalThis.createImageBitmap||!globalThis.Worker){
      return useMainThread();
    }
    try{
      const image=await createImageBitmap(plate);
      if(signal.aborted){image.close();return;}
      const output=canvas.transferControlToOffscreen();
      worker=new Worker(new URL('./splash.worker.js',import.meta.url),{type:'module'});
      worker.onmessage=({data})=>emit(data.event,data.delay);
      worker.onerror=e=>{e.preventDefault();void useMainThread();};
      worker.postMessage({...dimensions(),canvas:output,image},[output,image]);
      if(active)send({rumble:true});
    }catch{void useMainThread();}
  };
  plate.onerror=stop;
  plate.src='/assets/ui/squall.webp';
  return {dispose:stop};
}
