import {uiIcon} from './ui-icons.js';
import './touch-drive.css';

// The game already owns the gearbox, steering response and camera. Feed the
// same keys as a keyboard, with one independent pointer per finger.
export function createTouchDrive({app, setKey, action, blocked}) {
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
  const handbrake = document.createElement('button');
  handbrake.dataset.control = 'handbrake';
  handbrake.setAttribute('aria-label', 'Handbrake');
  handbrake.textContent = 'Hold';
  controls.querySelector('.pedals').append(handbrake);

  const pads = new Map();
  for (const pad of controls.querySelectorAll('[data-control]')) {
    const key = pad.dataset.control;
    pad.type = 'button';
    pad.dataset.touchKey = key;
    pad.setAttribute('aria-pressed', 'false');
    if (key === 'left' || key === 'right') pad.innerHTML = uiIcon('chevron');
    pads.set(key, pad);
  }

  const contacts = new Map();
  const pressed = new Set();
  const events = new AbortController();
  const listen = (el, name, fn) => el.addEventListener(name, fn, {signal: events.signal});
  function sync() {
    const held = new Set(contacts.values());
    // Opposite pedals behave like a stop, never an unexpected gear change.
    if (held.has('brake') || (held.has('gas') && held.has('reverse'))) {
      held.delete('gas');
      held.delete('reverse');
      held.add('brake');
    }
    if (held.has('left') && held.has('right')) {
      held.delete('left');
      held.delete('right');
    }
    for (const [key, pad] of pads) {
      const down = held.has(key);
      if (down === pressed.has(key)) continue;
      if (down) pressed.add(key);
      else pressed.delete(key);
      pad.setAttribute('aria-pressed', String(down));
      setKey(key, down);
    }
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
    contacts.set(event.pointerId, pad.dataset.touchKey);
    sync();
  });
  const release = event => {
    if (contacts.delete(event.pointerId)) sync();
  };
  // A platform may cancel a pending capture before its first move. Catch
  // that finger outside the original button as well.
  listen(window, 'pointermove', event => {
    const key = contacts.get(event.pointerId);
    if (!key || !refresh()) return;
    if (!event.target.hasPointerCapture?.(event.pointerId)) return release(event);
    // Slide across a pair without releasing. Lifting the thumb is required
    // to enter reverse or use the handbrake, even if it drifts up the glass.
    const next = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-touch-key]')?.dataset.touchKey;
    if ((key === 'left' && next === 'right') || (key === 'right' && next === 'left') ||
        (key === 'gas' && next === 'brake') || (key === 'brake' && next === 'gas')) {
      contacts.set(event.pointerId, next);
      sync();
    }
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
    clear, refresh,
    dispose() {
      clear();
      events.abort();
      handbrake.remove();
      home.append(controls);
      layer.remove();
    }
  };
}
