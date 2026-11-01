import {createPhoneSession, pairingDetails} from './remote-connection.js';
import {initializeUsageAnalytics} from './usage-analytics.js';
import {createTiltSteering} from './phone-tilt.js';
import {createControllerSkin} from './controller-skin.js';
import {PROTOCOL_VERSION, STATUS_TIMEOUT} from './remote-input.js';
import './phone-controller.css';

function savedSettings(){
  try{return JSON.parse(localStorage.getItem('everwild-controller-settings'))||{};}catch{return {};}
}
function controllerIdentity(){
  try{
    let id=localStorage.getItem('everwild-controller-id');
    if(!/^[a-f0-9-]{36}$/.test(id||'')){id=crypto.randomUUID();localStorage.setItem('everwild-controller-id',id);}
    return id;
  }catch{return crypto.randomUUID();}
}

export function createPhoneController({root=document, options}={}) {
  const skin=createControllerSkin(root.querySelector('.driving-controls'));
  const $=id=>root.querySelector(`#${id}`), tilt=createTiltSteering(), held=new Map();
  const details=pairingDetails(location.hash), settings=$('controller-settings'), saved=savedSettings();
  const buttons=[...root.querySelectorAll('[data-control]')];
  let session, status=null, statusAt=-Infinity, sequence=0, destroyed=false;
  let mode=saved.tilt===false?'touch':'tilt', permissionReady=false, steering=0, sensorSeen=false;
  let mustRelease=false, takeoverRequired=false, phase='connecting', sensorTimer, wakeLock, wakePending=false, rotating=false;
  let rtt=null;
  const displayOrientation=()=>((screen.orientation?.angle ?? window.orientation ?? 0)+(innerWidth<innerHeight?90:0))%360;
  let screenAngle=displayOrientation();
  const text=(id,value)=>{if($(id).textContent!==value)$(id).textContent=value;};
  const fresh=()=>session?.connected&&status?.connected&&performance.now()-statusAt<STATUS_TIMEOUT;
  const available=()=>fresh()&&!status.blocked&&!document.hidden&&permissionReady&&!settings.open;
  const wantsControl=()=>available()&&!mustRelease&&!takeoverRequired;
  const driving=()=>wantsControl()&&status.armed;
  const down=name=>[...held.values()].includes(name);
  function save(){try{localStorage.setItem('everwild-controller-settings',JSON.stringify({tilt:mode==='tilt',sensitivity:Number($('sensitivity').value),invert:$('invert-steering').checked}));}catch{}}
  function releaseWake(){void wakeLock?.release().catch(()=>{});wakeLock=null;}
  async function keepAwake(){
    if(wakeLock||wakePending||!available())return;
    wakePending=true;
    try{const lock=await navigator.wakeLock?.request('screen');if(available())wakeLock=lock;else await lock?.release();}catch{}
    finally{wakePending=false;}
  }
  function neutral(){held.clear();mustRelease=false;steering=0;for(const button of buttons)button.setAttribute('aria-pressed','false');}
  function send(){
    if(!session?.connected||!status)return;
    const enabled=driving();
    const conflictingPedals=down('gas')&&down('reverse');
    const axis=mode==='tilt'?tilt.value(Number($('sensitivity').value))*($('invert-steering').checked?-1:1):Number(down('right'))-Number(down('left'));
    session.send({type:'input',v:PROTOCOL_VERSION,seq:sequence++,epoch:status.epoch,lease:status.lease,
      active:!!wantsControl(),steering:enabled?axis:0,gas:enabled&&!conflictingPedals&&down('gas')?1:0,
      brake:enabled&&(down('brake')||conflictingPedals)?1:0,horn:enabled&&down('horn'),
      reverse:enabled&&!conflictingPedals&&down('reverse')?1:0,handbrake:0,sentAt:performance.now()});
  }
  function render(){
    let label='Connecting…';
    if(!details)label='Scan the code on your desktop';
    else if(phase==='reconnecting')label='Reconnecting…';
    else if(session?.connected){
      if(!fresh())label='Restoring connection…';
      else if(status.blocked)label='Game paused';
      else if(!permissionReady)label='Allow motion to steer';
      else if(mustRelease)label='Release the buttons';
      else if(takeoverRequired)label='Keyboard in control';
      else label='Connected';
    }
    text('connection-state',label);
    text('connection-detail',rtt===null?label:`${label} · ${Math.round(rtt)} ms round trip`);
    for(const button of buttons){
      button.disabled=!available();button.setAttribute('aria-pressed',String(driving()&&down(button.dataset.control)));
    }
    $('touch-steering').hidden=mode==='tilt';$('tilt-options').hidden=mode!=='tilt';
    skin.setMode(mode);
    $('tilt-enabled').checked=mode==='tilt';
  }
  function interrupted(){mustRelease ||= held.size>0;steering=0;releaseWake();}
  function connect(){
    if(!details){permissionReady=false;render();return;}
    interrupted();session?.dispose();status=null;statusAt=-Infinity;phase='connecting';render();
    session=createPhoneSession({details,options,clientId:controllerIdentity(),onState:next=>{
      if(destroyed)return;
      phase=next.state;interrupted();status=null;statusAt=-Infinity;render();
    },onStatus:next=>{
      if(destroyed||(status&&next.lease<=status.lease))return;
      if(status&&next.epoch!==status.epoch){
        interrupted();if(next.reason==='keyboard')takeoverRequired=true;
      }
      status=next;statusAt=performance.now();phase='connected';render();
      // A fresh session starts with a neutral snapshot. Held buttons from a
      // previous interruption cannot accelerate or sound the horn again.
      send();
    },onLatency:value=>{rtt=value;}});
  }
  function useTouch(message){
    mode='touch';permissionReady=true;steering=0;clearTimeout(sensorTimer);
    $('permission-gate').hidden=true;text('motion-message',message);save();render();send();
  }
  async function enableTilt(gesture=false){
    const Motion=window.DeviceOrientationEvent;
    mode='tilt';tilt.reset();steering=0;sensorSeen=false;permissionReady=false;render();send();
    if(!window.isSecureContext||!Motion){useTouch('Tilt is unavailable here. Use the steering arrows.');return;}
    if(typeof Motion.requestPermission==='function'&&!gesture){$('permission-gate').hidden=false;return;}
    try{
      if(typeof Motion.requestPermission==='function'&&await Motion.requestPermission()!=='granted'){
        useTouch('Motion permission was declined. Use the steering arrows.');return;
      }
      if(destroyed)return;
      permissionReady=true;$('permission-gate').hidden=true;
      text('motion-message','Hold your phone like a steering wheel. Tilt left or right.');save();render();send();
      clearTimeout(sensorTimer);sensorTimer=setTimeout(()=>{
        if(!sensorSeen&&mode==='tilt')useTouch('No motion sensor was found. Use the steering arrows.');
      },3500);
      void keepAwake();
    }catch{useTouch('Motion is unavailable. Use the steering arrows.');}
  }
  function sensor(event){
    if(mode!=='tilt'||!permissionReady||!Number.isFinite(event.beta)||!Number.isFinite(event.gamma))return;
    sensorSeen=true;clearTimeout(sensorTimer);
    const angle=tilt.update(event.beta,event.gamma,screenAngle);
    if(angle===null){steering=0;return;}
    if(!tilt.ready)tilt.calibrate();
    steering=tilt.value(Number($('sensitivity').value))*($('invert-steering').checked?-1:1);
    // Stationary devices may stop emitting readings. Keep this calibrated
    // angle; sensor frequency is not a network-health signal.
  }
  window.addEventListener('deviceorientation',sensor);
  $('allow-motion').onclick=()=>enableTilt(true);
  $('tilt-enabled').onchange=()=>{
    neutral();send();
    if($('tilt-enabled').checked)void enableTilt(true);else useTouch('Use the left and right arrows to steer.');
  };
  $('center-tilt').onclick=()=>{neutral();text('motion-message',tilt.calibrate()?'Steering centered.':'Hold your phone upright to center steering.');send();};
  $('sensitivity').value=String(Number.isFinite(saved.sensitivity)?Math.max(.6,Math.min(1.6,saved.sensitivity)):1);
  $('invert-steering').checked=saved.invert===true;
  for(const id of ['sensitivity','invert-steering'])$(id).oninput=()=>{steering=tilt.value(Number($('sensitivity').value))*($('invert-steering').checked?-1:1);save();};
  $('open-settings').onclick=()=>{neutral();settings.showModal();send();releaseWake();render();};
  $('close-settings').onclick=()=>settings.close();
  settings.addEventListener('close',()=>{neutral();render();send();void keepAwake();});
  $('reconnect').onclick=()=>{neutral();status=null;statusAt=-Infinity;phase='reconnecting';session?.reconnect();render();};
  $('controller-fullscreen').onclick=async()=>{try{await document.documentElement.requestFullscreen();await screen.orientation?.lock?.('landscape');}catch{text('motion-message','The controller stays landscape even when fullscreen is unavailable.');}};
  function release(id){
    held.delete(id);if(!held.size)mustRelease=false;
    render();send();
  }
  for(const button of buttons){
    button.addEventListener('pointerdown',event=>{
      if(!available())return;
      event.preventDefault();button.setPointerCapture(event.pointerId);
      // A fresh press is the explicit way to take back control from a keyboard.
      if(!held.size)takeoverRequired=false;
      held.set(event.pointerId,button.dataset.control);render();send();void keepAwake();
    });
    for(const type of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(type,event=>release(event.pointerId));
    button.addEventListener('contextmenu',event=>event.preventDefault());
    button.addEventListener('keydown',event=>{
      if(available()&&['Space','Enter'].includes(event.code)){event.preventDefault();if(!held.size)takeoverRequired=false;held.set(`${button.dataset.control}:${event.code}`,button.dataset.control);render();send();}
    });
    button.addEventListener('keyup',event=>release(`${button.dataset.control}:${event.code}`));
  }
  const releasePointer=event=>release(event.pointerId);
  window.addEventListener('pointerup',releasePointer);window.addEventListener('pointercancel',releasePointer);
  function rotate(){
    if(rotating)return;rotating=true;
    requestAnimationFrame(()=>{
      rotating=false;const next=displayOrientation();if(next===screenAngle)return;
      screenAngle=next;tilt.reset();interrupted();send();render();
    });
  }
  screen.orientation?.addEventListener('change',rotate);window.addEventListener('orientationchange',rotate);window.addEventListener('resize',rotate);
  function visibility(){
    neutral();send();render();
    if(document.hidden)releaseWake();
    else{if(!session?.connected||performance.now()-statusAt>10000)session?.reconnect();void keepAwake();}
  }
  document.addEventListener('visibilitychange',visibility);
  const timer=setInterval(()=>{
    if(!fresh()&&held.size)mustRelease=true;
    send();render();
  },1000/30);
  function dispose(){
    if(destroyed)return;destroyed=true;neutral();permissionReady=false;send();session?.dispose();
    clearInterval(timer);clearTimeout(sensorTimer);releaseWake();skin.dispose();
    window.removeEventListener('deviceorientation',sensor);window.removeEventListener('orientationchange',rotate);window.removeEventListener('resize',rotate);
    screen.orientation?.removeEventListener('change',rotate);document.removeEventListener('visibilitychange',visibility);
    window.removeEventListener('pointerup',releasePointer);window.removeEventListener('pointercancel',releasePointer);
  }
  window.addEventListener('pagehide',dispose,{once:true});
  if(mode==='tilt'&&details)void enableTilt();else permissionReady=mode==='touch';
  connect();
  return {dispose,get state(){return {mode,steering,ready:!!available()};}};
}

if(document.querySelector('#controller-page')){
  initializeUsageAnalytics();
  createPhoneController();
  window.addEventListener('pageshow',event=>{if(event.persisted)location.reload();});
}
