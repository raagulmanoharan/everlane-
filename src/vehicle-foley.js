const clamp = (value, low = 0, high = 1) => Number.isFinite(value) ? Math.max(low, Math.min(high, value)) : low;

/** Observe the existing 20 Hz wheel samples. Rendering the same sample twice
 * must not double-trigger a spring or turn a long frame into a hard landing. */
export function createVehicleFoley() {
  const lengths = new Float64Array(4);
  const touching = new Uint8Array(4);
  const output = {flex: 0, event: null};
  let previousTime = null, epoch, airTime = 0, fallSpeed = 0, nextEvent = 0;

  function reset() {
    previousTime = null;
    airTime = fallSpeed = nextEvent = 0;
    touching.fill(0);
    output.flex = 0;
    output.event = null;
  }

  return {
    reset,
    update(contact = {}) {
      output.event = null;
      if (contact.epoch !== epoch || contact.suppressed) {
        reset();
        epoch = contact.epoch;
        if (contact.suppressed) return output;
      }
      const time = contact.sampleTime;
      if (!Number.isFinite(time) || time === previousTime) return output;
      const dt = previousTime === null ? 0 : time - previousTime;
      const validStep = dt > 0 && dt <= .2;
      const wheels = contact.wheels || [];
      let grounded = 0, motion = 0, compression = 0, side = 0;
      for (let i = 0; i < 4; i++) {
        const wheel = wheels[i];
        const length = wheel?.suspensionLength;
        const valid = Number.isFinite(length);
        const onGround = !!wheel?.contact && valid;
        if (onGround) {
          grounded++;
          if (validStep && touching[i]) {
            const rate = (lengths[i] - length) / dt;
            motion = Math.max(motion, Math.abs(rate));
            if (rate > compression) {compression = rate; side = i % 2 ? .55 : -.55;}
          }
        }
        lengths[i] = valid ? length : 0;
        touching[i] = onGround ? 1 : 0;
      }
      previousTime = time;
      if (!validStep) {airTime = fallSpeed = 0; output.flex = 0; return output;}

      // Startup/recovery is rebased above. Brief wheel contact losses at mesh
      // seams cannot become landing effects; require sustained physical flight.
      if (!grounded) {
        airTime += dt;
        fallSpeed = Math.max(fallSpeed, -(contact.verticalSpeed || 0));
        output.flex = 0;
        return output;
      }
      const moving = (contact.speed || 0) > .6;
      output.flex = moving ? clamp((motion - .14) / 1.8) : 0;
      const bodyImpact = contact.impacts?.some(event => event.kind !== 'tyre');
      if (time >= nextEvent && !bodyImpact) {
        if (airTime >= .12 && fallSpeed > 1.4) {
          output.event = {kind: 'landing', strength: clamp((fallSpeed - 1) / 7, .08, .65), pan: 0};
          nextEvent = time + .85;
        } else if (moving && compression > .65) {
          output.event = {kind: 'suspension', strength: clamp((compression - .5) / 3, .05, .4), pan: side};
          nextEvent = time + .45;
        }
      }
      airTime = fallSpeed = 0;
      return output;
    },
  };
}
