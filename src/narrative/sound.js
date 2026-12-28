import {FOLEY, makeFoley} from './foley.js';
import {isPassengerLine} from './v6-lines.js';

const unit = n => Math.max(0, Math.min(1, Number.isFinite(n) ? n : 0));
const channelOf = line => line?.id?.startsWith('R') ? 'radio' : 'dialogue';
// Five mono cells share a single download and decoder. See
// tools/field-audio/boarding.py for the licensed source takes and timings.
const doorCuts = {hinge:0,seat:.64,door:1.28,buckle:1.92,unbuckle:1.92,key:2.56};
// A lighter pull, heavier step and a checked door for the silent arrival.
// Use the same hardware but avoid copying the first rider's timing.
const quietEntry = {hinge:[.76,.93],seat:[1,.87],door:[.64,.91],buckle:[.79,1.09]};
function ramp(t, from, to) {
  const x = unit((t - from) / (to - from));
  return x * x * (3 - 2 * x);
}

// Some of the older takes have a short impulse, then digital silence,
// ahead of the first phoneme. Leave immediate consonants alone. This
// touches only the first 20 ms of a freshly decoded mono clip.
export function trimSlate(samples,rate){
  const head=Math.round(.009*rate),end=Math.round(.020*rate);
  if(samples.length<end)return;
  let peak=0,gap=0;
  for(let i=0;i<head;i++)peak=Math.max(peak,Math.abs(samples[i]));
  for(let i=head;i<end;i++)gap=Math.max(gap,Math.abs(samples[i]));
  if(gap<.009&&peak>Math.max(.004,gap*6)){
    samples.fill(0,0,head);
    for(let i=head;i<end;i++)samples[i]*=ramp(i,head,end);
  }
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
  let bus, channels, current, prepared, lastWord, disposed = false, captions = true, hidden = false;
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
    caption.hidden = !captions || hidden || !current || !current.line.text;
  }
  function player(buffer, channel, level, pan, {offset = 0, when = 0, duration, rate = 1, loop = false, hz, cutoff} = {}) {
    const context = bus.context, nodes = [];
    const source = context.createBufferSource(), gain = context.createGain();
    nodes.push(source, gain);
    source.buffer = buffer;
    source.loop = loop;
    source.playbackRate.value = rate;
    gain.gain.value = level;
    // Taper the decoded edit, including mid-word resume and cue trims.
    // Foley transients (in particular the shutter) must stay intact.
    if(channel==='dialogue'&&duration>.052&&gain.gain.linearRampToValueAtTime){
      const start=Math.max(when,context.currentTime);
      gain.gain.setValueAtTime(0,start);
      gain.gain.linearRampToValueAtTime(level,start+.009);
      gain.gain.setValueAtTime(level,start+duration-.026);
      gain.gain.linearRampToValueAtTime(0,start+duration);
    }
    let output = source, filter;
    if (hz || cutoff) {
      filter = context.createBiquadFilter();
      filter.type = cutoff ? 'lowpass' : 'bandpass';
      filter.frequency.value = cutoff || hz;
      filter.Q.value = cutoff ? -.5 : .72;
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
      if(lastWord===voice)lastWord=null;
      contacts.delete(voice);
      for (const node of nodes) node.disconnect();
      source.onended = null;
    }
    const voice = {
      gain: gain.gain, filter,
      get playing(){return !!source.onended;},
      stop() {
        if (!source.onended) return;
        source.stop();
        release();
      }
    };
    source.onended = release;
    if (duration === undefined) source.start(when, offset);
    else source.start(when, offset, duration);
    return voice;
  }

  // Aborting fetch also invalidates a decode already running in Web Audio.
  // Drop our references immediately even if the browser settles it later.
  function releaseTake(take) {
    if (!take) return;
    take.scheduled?.stop();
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
  // A late render can close a caption while the audio device is still
  // sounding the last consonant. Let the bounded source reach its own end.
  // There is at most one such voice, stopped on pause or the next take.
  function finishPhrase(){
    const voice=current?.voice;
    if(current)current.voice=null;
    cancel();
    if(voice?.playing)lastWord=voice;
  }
  function cancel() {
    lastWord?.stop();
    lastWord=null;
    silence();
    current = null;
    caption.hidden = true;
  }
  const muted = channel => !levels[channel] || bus?.destination.gain?.value === 0;
  function dropMuted() {
    if(lastWord&&muted('dialogue'))lastWord.stop();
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
      if (take.channel === 'dialogue' && line.file.startsWith('/audio/story-v6/')) {
        const samples = clip.getChannelData(0);
        trimSlate(samples,clip.sampleRate);
        if(isPassengerLine(line)) take.envelope = speechEnvelope(samples,clip.sampleRate);
      } else if (take.channel === 'dialogue' && (line.seated || (line.cue==='E1' && line.actor==='Elias') || isPassengerLine(line))) {
        take.envelope = speechEnvelope(clip.getChannelData(0), clip.sampleRate);
      }
      take.clip = clip;
    } catch {
      if (!signal.aborted) failures++;
    } finally {
      take.settled = true;
    }
  }
  function requestTake(line, channel) {
    const take = {id: line.id, file: line.file, channel, request: new AbortController(), settled: false};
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
  function preparing(line) {
    return matches(prepared, line, 'dialogue') && !prepared.settled && audible(line, 'dialogue');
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
      const away = line.id==='reveal23' || line.id==='loss08';
      const atDoor=line.id==='photographer01', aside=line.id==='stranger19';
      const pan = line.seated ? -.39 : line.medium==='inside' ? 0 : line.medium==='tape' ? -.12 : radio ? -.2 : atDoor ? -.54 : aside ? -.32 : isPassengerLine(line) ? -.42 :
        away ? -.19 : line.speaker==='Man' ? -.13 : line.speaker==='Driver' ? .08 : .14;
      // First hail is through the side window. Inside the sedan the voice
      // moves to the seat, then leans closer for the final warning.
      // Bring the room into focus over the drive. Keep the relative tone
      // of the two microphones and the two deliberate off-mic remarks.
      const roomHz=line.voice==='researcher' ? 8600 : line.voice==='june' ? 9500 : 0;
      const cutoff=atDoor ? 2650 : radio ? 0 : away ? 3800 : roomHz*(.55+.45*cue.interview);
      const trim = atDoor ? .76 : aside ? .79 : line.id==='photographer10' ? .87 :
        away ? .83 : line.id==='stranger12' ? .83 : line.id==='reveal18' ? 1.13 : 1;
      cue.voice = player(take.clip, channel, radio ? .94 : trim, line.pan??pan, {
        offset: seek, duration, cutoff:line.cutoff||cutoff, hz: radio ? 1190 : 0
      });
      if (radio) reception();
      starts++;
    } catch {
      failures++;
    }
  }
  // Pin the next committed phrase to the audio clock. A slow draw on
  // the main thread should never remove the first word of a sentence.
  function schedule(line,delay){
    if(!matches(prepared,line,'dialogue')||prepared.armed||delay<=0)return;
    const take=prepared,when=bus.context.currentTime+delay;
    take.armed=true;
    void take.ready.then(()=>{
      if(prepared!==take||!take.clip||!audible(line,'dialogue'))return;
      const pan=line.seated?-.39:line.medium==='inside'?0:line.medium==='tape'?-.12:.14;
      try{
        take.scheduled=player(take.clip,'dialogue',1,line.pan??pan,{
          when,cutoff:line.cutoff,duration:Math.min(line.seconds,take.clip.duration)
        });
        starts++;
      }catch{failures++;}
    });
  }
  function speak(cue) {
    cue.at = bus.context.currentTime;
    if (matches(prepared, cue.line, cue.channel)) {
      cue.take = prepared;
      prepared = null;
    } else cue.take = requestTake(cue.line, cue.channel);
    if(cue.take.scheduled){
      cue.voice=cue.take.scheduled;
      cue.take.scheduled=null;
    }else if (cue.take.clip) playTake(cue);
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
  function say(line, channel = channelOf(line), offset = 0, {preparedOnly = false, interview = 1} = {}) {
    if (disposed || !line || offset >= line.seconds) return;
    cancel();
    if (channel !== 'radio') channel = 'dialogue';
    const primed = matches(prepared, line, channel);
    // A missed driving deadline commits to captions for this whole phrase.
    // Abort the request so it can never join partway through a word.
    const enabled = audible(line, channel) && (!preparedOnly || primed && prepared.clip);
    if (!enabled || !primed) prepare();
    current = {line, channel, offset, remaining: line.seconds - offset,
      interview: line.start == null ? unit(interview) : 0};
    caption.className = line.file?.startsWith('/audio/story-v6/') ? 'story-voice memory-line' : 'story-voice';
    if(line.role)caption.className+=' hour-line';
    caption.firstChild.textContent = line.role||'';
    caption.lastChild.textContent = line.text;
    visibility();
    if (channel === 'radio') reception();
    if (enabled) speak(current);
    else current.waiting = !preparedOnly && line.recorded && !muted(channel) && audio.interrupted;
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

  let carTake,contactRequest,aperture=0,quietArrival=false;
  async function prepareBoarding(id){
    quietArrival=id==='stranger';
    if(carTake||contactRequest||!connect()||muted('effects'))return;
    const request=contactRequest=new AbortController();
    try{
      const response=await fetcher('/assets/field-audio/boarding.mp3',{signal:request.signal});
      if(!response.ok||Number(response.headers?.get('Content-Length'))>32768)return;
      const bytes=await response.arrayBuffer();
      if(bytes.byteLength>32768||request.signal.aborted)return;
      const take=await bus.context.decodeAudioData(bytes);
      if(!request.signal.aborted&&take.duration>=3.07&&take.duration<3.2)carTake=take;
    }catch{
      // Keep the procedural fallback if the connection or decoder fails.
    }finally{if(contactRequest===request)contactRequest=null;}
  }
  function passengerDoor(angle){
    const open=unit(Math.sin(angle));
    if(open!==aperture)audio.setPassengerDoor?.(aperture=open);
  }
  function releaseBoarding(){
    passengerDoor(0);
    contactRequest?.abort();contactRequest=carTake=null;
  }
  function fx(id, level = 1, pan = FOLEY[id]?.pan, delay = 0) {
    if (!Object.hasOwn(FOLEY, id) || !connect() || contacts.size >= 6 || !(level > 0) || muted('effects')) return false;
    const when=delay>0?bus.context.currentTime+delay:0;
    if(carTake&&Object.hasOwn(doorCuts,id)){
      const trim=quietArrival?quietEntry[id]:null;
      contacts.add(player(carTake,'effects',unit(level)*(trim?.[0]??1),pan,
        {when,offset:doorCuts[id],duration:id==='key'?.51:.635,rate:id==='unbuckle'?1.13:trim?.[1]??1}));
      return true;
    }
    // A source holds its buffer through playback even after cache eviction.
    const buffer = buffers.get(id) ?? makeFoley(bus.context, id);
    buffers.delete(id);
    if (buffers.size >= 8) buffers.delete(buffers.keys().next().value);
    buffers.set(id, buffer);
    const rate = id === 'step' ? [1, .914, 1.077, .968][step++ % 4] : 1;
    contacts.add(player(buffer, 'effects', unit(level), pan, {rate,when}));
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
  let weatherScale=1,engineScale=1;
  function fade(weather,engine,output) {
    mixState.weather=weatherScale=weather;
    mixState.vehicle=engineScale=engine;
    audio.setNarrativeMix(mixState);
    audio.storyOutput?.(output);
  }
  function mix({window = 0, sea = 0, speed = 0, rain = 0, decline = 0} = {}) {
    if (disposed) return;
    const open = unit(window);
    const ambience = 1 - unit(decline);
    mixState.weather=weatherScale;
    mixState.vehicle=engineScale;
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
    mixState.weather = active ? ramp(t,10.35,13.8) : 1;
    mixState.vehicle = active ? 0 : 1;
    mixState.ambience = active ? ramp(t,10.54,21) : 1;
    mixState.rainFloor = active ? .59*ramp(t,10.35,12.55)*(1-ramp(t,40,45)) : 0;
    mixState.window = 0;
    audio.setNarrativeMix(mixState);
    if (active) room(1 - ramp(t, 10.32, 15.75));
  }
  function room(level, recorder=false) {
    if (disposed || !connect()) return;
    // Low air return, then the smaller motor by the interviewer's chair.
    // Share the existing noise buffer. Both paths close on the same sample
    // when the driver answers, independently of the engine and the weather.
    const gain=unit(level);
    bed('room', .073 * gain, 0, 195, .72);
    bed('transport', recorder ? .012 * gain : 0, -.17, 1230, .93);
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
    releaseBoarding();
    audio.setNarrativeMix();
    for (const channel of Object.values(channels || {})) channel.disconnect();
    buffers.clear();
    caption.remove();
    disposed = true;
  }
  return {
    say, prepare, schedule, preparing, cancel, finishPhrase, update, fade, fx, foley: fx, mix, room, opening, stop, dispose, setVolume, setSignal,
    prepareBoarding, passengerDoor, releaseBoarding, prepareKey:prepareBoarding,
    get speechLevel() {
      if (!current?.voice || !current.take.envelope) return undefined;
      return current.take.envelope(current.offset + (bus.context.currentTime - current.at));
    },
    hide(value) { hidden = value; visibility(); },
    setCaption(text) { if (current) caption.lastChild.textContent = text; },
    setCaptions(value) { captions = value; visibility(); },
    get state() {
      return {line: current?.line.id, caption: caption.hidden ? '' : caption.lastChild.textContent,
        channel: current?.channel, boarding:!!carTake, starts, failures, contacts: contacts.size, cachedEffects: buffers.size,
        beds: [...beds.keys()], mix: {...mixState}, levels: {...levels}, clarity};
    }
  };
}
