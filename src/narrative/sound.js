import {FOLEY, makeFoley} from './foley.js';
import {isPassengerLine} from './lines.js';

const unit = n => Math.max(0, Math.min(1, Number.isFinite(n) ? n : 0));
const channelOf = line => line?.id?.startsWith('R') ? 'radio' : 'dialogue';
function ramp(t, from, to) {
  const x = unit((t - from) / (to - from));
  return x * x * (3 - 2 * x);
}

// Measure the dry mono take once, before playback. Leave breathing and the
// quiet between words still. The rig already smooths its jaw every frame.
export function speechEnvelope(samples, rate) {
  const block = Math.round(rate * .03);
  const values = new Float32Array(Math.ceil(samples.length / block));
  for (let i = 0; i < values.length; i++) {
    const begin = i * block, end = Math.min(samples.length, begin + block);
    let energy = 0;
    for (let j = begin; j < end; j++) energy += samples[j] * samples[j];
    const rms = Math.sqrt(energy / (end - begin));
    values[i] = unit((rms - .007) / .17) ** .6;
  }
  const duration = samples.length / rate;
  return t => {
    if (t < 0 || t >= duration) return 0;
    const position = Math.max(0, t / .03 - .5);
    const i = Math.floor(position);
    return values[i] + (position - i) * ((values[i + 1] ?? values[i]) - values[i]);
  };
}

// No player, context or network request is created at boot. Authored effects
// and replacement recordings share the driving game's gesture gate, master
// volume, limiter and suspension clock. Missing takes are captions only.
export function createNarrativeSound({app, audio, fetcher = globalThis.fetch}) {
  const caption = document.createElement('div');
  caption.className = 'story-voice';
  caption.hidden = true;
  caption.setAttribute('role', 'status');
  caption.setAttribute('aria-atomic', 'true');
  caption.innerHTML = '<small></small><span></span>';
  app.append(caption);

  const levels = {dialogue: 1, radio: 1, effects: 1};
  const buffers = new Map(), contacts = new Set(), beds = new Map();
  let bus, channels, current, prepared, disposed = false, captions = true, hidden = false;
  let starts = 0, failures = 0, step = 0, lastSwell = -Infinity, clarity = 0;
  const mixState = {weather: 1, vehicle: 1, ambience: 1, window: 0, rainFloor: 0};

  function connect() {
    if (disposed) return false;
    const next = audio.getBus();
    if (next?.context.state !== 'running') return false;
    bus = next;
    if (!channels) {
      channels = {};
      for (const key of Object.keys(levels)) {
        const gain = bus.context.createGain();
        gain.gain.value = levels[key];
        channels[key] = gain;
        gain.connect(bus.destination);
      }
    }
    return true;
  }
  function setVolume(channel, value) {
    if (disposed || !Object.hasOwn(levels, channel)) return;
    levels[channel] = unit(value);
    const gain = channels?.[channel];
    if (gain) gain.gain.setTargetAtTime(levels[channel], gain.context.currentTime, .018);
    if (!levels[channel]) dropMuted();
    if (channel === 'radio') reception();
  }
  function visibility() {
    caption.hidden = !captions || hidden || !current;
  }
  function player(buffer, channel, level, pan, {offset = 0, duration, rate = 1, loop = false, hz} = {}) {
    const context = bus.context, nodes = [];
    const source = context.createBufferSource(), gain = context.createGain();
    nodes.push(source, gain);
    source.buffer = buffer;
    source.loop = loop;
    source.playbackRate.value = rate;
    gain.gain.value = level;
    let output = source, filter;
    if (hz) {
      filter = context.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = hz;
      filter.Q.value = .72;
      nodes.push(filter);
      output.connect(filter);
      output = filter;
    }
    output.connect(gain);
    output = gain;
    if (pan && context.createStereoPanner) {
      const panner = context.createStereoPanner();
      panner.pan.value = pan;
      nodes.push(panner);
      output.connect(panner);
      output = panner;
    }
    output.connect(channels[channel]);
    function release() {
      contacts.delete(voice);
      for (const node of nodes) node.disconnect();
      source.onended = null;
    }
    const voice = {
      gain: gain.gain, filter,
      stop() {
        if (!source.onended) return;
        source.stop();
        release();
      }
    };
    source.onended = release;
    if (duration === undefined) source.start(0, offset);
    else source.start(0, offset, duration);
    return voice;
  }

  // Aborting fetch also invalidates a decode already running in Web Audio.
  // Drop our references immediately even if the browser settles it later.
  function releaseTake(take) {
    if (!take) return;
    take.request.abort();
    take.clip = take.envelope = null;
  }
  function silence() {
    if (!current) return;
    current.waiting = false;
    current.voice?.stop();
    releaseTake(current.take);
    current.take = current.voice = null;
    if (current.channel === 'radio') {
      beds.get('carrier')?.stop();
      beds.delete('carrier');
    }
  }
  function cancel() {
    silence();
    current = null;
    caption.hidden = true;
  }
  const muted = channel => !levels[channel] || bus?.destination.gain?.value === 0;
  function dropMuted() {
    if (prepared && muted(prepared.channel)) prepare();
    if (current && muted(current.channel)) silence(); // retain caption and clock
  }
  async function decode(take, line, context) {
    const {signal} = take.request;
    try {
      const response = await fetcher(line.file, {signal});
      if (signal.aborted) return;
      if (!response.ok) throw Error('Missing take');
      if (Number(response.headers?.get('Content-Length')) > 768000) throw Error('Oversize take');
      const bytes = await response.arrayBuffer();
      if (signal.aborted) return;
      if (!bytes.byteLength || bytes.byteLength > 768000) throw Error('Invalid take size');
      const clip = await context.decodeAudioData(bytes);
      if (signal.aborted || context.state === 'closed' || muted(take.channel)) return;
      if (take.channel === 'dialogue' && isPassengerLine(line))
        take.envelope = speechEnvelope(clip.getChannelData(0), clip.sampleRate);
      take.clip = clip;
    } catch {
      if (!signal.aborted) failures++;
    }
  }
  function requestTake(line, channel) {
    const take = {id: line.id, file: line.file, channel, request: new AbortController()};
    take.ready = decode(take, line, bus.context);
    return take;
  }
  function audible(line, channel) {
    return line?.recorded && line.file && connect() && !muted(channel);
  }
  // A single future take, separate from the speaking one. Preparation never
  // schedules a source. Passing no line releases an abandoned encounter.
  function matches(take, line, channel) {
    return take && take.id === line.id && take.file === line.file && take.channel === channel;
  }
  function prepare(line, channel = channelOf(line)) {
    const enabled = audible(line, channel);
    if (enabled && matches(prepared, line, channel)) return prepared.ready;
    releaseTake(prepared);
    prepared = null;
    if (!enabled) return;
    if (matches(current?.take, line, channel)) return current.take.ready;
    prepared = requestTake(line, channel);
    return prepared?.ready;
  }
  function playTake(cue) {
    const {line, channel, take, offset, at} = cue;
    const {context} = bus;
    if (cue !== current || !take?.clip || context.state === 'closed' || muted(channel)) return;
    try {
      // Never play late audio over another phrase. The context clock pauses
      // on blur even when networking or decoding continues in the background.
      const seek = offset + (context.currentTime - at);
      const duration = Math.min(take.clip.duration, line.seconds) - seek;
      if (duration <= 0) return;
      const radio = channel === 'radio';
      // Two seats across a table. Keep both close to centre for headphones
      // and rely on the performances for separation on a mono speaker.
      const pan = line.id[0] === 'A' ? (line.speaker === 'Researcher' ? -.13 : .12)
        : radio ? -.2 : line.speaker === 'Driver' ? .09 : -.3;
      cue.voice = player(take.clip, channel, radio ? .94 : 1, pan, {
        offset: seek, duration, hz: radio ? 1190 : 0
      });
      if (radio) reception();
      starts++;
    } catch {
      failures++;
    }
  }
  function speak(cue) {
    cue.at = bus.context.currentTime;
    if (matches(prepared, cue.line, cue.channel)) {
      cue.take = prepared;
      prepared = null;
    } else cue.take = requestTake(cue.line, cue.channel);
    if (cue.take.clip) playTake(cue);
    else void cue.take.ready.then(() => playTake(cue));
  }
  // Safari can return the audio device in the middle of a caption. Only
  // join the part still on screen. A mute, failed download, skip or expired
  // line never schedules a retry, and a locked device does no network work.
  function recover(offset) {
    if (audio.interrupted) return;
    current.waiting = false;
    if (offset >= current.line.seconds || !audible(current.line, current.channel)) return;
    current.offset = Math.max(current.offset, offset);
    speak(current);
  }
  function say(line, channel = channelOf(line), offset = 0) {
    if (disposed || !line || offset >= line.seconds) return;
    cancel();
    if (channel !== 'radio') channel = 'dialogue';
    const enabled = audible(line, channel);
    if (!enabled || !matches(prepared, line, channel)) prepare();
    current = {line, channel, offset, remaining: line.seconds - offset};
    caption.firstChild.textContent = line.id[0] === 'A' ? '' : line.speaker;
    caption.lastChild.textContent = line.text;
    visibility();
    if (channel === 'radio') reception();
    if (enabled) speak(current);
    else current.waiting = line.recorded && !muted(channel) && audio.interrupted;
  }
  function update(dt) {
    if ((current?.waiting || current?.take || prepared || beds.has('carrier')) && bus?.destination.gain?.value === 0)
      dropMuted();
    if (current && dt > 0) {
      current.remaining -= dt;
      if (current.remaining <= 0) cancel();
      else if (current.waiting) recover(current.line.seconds - current.remaining);
    }
  }

  function fx(id, level = 1) {
    if (!Object.hasOwn(FOLEY, id) || !connect() || contacts.size >= 6 || !(level > 0) || muted('effects')) return false;
    // A source holds its buffer through playback even after cache eviction.
    const buffer = buffers.get(id) ?? makeFoley(bus.context, id);
    buffers.delete(id);
    if (buffers.size >= 8) buffers.delete(buffers.keys().next().value);
    buffers.set(id, buffer);
    const rate = id === 'step' ? [1, .914, 1.077, .968][step++ % 4] : 1;
    contacts.add(player(buffer, 'effects', unit(level), FOLEY[id].pan, {rate}));
    return true;
  }
  function bed(id, gain, pan, hz, rate, channel = 'effects') {
    let loop = beds.get(id);
    if (!loop && gain > 0 && bus.noise) {
      loop = player(bus.noise, channel, 0, pan, {loop: true, hz, rate});
      beds.set(id, loop);
    }
    if (!loop) return;
    if (!(gain > 0)) {
      loop.stop();
      beds.delete(id);
    } else loop.gain.setTargetAtTime(gain, bus.context.currentTime, .13);
  }
  function reception() {
    // Only a speaking receiver opens its noise gate. The signal improves on
    // the dome approach even when the corresponding take is still missing.
    if (current?.channel !== 'radio' || !connect() || muted('radio')) return;
    bed('carrier', .021 * (1 - clarity) ** 2, -.2, 1720, 1.13, 'radio');
    const filter = current.voice?.filter;
    if (!filter) return;
    const now = bus.context.currentTime;
    filter.frequency.setTargetAtTime(1190 + 670 * clarity, now, .08);
    filter.Q.setTargetAtTime(.72 - .48 * clarity, now, .08);
  }
  function setSignal(value) {
    const next = unit(value);
    if (Math.abs(next - clarity) < .005 && next !== 0 && next !== 1) return;
    if (next === clarity) return;
    clarity = next;
    reception();
  }
  function mix({window = 0, sea = 0, speed = 0, rain = 0, decline = 0} = {}) {
    if (disposed) return;
    const open = unit(window);
    const ambience = 1 - unit(decline);
    mixState.window = open;
    mixState.ambience = ambience;
    audio.setNarrativeMix(mixState);
    // The real rain processor already opens towards the left, independently
    // of its door sensor. Wind and breakers get through that same aperture.
    if ((!open && !beds.has('wind')) || !connect()) return;
    const now = bus.context.currentTime;
    if (open && now - lastSwell < .066) return;
    lastSwell = now;
    const surf = open * unit(sea) * ambience;
    const swell = .72 + .16 * Math.sin(now * .86) + .12 * Math.sin(now * .49);
    bed('wind', open * (.039 + .069 * unit(Math.abs(speed) / 90) + .014 * unit(rain)), -.68, 155, .82);
    bed('surf', surf * (.12 + .195 * swell), -.51, 249, .57);
    bed('spray', surf * (.009 + .041 * swell ** 3), -.71, 1270, .95);
  }
  function opening(t) {
    if (disposed) return;
    const active = t != null;
    if (active && current?.waiting && current.line.start != null) recover(t - current.line.start);
    // Let distant rain emerge underneath the interview and open out as
    // the lens clears the rear screen. Keep the last reply above the idle.
    mixState.weather = active ? .15 + .45 * ramp(t, 2.5, 10.35) + .4 * ramp(t, 28.9, 32) : 1;
    mixState.vehicle = active ? .42 * ramp(t, 24.18, 24.89) + .39 * ramp(t, 24.98, 25.69)
      + .19 * ramp(t, 30.9, 32) : 1;
    mixState.ambience = active ? .28 * ramp(t, .45, 6.2) + .72 * ramp(t, 25.2, 31.95) : 1;
    mixState.rainFloor = active ? .68 * (1 - ramp(t, 28.85, 31.7)) : 0;
    mixState.window = 0;
    audio.setNarrativeMix(mixState);
    if (active && connect()) bed('room', .073 * (1 - ramp(t, 7.31, 13.75)), 0, 195, .72);
  }
  function stop({keep} = {}) {
    cancel();
    if (prepared && prepared.file !== keep?.file) prepare();
    for (const voice of contacts) voice.stop();
    for (const voice of beds.values()) voice.stop();
    beds.clear();
    lastSwell = -Infinity;
  }
  function dispose() {
    if (disposed) return;
    stop();
    audio.setNarrativeMix();
    for (const channel of Object.values(channels || {})) channel.disconnect();
    buffers.clear();
    caption.remove();
    disposed = true;
  }
  return {
    say, prepare, cancel, update, fx, foley: fx, mix, opening, stop, dispose, setVolume, setSignal,
    get speechLevel() {
      if (!current?.voice || !current.take.envelope) return undefined;
      return current.take.envelope(current.offset + (bus.context.currentTime - current.at));
    },
    hide(value) { hidden = value; visibility(); },
    setCaption(text) { if (current) caption.lastChild.textContent = text; },
    setCaptions(value) { captions = value; visibility(); },
    get state() {
      return {line: current?.line.id, caption: caption.hidden ? '' : caption.lastChild.textContent,
        channel: current?.channel, starts, failures, contacts: contacts.size, cachedEffects: buffers.size,
        beds: [...beds.keys()], mix: {...mixState}, levels: {...levels}, clarity};
    }
  };
}
