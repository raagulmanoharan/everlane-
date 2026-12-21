import {uiIcon} from './ui-icons.js';
import './touch-drive.css';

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
  layer.innerHTML = `<div class="touch-actions" role="group" aria-label="Driving tools">
    <button type="button" data-touch-action="engine" aria-label="Turn ignition key">Key</button>
    <button type="button" data-touch-action="reset" aria-label="Repair and reset car">${uiIcon('reset')}</button>
    <button type="button" data-touch-action="camera" aria-label="Switch driving view">${uiIcon('view')}</button>
    <button type="button" data-touch-action="map" aria-label="Map and pause menu" aria-haspopup="dialog">${uiIcon('menu')}</button>
  </div>`;
  // A saved Minimal HUD setting makes #game-hud inert. Neither the pedals
  // nor the only way back to the menu can live under it.
  layer.append(controls);
  app.append(layer);
  const aux = document.createElement('div');
  aux.className = 'touch-aux';
  aux.innerHTML = '<button data-control="handbrake" aria-label="Handbrake">Hold</button>';
  const reverse = controls.querySelector('[data-control="reverse"]');
  aux.prepend(reverse);
  controls.append(aux);
  const pads = {};
  for (const pad of controls.querySelectorAll('[data-control]')) {
    const key = pad.dataset.control;
    pad.type = 'button';
    pad.dataset.touchKey = key;
    pad.setAttribute('aria-pressed', 'false');
    if (key === 'left' || key === 'right') pad.innerHTML = uiIcon('chevron');
    pads[key] = pad;
  }
  const steering = controls.querySelector('.steering');
  const throttle = controls.querySelector('.pedals');
  function fitRail(rail, name) {
    rail.dataset.touchRail = name;
    rail.insertAdjacentHTML('beforeend', '<span class="touch-track" aria-hidden="true"><i></i></span>');
    return rail.lastElementChild;
  }
  const wheel = fitRail(steering, 'steering');
  const drive = fitRail(throttle, 'throttle');
  const contacts = new Map();
  const touch = state(), merged = state();
  const events = new AbortController();
  const listen = (el, name, fn) => el.addEventListener(name, fn, {signal: events.signal});

  // Read geometry once per press. The entire app turns clockwise on a phone
  // held upright. In that case screen +Y steers right and +X accelerates.
  function contact(pad) {
    const rail = pad.parentElement;
    if (rail === aux) return {key: pad.dataset.touchKey};
    const rotated = innerHeight > innerWidth;
    const x = (rail === steering) !== rotated;
    const rect = rail.getBoundingClientRect();
    const size = x ? rect.width : rect.height;
    return {
      rail, x, centre:(x ? rect.x : rect.y) + size / 2,
      sign:rail === steering || rotated ? 1 : -1,
      travel:size / 2 - 21
    };
  }
  function position(finger, event) {
    const raw = ((finger.x ? event.clientX : event.clientY) - finger.centre) * finger.sign;
    // A small physical rest at centre prevents a parked car creeping away.
    const value = Math.max(0, Math.min(1, (Math.abs(raw) - 4) / (finger.travel - 4))) * Math.sign(raw);
    if (finger.value === value) return false;
    finger.value = value;
    return true;
  }
  function draw(track, axis, value, travel) {
    const offset = value * travel;
    track.parentElement.toggleAttribute('data-engaged', value !== 0);
    track.parentElement.toggleAttribute('data-at-limit', travel - Math.abs(offset) < 20 && travel > 0);
    track.style.transform = `translate${axis}(${offset}px)`;
  }
  function sync() {
    let left=0, right=0, steeringTravel=0, pedalTravel=0;
    touch.gas = touch.brake = touch.handbrake = touch.reverse = 0;
    for (const finger of contacts.values()) {
      if (finger.rail === steering) {
        left = Math.max(left, -finger.value);
        right = Math.max(right, finger.value);
        steeringTravel = finger.travel;
      } else if (finger.rail === throttle) {
        touch.gas = Math.max(touch.gas, finger.value);
        touch.brake = Math.max(touch.brake, -finger.value);
        pedalTravel = finger.travel;
      } else touch[finger.key] = 1;
    }
    touch.steering = right - left;
    brakeFirst(touch);
    draw(wheel, 'X', touch.steering, steeringTravel);
    draw(drive, 'Y', touch.brake-touch.gas, pedalTravel);
    for (const key of inputs) {
      const down = String(touch.has(key));
      if (pads[key].getAttribute('aria-pressed') !== down) pads[key].setAttribute('aria-pressed', down);
    }
  }
  // Touch never writes to the driver's key Set. Lifting either thumb restores
  // any held keyboard or paired-controller input on that axis immediately.
  function sample(base) {
    if (!contacts.size) return base;
    merged.gas = Math.max(touch.gas, pedal(base,'gas'));
    merged.reverse = Math.max(touch.reverse, pedal(base,'reverse'));
    merged.brake = Math.max(touch.brake, pedal(base,'brake'));
    merged.handbrake = Math.max(touch.handbrake, pedal(base,'handbrake'));
    merged.steering = touch.steering || (Number.isFinite(base.steering) ? base.steering :
      Number(base.has('right')) - Number(base.has('left')));
    merged.horn = base.has('horn');
    return brakeFirst(merged);
  }
  function clear() {
    if (!contacts.size) return;
    contacts.clear();
    sync();
  }
  function refresh() {
    const hide = document.body.dataset.uiState !== 'playing' || !!blocked();
    if (hide) clear();
    if (layer.hidden !== hide) layer.hidden = hide;
    return !hide;
  }
  listen(controls, 'pointerdown', event => {
    const pad = event.target.closest('[data-touch-key]');
    if (!pad || event.button !== 0 || !refresh()) return;
    event.preventDefault();
    pad.setPointerCapture(event.pointerId);
    const finger = contact(pad);
    if (finger.rail) position(finger, event);
    contacts.set(event.pointerId, finger);
    sync();
  });
  const release = event => {
    if (contacts.delete(event.pointerId)) sync();
  };
  // A platform may cancel a pending capture before its first move. Catch
  // that finger outside the original button as well.
  listen(window, 'pointermove', event => {
    const finger = contacts.get(event.pointerId);
    if (!finger || !refresh()) return;
    if (!event.target.hasPointerCapture?.(event.pointerId)) return release(event);
    if (finger.rail && position(finger, event)) sync();
  });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    listen(window, name, release);
  }
  listen(layer, 'contextmenu', event => event.preventDefault());
  listen(layer, 'click', event => {
    const name = event.target.closest('[data-touch-action]')?.dataset.touchAction;
    if (!name || !refresh()) return;
    if (name !== 'camera') clear();
    action(name);
    refresh();
  });
  for (const name of ['blur', 'pagehide', 'orientationchange']) listen(window, name, clear);
  if (screen.orientation) listen(screen.orientation, 'change', clear);
  listen(document, 'visibilitychange', clear);
  refresh();
  return {
    clear, refresh, sample,
    dispose() {
      clear();
      events.abort();
      wheel.remove();
      drive.remove();
      delete throttle.dataset.touchRail;
      delete steering.dataset.touchRail;
      throttle.insertBefore(reverse, pads.gas);
      aux.remove();
      home.append(controls);
      layer.remove();
    }
  };
}
