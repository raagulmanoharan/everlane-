// Local CC0 takes. The source hashes, edit points and levels live in
// tools/field-audio. Keep long rain loops off the 48/96 kHz device heap.
const root = '/assets/field-audio/';
async function decode(name, channels, seconds, signal) {
  const response = await fetch(root + name + '.mp3', {signal});
  if (!response.ok) throw Error('Missing ' + name);
  const data = await response.arrayBuffer();
  if (signal.aborted || data.byteLength > 150000) throw Error('Invalid ' + name);
  const Decoder = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
  const clip = await new Decoder(channels, 1, 24000).decodeAudioData(data);
  if (clip.numberOfChannels !== channels || Math.abs(clip.duration - seconds) > .09)
    throw Error('Unexpected ' + name + ' duration or layout');
  return clip;
}

export function createRecordedRain(context, destination, fallback) {
  const controller = new AbortController();
  const {signal} = controller;
  const roof = {name:'rain', length:13}, field = {name:'leaves', length:17};
  let failed = false;

  function mix(track, level, pan, fade) {
    track.level = level;
    track.pan = pan;
    if (!track.voice && level <= 0) return;
    if (!track.buffer) {
      if (!track.requested) {
        track.requested = true;
        decode(track.name, 2, track.length + .2, signal).then(buffer => {
          if (signal.aborted || failed) return;
          track.buffer = buffer;
          mix(track, track.level, track.pan, .28);
        }).catch(() => {
          if (signal.aborted || failed) return;
          failed = true;
          release(roof);
          release(field);
          fallback();
        });
      }
      return;
    }
    const now = context.currentTime;
    if (!track.voice) {
      const source = context.createBufferSource(), gain = context.createGain();
      const stereo = track === field && context.createStereoPanner?.();
      source.buffer = track.buffer;
      source.loop = true;
      source.loopStart = .1;
      source.loopEnd = .1 + track.length;
      gain.gain.value = 0;
      source.connect(gain);
      gain.connect(stereo || destination);
      if (stereo) stereo.connect(destination);
      source.start(now, .1 + Math.random() * track.length);
      track.voice = {source, gain, stereo};
    }
    const {gain, stereo} = track.voice;
    if (track.target !== level) {
      gain.gain.setTargetAtTime(level, now, fade);
      track.target = level;
      track.silentAt = level === 0 ? now + fade * 7 : Infinity;
    }
    if (stereo && track.balance !== pan) {
      stereo.pan.setTargetAtTime(pan, now, .07);
      track.balance = pan;
    }
    if (now >= track.silentAt) release(track);
  }
  function release(track) {
    if (!track.voice) return;
    const {source, gain, stereo} = track.voice;
    source.stop();
    source.disconnect();
    gain.disconnect();
    if (stereo) stereo.disconnect();
    track.voice = track.target = track.balance = null;
  }
  return {
    update({rain, inside, shelter, canopy, door}) {
      if (signal.aborted || failed) return;
      // The simulation has already attenuated rainfall under cover. A door
      // admits the actual outside microphone on the left of the cabin.
      const wet = Math.pow(rain, .82);
      const fade = shelter > .05 ? .095 : .18;
      mix(roof, wet * inside * .046, 0, fade);
      mix(field, wet * (inside ? .087 * door : .148 + .023 * canopy),
        inside ? -.58 * door : 0, inside && door ? .07 : fade);
    },
    get state() {
      return {fallback:failed, roof:roof.target || 0, exterior:field.target || 0,
        voices:Number(!!roof.voice) + Number(!!field.voice),
        bytes:8 * ((roof.buffer?.length || 0) + (field.buffer?.length || 0))};
    },
    dispose() {
      controller.abort();
      release(roof);
      release(field);
      roof.buffer = field.buffer = null;
    }
  };
}

// Start each half-sweep from the crank event. There is no free-running
// wiper loop, so switching to intermittent or parking cannot leave it going.
export function createCarFoley(context, destination) {
  const controller = new AbortController();
  let buffer, failed = false, pair = 0;
  const active = new Set();
  const events = {out:0, back:0, switch:0, brake:0};
  const ready = decode('controls', 1, 4, controller.signal).then(clip => {
    if (!controller.signal.aborted) buffer = clip;
  }).catch(() => { failed = !controller.signal.aborted; });

  function play(id, start, length, duration, level, pan, endPan, when) {
    if (!buffer || active.size >= 4 || context.state !== 'running') return;
    const source = context.createBufferSource(), gain = context.createGain();
    const stereo = context.createStereoPanner?.();
    source.buffer = buffer;
    source.playbackRate.value = length / duration;
    gain.gain.value = level;
    source.connect(gain);
    gain.connect(stereo || destination);
    if (stereo) {
      stereo.pan.setValueAtTime(pan, when);
      stereo.pan.linearRampToValueAtTime(endPan, when + duration);
      stereo.connect(destination);
    }
    active.add(source);
    source.onended = () => {
      active.delete(source);
      source.disconnect();
      gain.disconnect();
      stereo?.disconnect();
    };
    source.start(when, start, length);
    events[id]++;
  }
  function stop() {
    for (const voice of active) voice.stop();
    active.clear();
  }
  return {
    ready, stop,
    stroke(back, duration, level, when = context.currentTime) {
      if (!back) pair = 1 - pair;
      const pan = back ? .22 : -.22;
      play(back ? 'back' : 'out', pair * 1.2 + (back ? .70 : .10),
        back ? .475 : .535, duration, level, pan, -pan, when);
    },
    light(on, inside) {
      play('switch', on ? 2.5 : 2.8, .22, .22, inside ? .53 : .23, -.16, -.16, context.currentTime);
    },
    brake(on, inside) {
      const span = on ? .31 : .26;
      play('brake', on ? 3.1 : 3.56, span, span, inside ? .28 : .12, .09, .09, context.currentTime);
    },
    get state(){return {ready:!!buffer, failed, active:active.size, ...events};},
    dispose() { controller.abort(); stop(); buffer = null; }
  };
}
