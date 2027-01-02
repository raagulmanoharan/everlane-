import {uiIcon} from './ui-icons.js';
import {createTiltSteering,displayOrientation} from './phone-tilt.js';
import './touch-drive.css';

const idle = 10, reverseStart = 9, reverseTravel = 23 - reverseStart;
const inputs = ['gas', 'brake', 'reverse', 'handbrake', 'left', 'right'];
const pedal = (source, name) => Number.isFinite(source[name]) ? source[name] : Number(source.has(name));

// Same interface as the remote controller and keyboard. Physics, lamps,
// camera and narrative all read the same values during a simulation frame.
function state() {
  return {
    gas:0, brake:0, reverse:0, handbrake:0, steering:0, horn:false,
    has(name) {
      if (name === 'left') return this.steering < 0;
      if (name === 'right') return this.steering > 0;
      return this[name] > 0;
    },
    get size() {
      return Number(this.gas > 0) + Number(this.brake > 0) + Number(this.reverse > 0)
        + Number(this.handbrake > 0) + Number(this.steering !== 0) + Number(this.horn);
    }
  };
}
function brakeFirst(input) {
  if (input.gas && input.reverse) input.brake = 1;
  if (input.brake) input.gas = input.reverse = 0;
  return input;
}

export function createTouchDrive({app, action, blocked}) {
  const controls = app.querySelector('.controls');
  const home = controls.parentElement;
  const layer = document.createElement('div');
  layer.className = 'touch-drive';
  layer.hidden = true;
  layer.inert = true;
  layer.innerHTML = `<div class="touch-trip" aria-hidden="true">
    <div><span>0.0</span><small>km</small></div>
    <div><span>0</span><small>km/h</small></div>
  </div>
  <div class="touch-actions" role="group" aria-label="Driving tools">
    <button type="button" data-touch-action="map" aria-label="Map and pause menu" aria-haspopup="dialog">${uiIcon('map')}</button>
    <button type="button" data-touch-action="settings" aria-label="Settings" aria-haspopup="dialog">${uiIcon('settings')}</button>
  </div>`;
  const [trip,speed] = layer.querySelectorAll('.touch-trip span');
  let metres=0, elapsed=0;
  function meters(mps,steps) {
    if (layer.hidden) return;
    // Use time actually simulated. Map moves and recovery never add mileage.
    metres += mps * steps / 60;
    elapsed += steps;
    if (elapsed < 6) return;
    elapsed %= 6;
    const km=(metres/1000).toFixed(1), kph=String(Math.round(mps*3.6));
    if(speed.textContent!==kph)speed.textContent=kph;
    if(trip.textContent!==km)trip.textContent=km;
  }
  // A saved Minimal HUD setting makes #game-hud inert. Neither the pedals
  // nor the only way back to the menu can live under it.
  layer.append(controls);
  app.append(layer);
  const aux = document.createElement('div');
  aux.className = 'touch-aux';
  aux.innerHTML = `<button data-control="handbrake" aria-label="Handbrake"><span aria-hidden="true">Handbrake</span>${uiIcon('park')}</button>`;
  const brake = controls.querySelector('[data-control="brake"]');
  controls.append(brake, aux);
  const pads = {};
  for (const pad of controls.querySelectorAll('[data-control]')) {
    const key = pad.dataset.control;
    pad.type = 'button';
    pad.dataset.touchKey = key;
    pad.setAttribute('aria-pressed', 'false');
    pads[key] = pad;
  }
  const steering = controls.querySelector('.steering');
  const throttle = controls.querySelector('.pedals');
  function fitRail(rail, name) {
    rail.dataset.touchRail = name;
    const hint = uiIcon(name === 'steering' ? 'wheel' : 'chevron');
    rail.insertAdjacentHTML('beforeend',`<span class="touch-scale" aria-hidden="true"><i class="touch-track">${hint}</i></span>`);
    return rail.lastElementChild;
  }
  const wheel = fitRail(steering, 'steering');
  const drive = fitRail(throttle, 'throttle');
  const contacts = new Map();
  const touch = state(), merged = state();
  const events = new AbortController();
  const listen = (el, name, fn) => el.addEventListener(name, fn, {signal:events.signal});
  // Ask only from a gesture. Permission and the neutral position are local
  // to this drive. The same gravity projection also powers the remote pad.
  const tilt=createTiltSteering();
  const row=document.createElement('label');
  row.className='setting-toggle';
  row.innerHTML='<span>Tilt steering <small role="status"></small></span><input type="checkbox" id="tilt-steering"><span class="toggle-mark" aria-hidden="true"></span>';
  app.querySelector('#setting-sensitivity')?.closest('label')?.after(row);
  const toggle=row.querySelector('input'),status=row.querySelector('small');
  let sensorTimer;
  function orientation({beta,gamma}){
    if(!Number.isFinite(beta)||!Number.isFinite(gamma))return;
    clearTimeout(sensorTimer);
    if(layer.hidden||document.hidden)return;
    tilt.update(beta,gamma,displayOrientation());
    if(!tilt.ready)tilt.calibrate();
  }
  function disableTilt(message=''){
    clearTimeout(sensorTimer);
    window.removeEventListener('deviceorientation',orientation);
    toggle.checked=false;
    showWheel(turn);
    status.textContent=message;
    tilt.reset();
  }
  listen(toggle,'change',async()=>{
    if(!toggle.checked)return disableTilt();
    const sensor=window.DeviceOrientationEvent;
    if(!sensor)return disableTilt(' · Unavailable');
    toggle.disabled=true;
    try{
      if(sensor.requestPermission&&await sensor.requestPermission()!=='granted')return disableTilt(' · Permission denied');
      if(events.signal.aborted)return;
      status.textContent=' · Hold level on resume';
      listen(window,'deviceorientation',orientation);
      // Some browsers expose the API even with no sensor. A stationary
      // phone may stop emitting after its first valid sample.
      sensorTimer=setTimeout(()=>disableTilt(' · No sensor reading'),4000);
    }catch{disableTilt(' · Unavailable');}
    finally{toggle.disabled=false;}
  });
  let power = 0, turn = 0, steeringHeld = false;

  // The whole game is rotated clockwise in portrait. Read the stationary
  // scale once per grab, never the moving ring or the phone's screen size.
  function position(finger, event) {
    const rotated = innerHeight > innerWidth;
    const r = finger.rect ??= finger.scale.getBoundingClientRect();
    const span = rotated ? r.width : r.height;
    const y = rotated ? r.right - event.clientX : event.clientY - r.top;
    if (finger.scale === wheel) {
      const x = rotated ? event.clientY - r.top : event.clientX - r.left;
      const dx = Math.max(0, span - x), dy = Math.max(0, span - y);
      // At the pivot a tiny movement could otherwise flip between locks.
      if (dx + dy < 18) return;
      const angle = Math.atan2(dy, dx) - Math.PI/4;
      const rest = 12 / span;
      turn = Math.abs(angle) <= rest ? 0 : angle;
      const t = turn && Math.sign(turn) * (Math.abs(turn) - rest) / (Math.PI/4 - rest);
      // Keep tiny corrections gentle without another filter before Jolt.
      touch.steering = t * (.74 + .26 * t * t);
    } else {
      // On release only positive throttle stays set. The short travel
      // below idle uses the car's normal brake-before-reversing behaviour.
      const rise = span - y;
      power = rise < -reverseStart ? Math.max(-1, (rise + reverseStart) / reverseTravel)
        : Math.max(0, Math.min(1, (rise - idle) / (span - idle)));
    }
  }
  function cancelPower() {
    power = 0;
    for (const [id, finger] of contacts) if (finger.scale === drive) contacts.delete(id);
  }
  let displayedAngle;
  function showWheel(angle){
    if(displayedAngle===angle)return;
    displayedAngle=angle;
    wheel.style.setProperty('--steer', `${Math.PI/4 + angle}rad`);
    steering.toggleAttribute('data-engaged', angle !== 0);
  }
  function sync() {
    touch.brake = touch.handbrake = 0;
    touch.reverse = Math.max(-power, 0);
    touch.gas = Math.max(power, 0);
    for (const finger of contacts.values()) if (!finger.scale) touch[finger.key] = 1;
    showWheel(turn);
    // Invert the idle detent so grabbing a set ring never changes power.
    const offset = power > 0 ? `calc(${-100 * power}% - ${idle * (1 - power)}px)`
      : power < 0 ? `${reverseStart - reverseTravel * power}px` : '0px';
    drive.style.setProperty('--lift', offset);

    throttle.toggleAttribute('data-engaged', power !== 0);
    throttle.toggleAttribute('data-braking', !!touch.brake);
    for (const key of inputs) {
      const down = String(touch.has(key));
      if (pads[key].getAttribute('aria-pressed') !== down) pads[key].setAttribute('aria-pressed', down);
    }
  }
  function sample(base) {
    const motion=tilt.value();
    if(!steeringHeld&&toggle.checked)showWheel(Math.round(motion*90)*Math.PI/360);
    if (!contacts.size && !power && !motion) return base;
    // Hold and Rev cancel set throttle, even from a keyboard. Service
    // braking only overrides it for as long as the brake is pressed.
    if (power && (base.has('reverse') || base.has('handbrake'))) {
      cancelPower();
      sync();
    }
    merged.gas = Math.max(touch.gas, pedal(base,'gas'));
    merged.reverse = Math.max(touch.reverse, pedal(base,'reverse'));
    merged.brake = Math.max(touch.brake, pedal(base,'brake'));
    merged.handbrake = Math.max(touch.handbrake, pedal(base,'handbrake'));
    const other=Number.isFinite(base.steering) ? base.steering : Number(base.has('right'))-Number(base.has('left'));
    merged.steering = steeringHeld ? touch.steering : other || motion;
    merged.horn = base.has('horn');
    return brakeFirst(merged);
  }
  function clear() {
    tilt.reset();
    showWheel(0);
    if (!contacts.size && !power) return;
    contacts.clear();
    steeringHeld = false;
    power = turn = touch.steering = 0;
    sync();
  }
  function refresh() {
    const hide = document.body.dataset.uiState !== 'playing' || !!blocked();
    if (hide) clear();
    if (layer.hidden !== hide) {
      layer.inert = hide;
      layer.hidden = hide;
    }
    return !hide;
  }
  listen(controls, 'pointerdown', event => {
    const pad = event.target.closest('[data-touch-key], [data-touch-rail]');
    if (!pad || event.button !== 0 || !refresh()) return;
    event.preventDefault();
    const rail = pad.closest('[data-touch-rail]');
    const scale = rail === steering ? wheel : rail === throttle ? drive : null;
    // A second finger on the same rail must not revive a previous demand
    // when the controlling finger lifts.
    if (scale) for (const other of contacts.values()) if (other.scale === scale) return;
    if (scale === drive && (touch.handbrake || touch.reverse)) return;
    const key = pad.dataset.touchKey;
    if (key === 'reverse' || key === 'handbrake') cancelPower();
    pad.setPointerCapture(event.pointerId);
    const finger = {key, scale};
    if (scale === wheel) steeringHeld = true;
    if (scale) position(finger, event);
    contacts.set(event.pointerId, finger);
    sync();
  });
  listen(window, 'pointermove', event => {
    const finger = contacts.get(event.pointerId);
    if (!finger || !refresh()) return;
    if (!event.target.hasPointerCapture?.(event.pointerId)) return clear();
    if (finger.scale) {
      position(finger, event);
      sync();
    }
  });
  listen(window, 'pointerup', event => {
    const finger = contacts.get(event.pointerId);
    if (!finger) return;
    contacts.delete(event.pointerId);
    if (finger.scale === wheel) { steeringHeld = false; turn = touch.steering = 0; }
    if (finger.scale === drive && power < 0) power = 0;
    sync();
  });
  for (const name of ['pointercancel', 'lostpointercapture']) {
    // A normal up removes its contact before the browser releases capture.
    listen(window, name, event => { if (contacts.has(event.pointerId)) clear(); });
  }
  listen(window, 'resize', () => {
    for (const finger of contacts.values()) finger.rect = null;
  });
  listen(layer, 'contextmenu', event => event.preventDefault());
  listen(layer, 'click', event => {
    const name = event.target.closest('[data-touch-action]')?.dataset.touchAction;
    if (!name || !refresh()) return;
    clear();
    action(name);
    refresh();
  });
  for (const name of ['blur', 'pagehide', 'orientationchange']) listen(window, name, clear);
  if (screen.orientation) listen(screen.orientation, 'change', clear);
  listen(document, 'visibilitychange', clear);
  refresh();
  return {
    clear, refresh, sample, meters,
    dispose() {
      disableTilt();
      row.remove();
      clear();
      events.abort();
      wheel.remove();
      drive.remove();
      delete throttle.dataset.touchRail;
      delete steering.dataset.touchRail;
      throttle.prepend(brake);
      aux.remove();
      home.append(controls);
      layer.remove();
    }
  };
}
