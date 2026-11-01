import {createPhoneSession, pairingDetails} from './remote-connection.js';
import {createTiltSteering} from './phone-tilt.js';
import {PROTOCOL_VERSION, PEDALS, INPUT_TIMEOUT} from './remote-input.js';
import './phone-controller.css';

export function createPhoneController({root=document, options}={}) {
  const $=id=>root.querySelector(`#${id}`), tilt=createTiltSteering();
  const details=pairingDetails(location.hash), pressed=new Map();
  let session, status=null, statusAt=-Infinity, sequence=0, active=false, mode='touch', steering=0;
  let sensorAt=-Infinity, sensorEnabled=false, sensorTimer, wakeLock, generation=0, destroyed=false, steeringPointer=null;
  const orientation=()=>screen.orientation?.angle ?? window.orientation ?? 0;
  const ready=()=>session?.connected && status?.connected && !status.blocked && performance.now()-statusAt<INPUT_TIMEOUT && !document.hidden;
  const driving=()=>active && ready() && status.armed;
  function releaseControls() {
    pressed.clear();steering=0;steeringPointer=null;
    for(const button of root.querySelectorAll('[data-pedal]'))button.setAttribute('aria-pressed','false');
  }
  function send() {
    if(!session?.connected || !status)return;
    const pedals=Object.fromEntries(PEDALS.map(key=>[key,driving()&&[...pressed.values()].includes(key)?1:0]));
    // Opposing pedals are a stop command, never a surprise direction change.
    if(pedals.gas && pedals.reverse){pedals.gas=0;pedals.reverse=0;pedals.brake=1;}
    session.send({type:'input',v:PROTOCOL_VERSION,seq:sequence++,epoch:status.epoch,lease:status.lease,
      active:active&&ready(),steering:driving()?steering:0,...pedals,sentAt:performance.now()});
  }
  function stop() {
    active=false;releaseControls();send();void wakeLock?.release().catch(()=>{});wakeLock=null;render();
  }
  function message() {
    if(!session?.connected)return;
    if(status?.blocked)$('controller-message').textContent='Return to the game on desktop to enable driving.';
    else if(driving())$('controller-message').textContent='You’re driving. Hold DRIVE to accelerate; release to coast.';
    else if(active)$('controller-message').textContent='Starting… keep the pedals released.';
    else if(status?.reason==='keyboard')$('controller-message').textContent='Keyboard took over. Tap Start driving to switch back.';
    else $('controller-message').textContent='Ready when you are. Release the pedals, then tap Start driving.';
  }
  function render() {
    const canStart=ready() && (mode==='touch'||tilt.ready);
    $('start-driving').disabled=!active&&!canStart;$('start-driving').textContent=active?'Stop driving':'Start driving';$('start-driving').dataset.active=String(active);
    for(const button of root.querySelectorAll('[data-pedal]'))button.disabled=!driving();
    $('steering-pad').setAttribute('aria-disabled',String(!driving()||mode!=='touch'));
    $('steering-pad').setAttribute('aria-valuenow',String(Math.round(steering*100)));
    $('steering-thumb').style.left=`${50+steering*38}%`;
    $('steering-value').textContent=Math.abs(steering)<.01?'CENTRE':`${steering<0?'LEFT':'RIGHT'} ${Math.round(Math.abs(steering)*100)}%`;
    message();
  }
  function connect() {
    if(!details){$('connection-state').textContent='Not paired';$('controller-message').textContent='Open Everwild on your desktop, choose Phone, then scan its QR code.';$('enable-tilt').disabled=true;return;}
    stop();session?.dispose();status=null;statusAt=-Infinity;const current=++generation;
    $('reconnect').hidden=true;$('connection-state').textContent='Connecting…';$('latency').textContent='Waiting for game';
    $('controller-message').textContent='Connecting to the desktop game…';
    try {
      session=createPhoneSession({details,options,onState:state=>{
        if(current!==generation||destroyed)return;
        $('connection-state').textContent=state.state==='connected'?'Connected':'Disconnected';
        if(state.state==='error'){stop();$('reconnect').hidden=false;status=null;$('latency').textContent='No signal';}
        $('controller-message').textContent=state.message;render();
      },onStatus:next=>{
        if(current!==generation||destroyed)return;
        if(status && (next.epoch!==status.epoch || next.blocked))stop();
        status=next;statusAt=performance.now();render();
      },onLatency:rtt=>{$('latency').textContent=`${Math.round(rtt)} ms round trip${rtt>120?' · weak connection':''}`;}});
    } catch {$('connection-state').textContent='Unavailable';$('controller-message').textContent='This browser could not start phone control. Try a current Safari, Chrome or Firefox.';$('reconnect').hidden=false;}
  }
  $('start-driving').onclick=async()=>{
    if(active){stop();return;}
    if(!ready()||(mode==='tilt'&&!tilt.ready))return;
    releaseControls();active=true;send();render();
    try{const lock=await navigator.wakeLock?.request('screen');if(active)wakeLock=lock;else await lock?.release();}catch{/* Optional: the controller works without wake lock. */}
  };
  $('reconnect').onclick=connect;
  function setMode(next) {
    stop();mode=next;$('steering-label').textContent=next==='tilt'?'TILT STEERING':'TOUCH STEERING';
    $('center-tilt').hidden=next!=='tilt';$('touch-mode').hidden=next!=='tilt';$('tilt-settings').hidden=next!=='tilt';
    $('enable-tilt').hidden=next==='tilt';
    $('steering-hint').textContent=next==='tilt'?'Hold like a steering wheel. Tilt left or right.':'Slide left or right. Release to straighten.';
  }
  function sensor(event) {
    if(!sensorEnabled || mode!=='tilt')return;
    const angle=tilt.update(event.beta,event.gamma,orientation());
    if(angle===null){if(active)stop();$('motion-message').textContent='Lift the phone upright like a steering wheel, then center it.';return;}
    sensorAt=performance.now();clearTimeout(sensorTimer);
    if(!tilt.ready){tilt.calibrate();$('motion-message').textContent='Tilt steering is ready. Center steering again whenever you change your grip.';}
    steering=tilt.value(Number($('sensitivity').value))*($('invert-steering').checked?-1:1);render();
  }
  window.addEventListener('deviceorientation',sensor);
  $('enable-tilt').onclick=async()=>{
    stop();
    if(!window.isSecureContext){$('motion-message').textContent='Tilt needs HTTPS. Open the secure game link, or use touch steering.';return;}
    const Motion=window.DeviceOrientationEvent;
    if(!Motion){$('motion-message').textContent='Motion sensors are unavailable. Touch steering still works.';return;}
    try {
      if(typeof Motion.requestPermission==='function' && await Motion.requestPermission()!=='granted'){
        $('motion-message').textContent='Motion permission was declined. Use touch steering or allow motion in browser settings.';return;
      }
      sensorEnabled=true;tilt.reset();setMode('tilt');$('motion-message').textContent='Hold the phone upright in a comfortable driving position…';
      clearTimeout(sensorTimer);sensorTimer=setTimeout(()=>{if(!tilt.ready){setMode('touch');$('motion-message').textContent='No usable motion reading. Use touch steering, or try tilt again with the phone upright.';}},3500);
    } catch {$('motion-message').textContent='Motion access is unavailable. Touch steering still works.';}
  };
  $('touch-mode').onclick=()=>{setMode('touch');$('motion-message').textContent='Touch steering is ready.';render();};
  $('center-tilt').onclick=()=>{stop();$('motion-message').textContent=tilt.calibrate()?'Steering centered. Tap Start driving when ready.':'Hold the phone upright to center steering.';render();};
  $('sensitivity').oninput=()=>{if(mode==='tilt')steering=tilt.value(Number($('sensitivity').value))*($('invert-steering').checked?-1:1);render();};
  $('invert-steering').onchange=()=>stop();
  for(const button of root.querySelectorAll('[data-pedal]')){
    button.addEventListener('pointerdown',event=>{if(!driving())return;event.preventDefault();button.setPointerCapture(event.pointerId);pressed.set(event.pointerId,button.dataset.pedal);button.setAttribute('aria-pressed','true');send();});
    for(const type of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(type,event=>{
      pressed.delete(event.pointerId);button.setAttribute('aria-pressed',String([...pressed.values()].includes(button.dataset.pedal)));send();
    });
    button.addEventListener('contextmenu',event=>event.preventDefault());
    button.addEventListener('keydown',event=>{if(driving()&&['Space','Enter'].includes(event.code)){event.preventDefault();pressed.set(`${button.dataset.pedal}:${event.code}`,button.dataset.pedal);button.setAttribute('aria-pressed','true');send();}});
    button.addEventListener('keyup',event=>{pressed.delete(`${button.dataset.pedal}:${event.code}`);button.setAttribute('aria-pressed',String([...pressed.values()].includes(button.dataset.pedal)));send();});
  }
  const pad=$('steering-pad');
  function touchSteer(event){if(!driving()||mode!=='touch'||event.pointerId!==steeringPointer)return;const box=pad.getBoundingClientRect();steering=Math.max(-1,Math.min(1,(event.clientX-box.left-box.width/2)/(box.width*.38)));render();send();}
  pad.addEventListener('pointerdown',event=>{if(!driving()||mode!=='touch'||steeringPointer!==null)return;event.preventDefault();steeringPointer=event.pointerId;pad.setPointerCapture(event.pointerId);touchSteer(event);});
  pad.addEventListener('pointermove',touchSteer);
  for(const type of ['pointerup','pointercancel','lostpointercapture'])pad.addEventListener(type,event=>{if(event.pointerId===steeringPointer){steeringPointer=null;if(mode==='touch')steering=0;render();send();}});
  pad.addEventListener('keydown',event=>{if(!driving()||mode!=='touch')return;if(['ArrowLeft','ArrowRight','Home'].includes(event.key)){event.preventDefault();steering=event.key==='Home'?0:Math.max(-1,Math.min(1,steering+(event.key==='ArrowLeft'?-.1:.1)));render();send();}});
  pad.addEventListener('keyup',()=>{if(mode==='touch'){steering=0;render();send();}});
  function rotate(){stop();tilt.reset();if(mode==='tilt')$('motion-message').textContent='Orientation changed. Hold steady to center steering again.';}
  screen.orientation?.addEventListener('change',rotate);window.addEventListener('orientationchange',rotate);
  function background(){if(document.hidden)stop();}
  document.addEventListener('visibilitychange',background);window.addEventListener('blur',stop);
  $('controller-fullscreen').onclick=async()=>{try{await document.documentElement.requestFullscreen();await screen.orientation?.lock?.('landscape');}catch{$('motion-message').textContent='Rotate the phone for a wider controller layout.';}};
  const timer=setInterval(()=>{
    if(active && (!ready() || (mode==='tilt' && performance.now()-sensorAt>1200))){stop();$('controller-message').textContent='Signal interrupted. The car is braking. Tap Start driving when the connection returns.';}
    send();
  },1000/30);
  function dispose(){destroyed=true;stop();generation++;clearInterval(timer);clearTimeout(sensorTimer);session?.dispose();window.removeEventListener('deviceorientation',sensor);window.removeEventListener('blur',stop);window.removeEventListener('orientationchange',rotate);screen.orientation?.removeEventListener('change',rotate);document.removeEventListener('visibilitychange',background);}
  window.addEventListener('pagehide',dispose,{once:true});
  connect();return {dispose,get state(){return {active,mode,steering,ready:!!ready()};}};
}

if(document.querySelector('#controller-page')){
  createPhoneController();
  // A restored page must make a fresh connection, never revive held pedals.
  window.addEventListener('pageshow',event=>{if(event.persisted)location.reload();});
}
