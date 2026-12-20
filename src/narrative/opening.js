import {MathUtils} from 'three';
import {createOpeningLens} from './opening-lens.js';
import {OPENING_LINES} from './lines.js';

const {smoothstep} = MathUtils;
export const BEATS = Object.freeze([0, 5, 10, 13, 16, 24, 26.5, 29, 32]);
const DURATION = BEATS.at(-1);
const TURN_KEY = 24.35;

export function openingCue(t) {
  const time = MathUtils.clamp(t, 0, DURATION);
  const beat = BEATS.findLastIndex(at => at <= time && at < DURATION) + 1;
  const line = OPENING_LINES.find(({start, end}) => start <= time && time < end);
  // Her last answer has a 700 ms hesitation. Let the rest of the thought
  // appear when she resumes, without starting a second sound or fetch.
  const caption = line?.id === 'A13'
    ? (time < 29.19 ? 'I think…' : line.text.slice('I think '.length)) : line?.text;
  return {
    time, beat, line, caption,
    shade: 1 - smoothstep(time, .04, 1.65),
    title: smoothstep(time, 29.1, 29.55) * (1 - smoothstep(time, 31.35, 31.95)),
    rain: 1 - smoothstep(time, 28.85, 31.7)
  };
}

export function createOpening({
  app, cockpit, audio, sound, reducedMotion, getView, setView, cut, finish
}) {
  const layer = document.createElement('section');
  layer.className = 'recollection';
  layer.hidden = true;
  layer.tabIndex = -1;
  layer.setAttribute('aria-label', 'Elsewhere opening');
  layer.innerHTML = `<div class="recollection-shade" aria-hidden="true"></div>
    <div class="recollection-title" hidden>Elsewhere</div>
    <button type="button" class="recollection-skip"><kbd>Esc</kbd> Skip</button>`;
  const [shade, title, button] = layer.children;
  app.append(layer);
  const glass = cockpit.glazing;
  const lens = createOpeningLens();
  let cue = openingCue(0), active = false, replay = false, disposed = false;
  let preferred, priorWipers, started, sweeping, returning, previousAngle;
  let held = false, blurred = false, discardDelta = false;
  let still, previousTick, wake;

  function hold() {
    const next = document.hidden || blurred;
    if (!active || next === held) return;
    held = next;
    // requestAnimationFrame need not run at all while the page is hidden.
    discardDelta = !held;
    audio.holdRecollection(held);
  }
  function blur() { blurred = true; hold(); }
  function focus() { blurred = false; hold(); }

  function prepare() {
    if (!active && !disposed) return sound.prepare?.(OPENING_LINES[0]);
  }

  function start({replay: again = false} = {}) {
    if (disposed || active) return false;
    active = true;
    previousTick = performance.now();
    replay = again;
    started = sweeping = returning = blurred = held = discardDelta = false;
    previousAngle = 0;
    preferred = getView();
    priorWipers = glass.state.wiperMode;
    glass.setWiperMode('Off');
    still = reducedMotion.matches;
    // Select the landing rig under the entrance fade. Reset a parked orbit
    // before a replay, so the dolly cannot traverse the side of the sedan.
    if (!still && (replay || preferred !== 'third-person')) setView('third-person');
    else cut();
    audio.rearmIgnition();
    // Keep the one phrase decoded during the existing audio readiness gate.
    sound.stop({keep: OPENING_LINES[0]});
    sound.prepare?.(OPENING_LINES[0]);
    cue = openingCue(0);
    layer.hidden = false;
    app.classList.add('opening-active');
    layer.focus({preventScroll: true});
    document.addEventListener('visibilitychange', hold);
    window.addEventListener('blur', blur);
    window.addEventListener('focus', focus);
    drawCue();
    sound.opening(0);
    hold();
    return true;
  }

  function end(skipped) {
    if (!active) return;
    active = false;
    if (wake !== undefined) window.clearInterval(wake);
    wake = undefined;
    document.removeEventListener('visibilitychange', hold);
    window.removeEventListener('blur', blur);
    window.removeEventListener('focus', focus);
    if (held) audio.holdRecollection(false);
    held = false;
    sound.stop();
    sound.opening(null);
    audio.finishIgnition();
    cockpit.reachKey?.(0);
    glass.recollect();
    if (glass.state.wiperMode !== priorWipers) glass.setWiperMode(priorWipers);
    layer.hidden = true;
    app.classList.remove('opening-active');
    if (skipped && getView() !== preferred) setView(preferred);
    else if (skipped) cut();
    if (!disposed) finish({replay, skipped});
  }
  const skip = () => end(true);
  button.addEventListener('click', skip);

  function drawCue() {
    // The existing barrel turns on the actual ignition clock. Anticipate it
    // with the left hand, then release once the starter springs back.
    cockpit.reachKey?.(smoothstep(cue.time, 23.75, 24.31) * (1 - smoothstep(cue.time, 25.44, 26.09)));
    layer.toggleAttribute('data-quiet', cue.time > 4);
    shade.hidden = cue.shade === 0;
    if (!shade.hidden) shade.style.opacity = String(cue.shade);
    title.hidden = cue.title === 0;
    if (!title.hidden) title.style.opacity = String(cue.title);
    glass.recollect(cue.rain);
  }

  // A blocked compositor can withhold animation callbacks for seconds while
  // Web Audio continues. Only live playback needs this fallback. Both clocks
  // sample the same timestamp and the timer never submits a frame.
  function tick() {
    if (!active || held) return;
    if (wake === undefined) wake = window.setInterval(() => {
      if (performance.now() - previousTick >= 32) tick();
    }, 40);
    const now = performance.now();
    let dt = Math.min((now - previousTick) / 1000, .24);
    previousTick = now;
    // If even the main thread froze, breathe between phrases instead of
    // cutting off the next word or jumping forward several metres at once.
    if (dt >= .045) {
      const next = OPENING_LINES.find(line => line.start > cue.time);
      if (next && cue.time + dt - next.start >= .045) dt = next.start - cue.time;
    }
    advance(dt);
  }

  function advance(dt) {
    if (!active || held) return;
    if (discardDelta) { discardDelta = false; return; }
    if (!Number.isFinite(dt) || dt <= 0) return;
    const last = cue;
    cue = openingCue(last.time + dt);
    const t = cue.time;
    if (t >= DURATION) return end(false);
    if (last.beat < 8 && cue.beat === 8) glass.setWiperMode(priorWipers);
    drawCue();
    sound.opening(t);
    if (cue.line !== last.line) {
      if (cue.line) {
        // Preserve the opening consonant on ordinary frame boundaries. Seek
        // only if a stall put the picture meaningfully ahead of the sound.
        const late = t - cue.line.start;
        sound.say(cue.line, 'dialogue', late < .045 ? 0 : late);
      }
      else sound.cancel();
    }
    if (cue.line && cue.caption !== last.caption && cue.caption !== cue.line.text) sound.setCaption?.(cue.caption);
    if (cue.line !== last.line || dt > .32) sound.prepare?.(OPENING_LINES.find(line => line.start > t));
    // A long frame skips expired sounds instead of stacking them on resume.
    const crossed = at => last.time < at && at <= t && t - at < .32;
    if (crossed(.04)) sound.fx('record', .60);
    if (crossed(1.86)) sound.fx('breath', .23);
    if (crossed(7.04)) sound.fx('drop', .29);
    if (crossed(23.78)) sound.fx('fabric', .36);
    if (crossed(24.16)) sound.fx('key', .58);
    if (!started && t >= TURN_KEY) {
      started = true;
      if (t < BEATS[6]) void audio.startEngine({recollection: true});
      else audio.finishIgnition();
    }
    if (cue.beat === 7) {
      if (!sweeping) {
        sweeping = true;
        glass.control(true);
        sound.fx('wipe', .66);
      }
      // Read the same crank that stamps the clearing texture. Wait for its
      // real reversal even if GPU backpressure delayed a rendered frame.
      const angle = glass.sweep;
      if (!returning && angle < previousAngle) {
        returning = true;
        sound.fx('return', .66);
      }
      previousAngle = angle;
    }
  }

  return {
    prepare, start, skip, stop: skip, advance, tick,
    frame(camera, car) {
      if (active && !still) lens(camera, car, cue.time, replay);
    },
    dispose() {
      disposed = true;
      end(true);
      layer.remove();
    },
    get active() { return active; },
    get held() { return held; },
    get time() { return active ? cue.time : null; },
    get cabin() { return still ? preferred === 'cockpit' : cue.time >= 14.7 && cue.time < 25.45; },
    get state() {
      return {active, held, replay, time: cue.time, beat: cue.beat, started,
        sweeping, returning, preferred, line: active ? cue.line?.id : undefined};
    }
  };
}
