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
  // The shot is rendered offline. A single silent decoder, no renderer or
  // per-frame JS, and no video download for the reduced-motion preference.
  const film=document.createElement('video');
  film.muted=film.defaultMuted=film.playsInline=film.loop=true;
  film.disablePictureInPicture=true;
  film.preload='none';
  layer.append(film);
  const compact=document.documentElement.dataset.device==='mobile';
  const source=compact?'/assets/ui/greywater-rain-mobile.mp4':'/assets/ui/greywater-rain.mp4';
  const prefersReduced=()=>motion.matches||document.body.classList.contains('reduce-ui-motion');
  let active=false,quiet=false,failed=false,lastTime=0,attempting=false;
  function release(){
    film.classList.remove('rolling');
    if(!film.hasAttribute('src'))return;
    film.pause();
    film.removeAttribute('src');
    film.load();
    lastTime=0;
  }
  function refresh(){
    if(signal.aborted)return;
    sound.setHidden(document.hidden||!active);
    if(failed||prefersReduced())return release();
    if(document.hidden)return film.pause();
    if(!film.hasAttribute('src'))film.src=source;
    // If autoplay is denied, keep the same first frame until a real tap.
    if(!attempting&&film.paused){
      attempting=true;
      film.play().catch(()=>{}).finally(()=>{attempting=false;});
    }
  }
  film.addEventListener('playing',()=>film.classList.add('rolling'),{signal});
  film.addEventListener('error',()=>{failed=true;release();},{signal});
  film.addEventListener('timeupdate',()=>{
    const now=film.currentTime,from=now<lastTime?0:lastTime;
    lastTime=now;
    if(!active||document.hidden||film.paused||film.seeking||now-from>.8)return;
    // Match tools/lowcloud/rain.cpp, including the gap between flash and sound.
    const crossed=t=>from<t&&t<=now;
    if(crossed(.75)||crossed(5.625))sound.stroke();
    if(crossed(2.62))void sound.thunder(1.55);
  },{signal});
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
      void sound.unlock().then(()=>{
        if(active&&!signal.aborted&&(film.paused||film.currentTime>2.62))void sound.thunder(1.6);
      });
    }
    label();
  }
  function stop(){
    if(signal.aborted)return;
    events.abort();
    observer.disconnect();
    release();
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
  document.addEventListener('click',()=>{if(film.paused)refresh();},{signal});
  window.addEventListener('pagehide',event=>{if(!event.persisted)stop();},{signal});
  label();
  app.append(layer,toggle);
  if(navigator.getAutoplayPolicy?.('audiocontext')==='allowed')setSound(true);
  app.classList.add('storm-active');
  refresh();
  return {dispose:stop};
}
