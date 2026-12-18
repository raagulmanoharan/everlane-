import {MathUtils, Quaternion, Vector3} from 'three';
import {OPENING_LINES} from './lines.js';

const {smoothstep, lerp} = MathUtils;
export const CUTS = Object.freeze([0, 5, 10, 13, 16, 24, 26.5, 29, 32]);
const DURATION = CUTS.at(-1);
const TURN_KEY = 24.35;

export function openingCue(t) {
  const time = MathUtils.clamp(t, 0, DURATION);
  const shot = CUTS.findLastIndex(at => at <= time && at < DURATION) + 1;
  const u = (time - CUTS[shot - 1]) / (CUTS[shot] - CUTS[shot - 1]);
  return {
    time, shot, u,
    line: OPENING_LINES.find(({start, end}) => start <= time && time < end),
    shade: 1 - smoothstep(time, 4.54, 8.8),
    title: smoothstep(time, 29.1, 29.55) * (1 - smoothstep(time, 31.35, 31.95)),
    mist: 1 - smoothstep(time, 16, 20.15),
    bonnet: smoothstep(time, 13.06, 15.45),
    glint: 1 - smoothstep(time, 5, 7.3),
    rain: 1 - smoothstep(time, 28.85, 31.7)
  };
}

// All inserts use metres in the uploaded sedan's local frame. In particular
// its barrel sits *inboard* of the RHD column. Look across the driver's
// sleeve to the rotating key and the live tachometer just beyond it.
function createLens(eye) {
  const from = new Vector3(), aim = new Vector3();
  const destination = new Vector3(), heading = new Quaternion();
  function insert(camera, car, fov) {
    from.applyQuaternion(car.quaternion).add(car.position);
    aim.applyQuaternion(car.quaternion).add(car.position);
    camera.position.copy(from);
    // Use a local look-at so the dash and horizon share exactly the car's roll.
    camera.up.set(0, 1, 0).applyQuaternion(car.quaternion);
    camera.lookAt(aim);
    camera.up.set(0, 1, 0);
    camera.near = .045;
    camera.fov = fov;
  }
  return (camera, car, {shot, u}, cockpit, still) => {
    const ease = still ? 0 : smoothstep(u, 0, 1);
    // Preserve the horizontal fit of the inserts on a narrow display.
    const scale = MathUtils.clamp(1.66 / camera.aspect, 1, 1.26);
    if (shot <= 2) {
      from.set(.24, 1.167, -.301);
      aim.set(.228, 1.185, -.648);
      insert(camera, car, 23 + ease * 3);
    } else if (shot === 3) {
      from.set(.125, 1.169, -.117);
      aim.set(.169, 1.022, -.673);
      insert(camera, car, (32 + ease * 1.6) * scale);
    } else if (shot === 6) {
      from.set(.035, 1.026, -.348);
      aim.set(.151, .852, -.657);
      insert(camera, car, 34 * scale);
    } else if (shot < 8 || (cockpit && !still)) {
      // A04, A05 and A07 are a single locked eye. The weather clears in
      // glass space. No camera move is needed to reveal the bend.
      const fov = camera.fov, near = camera.near;
      destination.copy(camera.position);
      heading.copy(camera.quaternion);
      from.copy(eye);
      aim.set(eye.x - .12, eye.y - .245, -.975);
      insert(camera, car, 65);
      if (shot === 8) {
        // Stay on the same eye at the cut, then give the driving rig its
        // neutral pitch and full field of view as the title fades out.
        camera.position.lerp(destination, ease);
        camera.quaternion.slerp(heading, ease);
        camera.near = lerp(.045, near, ease);
        camera.fov = lerp(65, fov, ease);
      }
    } else if (!still) {
      // syncPose has already computed the player's real view including chase
      // collision. Ease only the lens, so this cannot push it through a wall.
      camera.fov = lerp(54, camera.fov, ease);
    }
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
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
  const lens = createLens(cockpit.driverEye);
  let cue = openingCue(0), active = false, replay = false, disposed = false;
  let preferred, priorWipers, started, sweeping, returning, previousAngle;
  let held = false, blurred = false, discardDelta = false;
  let cropped, fullDepth;

  // Glass transmits no exterior until A05. The normal post effects still
  // read the depth behind a transparent pane, which otherwise silhouettes
  // the trees through the mist. The insert includes just the sedan's depth.
  function releaseLens() {
    if (!cropped) return;
    cropped.far = fullDepth;
    cropped.updateProjectionMatrix();
    cockpit.mirrors?.setMode('cockpit');
    cropped = null;
  }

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
    replay = again;
    started = sweeping = returning = blurred = held = discardDelta = false;
    previousAngle = 0;
    preferred = getView();
    priorWipers = glass.state.wiperMode;
    glass.setWiperMode('Off');
    setView('cockpit');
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
    document.removeEventListener('visibilitychange', hold);
    window.removeEventListener('blur', blur);
    window.removeEventListener('focus', focus);
    if (held) audio.holdRecollection(false);
    held = false;
    sound.stop();
    sound.opening(null);
    audio.finishIgnition();
    releaseLens();
    cockpit.reachKey?.(0);
    glass.recollect();
    if (cue.shot < 8) glass.setWiperMode(priorWipers);
    if (getView() !== preferred) setView(preferred);
    layer.hidden = true;
    app.classList.remove('opening-active');
    cut();
    if (!disposed) finish({replay, skipped});
  }
  const skip = () => end(true);
  button.addEventListener('click', skip);

  function drawCue() {
    layer.dataset.shot = cue.shot;
    // The existing barrel turns on the actual ignition clock. Anticipate it
    // with the left hand, then release once the starter springs back.
    cockpit.reachKey?.(smoothstep(cue.time, 23.75, 24.31) * (1 - smoothstep(cue.time, 25.44, 26.09)));
    layer.toggleAttribute('data-quiet', cue.time > 4);
    shade.hidden = cue.shade === 0;
    if (!shade.hidden) shade.style.opacity = String(cue.shade);
    title.hidden = cue.title === 0;
    if (!title.hidden) title.style.opacity = String(cue.title);
    glass.recollect(cue.mist, cue.bonnet, cue.glint, cue.rain, cue.shot <= 2);
  }

  function advance(dt) {
    if (!active || held) return;
    if (discardDelta) { discardDelta = false; return; }
    if (!Number.isFinite(dt) || dt <= 0) return;
    const last = cue;
    cue = openingCue(last.time + dt);
    const t = cue.time;
    if (t >= DURATION) {
      // Also restore controls if an entire last shot was missed in a stall.
      if (last.shot < 8) glass.setWiperMode(priorWipers);
      end(false);
      return;
    }
    if (cue.shot !== last.shot) {
      if (cue.shot >= 5) releaseLens();
      if (cue.shot === 8) {
        glass.setWiperMode(priorWipers);
        if (preferred !== getView()) setView(preferred);
      }
      cut();
    }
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
    if (cue.line !== last.line || dt > .32) sound.prepare?.(OPENING_LINES.find(line => line.start > t));
    // A long frame skips expired sounds instead of stacking them on resume.
    const crossed = at => last.time < at && at <= t && t - at < .32;
    if (crossed(.08) || crossed(3.86)) sound.fx('breath', .23);
    if (crossed(7.04)) sound.fx('drop', .29);
    if (crossed(24.16)) sound.fx('key');
    if (!started && t >= TURN_KEY) {
      started = true;
      if (t < CUTS[6]) void audio.startEngine();
      else audio.finishIgnition();
    }
    if (cue.shot === 7) {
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
    prepare, start, skip, stop: skip, advance,
    frame(camera, car) {
      if (!active) return;
      if (cue.shot < 5 && !cropped) {
        cropped = camera;
        fullDepth = camera.far;
        camera.far = 2.56;
        cockpit.mirrors?.setMode('third-person');
      }
      lens(camera, car, cue, preferred === 'cockpit', reducedMotion.matches);
    },
    dispose() {
      disposed = true;
      end(true);
      layer.remove();
    },
    get active() { return active; },
    get held() { return held; },
    get time() { return active ? cue.time : null; },
    get plate() { return false; },
    get cabin() { return cue.shot < 8 || preferred === 'cockpit'; },
    get state() {
      return {active, held, replay, time: cue.time, shot: cue.shot, started,
        sweeping, returning, preferred, line: active ? cue.line?.id : undefined};
    }
  };
}
