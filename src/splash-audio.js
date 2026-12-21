import {createWeatherAudio} from './weather-audio.js';
import {SOUND_SPEED} from './storm.js';
import {createCarFoley} from './field-audio.js';
import {playbackSession} from './playback-session.js';

// The splash runs before the game UI is mounted. Read just the sound setting.
function savedVolume() {
  try {
    const qa = new URLSearchParams(location.search).has('qa');
    const {sound} = JSON.parse(localStorage.getItem('everwild.interface.v1' + (qa ? '.qa' : '')));
    if (Number.isFinite(sound)) return Math.max(0, Math.min(1, sound / 100));
  } catch {}
  return .7;
}

// Shared by the native weather fallback on browsers without AudioWorklet.
function noiseBuffer(ctx) {
  const buffer = ctx.createBuffer(2, 24000, 16000);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

export function createSplashAudio({volume} = {}) {
  const session = playbackSession();
  let ctx, master, weather, noise, blades, flash = 0;
  let unlocked = false, hidden = false, disposed = false;
  const sounds = new Set();
  const wet = {rainIntensity: .94, wind: .32, mist: .8, daylight: .25};
  const cabin = {cockpit: true, canopy: .15};
  const enabled = () => unlocked && !disposed && !hidden && volume > 0;
  const playing = () => enabled() && ctx?.state === 'running' && master;
  // The weather stem normally sits beneath the engine and road noise. In
  // the parked cabin it carries the whole scene. Keep headroom for thunder.
  const level = () => 12 * Math.min(1, volume);

  // Repeated gestures may be needed if the browser suspended autoplay.
  async function sync() {
    if (disposed || !unlocked) return;
    try {
      if (!enabled()) {
        session(false);
        if (ctx && ctx.state !== 'closed') {
          master.gain.cancelScheduledValues(ctx.currentTime);
          master.gain.value = 0;
          await ctx.suspend();
        }
        return;
      }
      const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!ctx && !Audio) return;
      session(true);
      if (!ctx) {
        ctx = new Audio();
        master = ctx.createGain();
        master.gain.value = 0;
        const ceiling = ctx.createDynamicsCompressor();
        ceiling.threshold.value = -5;
        ceiling.knee.value = 3;
        ceiling.ratio.value = 12;
        ceiling.attack.value = .002;
        ceiling.release.value = .2;
        master.connect(ceiling);
        ceiling.connect(ctx.destination);
      }
      if (ctx.state !== 'running') await ctx.resume();
      if (!playing()) return;
      master.gain.setTargetAtTime(level(), ctx.currentTime, .08);
      if (!weather) {
        noise = noiseBuffer(ctx);
        weather = createWeatherAudio(ctx, master, {noise});
        blades = createCarFoley(ctx, master);
        await weather.ready;
        if (disposed) return;
        weather.update(wet, cabin);
        if (weather.state.status !== 'fallback') noise = null;
      }
    } catch { // Audio is optional, including in restricted browser contexts.
      if (!playing()) session(false);
    }
  }

  function play(source, end, when, duration) {
    end.connect(master);
    sounds.add(source);
    source.onended = () => {
      sounds.delete(source);
      source.disconnect();
      end.disconnect();
    };
    source.start(when);
    if (duration) source.stop(when + duration);
  }

  function stroke() {
    if (!playing() || !blades) return;
    const start = ctx.currentTime;
    blades.stroke(false, 1.43 * .535, .047, start);
    blades.stroke(true, 1.43 * .465, .042, start + 1.43 * .535);
  }

  async function thunder(delay = 3) {
    if (!playing() || !weather || !Number.isFinite(delay)) return;
    const time = ctx.currentTime;
    try {
      await weather.ready;
      if (!playing()) return;
      delay = Math.max(0, Math.min(12, delay));
      const distance = delay * SOUND_SPEED;
      const event = {id: ++flash, time, distance, seed: Math.floor(Math.random() * 2 ** 32),
        x: (Math.random() - .5) * distance, z: -distance, energy: 1};
      weather.update({...wet, elapsed: ctx.currentTime, storm: {event}}, cabin);
      if (weather.state.status !== 'fallback' || sounds.size >= 6 || time + delay < ctx.currentTime) return;

      // No worklet. A slow double swell with the high end rolled off.
      const source = ctx.createBufferSource(), low = ctx.createBiquadFilter(), gain = ctx.createGain();
      source.buffer = noise;
      source.loop = true;
      source.playbackRate.value = .8 + .2 * Math.random();
      low.type = 'lowpass';
      low.frequency.value = 135;
      low.Q.value = .6;
      source.connect(low);
      low.connect(gain);
      const start = time + delay;
      gain.gain.setValueAtTime(0, start);
      for (const [offset, strength] of [[.7,.042],[1.45,.019],[2.3,.03],[4,.008],[6.4,0]]) {
        gain.gain.linearRampToValueAtTime(strength, start + offset);
      }
      play(source, gain, start, 6.4);
    } catch {}
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    session(false);
    if (!ctx) return;
    const close = async () => {
      try { weather?.dispose(); blades?.dispose(); } catch {}
      for (const source of sounds) {
        try { source.stop(); source.disconnect(); } catch {}
      }
      sounds.clear();
      try { master?.disconnect(); } catch {}
      try { await ctx.close(); } catch {}
      weather = noise = blades = master = ctx = null;
    };
    if (master && ctx.state === 'running' && !hidden && volume > 0) {
      try {
        const now = ctx.currentTime;
        master.gain.cancelScheduledValues(now);
        master.gain.setValueAtTime(master.gain.value, now);
        master.gain.linearRampToValueAtTime(0, now + .04);
        setTimeout(close, 60);
        return;
      } catch {}
    }
    close();
  }

  return {
    unlock() {
      if (disposed) return;
      unlocked = true;
      if (!Number.isFinite(volume)) volume = savedVolume();
      return sync();
    },
    setVolume(value) {
      if (Number.isFinite(value)) volume = Math.max(0, Math.min(1, value));
      return sync();
    },
    setHidden(value) {
      if (hidden === value) return;
      hidden = value;
      return sync();
    },
    stroke, thunder, dispose
  };
}
