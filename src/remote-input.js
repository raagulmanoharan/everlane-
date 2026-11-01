// Input loss must stop the car promptly. The return-path heartbeat can be
// delayed by rendering or Wi-Fi without invalidating otherwise fresh inputs.
export const INPUT_TIMEOUT = 900;
export const LEASE_TIMEOUT = 4000;
export const STATUS_TIMEOUT = 4000;
export const PROTOCOL_VERSION = 1;
export const PEDALS = ['gas', 'brake', 'reverse', 'handbrake'];
const drivingKeys = [...PEDALS, 'left', 'right'];
const stopped = Object.freeze({steering:0, gas:0, reverse:0, brake:1, handbrake:0, has:name=>name==='brake'});

export function validInput(frame) {
  return frame?.type === 'input' && frame.v === PROTOCOL_VERSION
    && Number.isSafeInteger(frame.seq) && frame.seq >= 0
    && Number.isSafeInteger(frame.epoch) && frame.epoch > 0
    && Number.isFinite(frame.lease) && typeof frame.active === 'boolean'
    && Number.isFinite(frame.steering) && Math.abs(frame.steering) <= 1
    && (frame.horn===undefined || typeof frame.horn==='boolean')
    && PEDALS.every(key=>Number.isFinite(frame[key]) && frame[key]>=0 && frame[key]<=1);
}

/** Wall-clock watchdog, independent of simulation time or pause state. */
export function createRemoteInput() {
  let connected=false, armed=false, blocked=false, holdBrake=false, epoch=0, sequence=-1;
  let lastInput=-Infinity, lastLease=0, reason='idle', value=stopped;
  function disarm(why, hold=holdBrake) {
    if (armed || reason!==why) epoch++;
    armed=false; holdBrake=hold; reason=why; value=stopped;
  }
  function setBlocked(next) {
    if (blocked===next) return;
    blocked=next;
    if (connected) disarm(next?'desktop-paused':'ready', holdBrake || armed);
  }
  function expire(now) {
    if (armed && now-lastInput>INPUT_TIMEOUT) disarm('signal-lost', true);
  }
  return {
    connect() { connected=true; sequence=-1; lastInput=-Infinity; disarm(blocked?'desktop-paused':'ready'); epoch++; },
    disconnect() { connected=false; disarm('disconnected', holdBrake || armed); },
    setBlocked,
    takeover() { if (connected || holdBrake) disarm('keyboard', false); },
    receive(frame, now) {
      expire(now);
      if (!connected || blocked || !validInput(frame) || frame.seq<=sequence || frame.epoch!==epoch
        || frame.lease>lastLease || now-frame.lease<0 || now-frame.lease>LEASE_TIMEOUT) return false;
      sequence=frame.seq;
      if (!frame.active) { if (armed) disarm('phone-paused', true); return false; }
      // An explicit re-arm starts with released pedals. Late/stuck gas cannot resume driving.
      if (!armed && (frame.horn || PEDALS.some(key=>frame[key]!==0))) return false;
      armed=true; holdBrake=false; reason='driving'; lastInput=now;
      value={...frame, has:name=>name==='horn'?!!frame.horn:PEDALS.includes(name) && frame[name]>0};
      return true;
    },
    sample(keys, now, isBlocked=false) {
      setBlocked(isBlocked); expire(now);
      if (drivingKeys.some(key=>keys.has(key))) { this.takeover(); return keys; }
      return !blocked && armed ? {...value,has:name=>value.has(name)||(name==='horn'&&keys.has(name))} : holdBrake ? stopped : keys;
    },
    status(now) {
      expire(now); lastLease=now;
      return {type:'status', v:PROTOCOL_VERSION, connected, armed, blocked, epoch, lease:now, reason};
    },
    get state() { return {connected, armed, blocked, reason, epoch}; },
  };
}
