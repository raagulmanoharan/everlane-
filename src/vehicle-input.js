const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

/** Accept existing key Sets and normalized analogue controller snapshots. */
export function readVehicleInput(controls) {
  const pedal = name => Number.isFinite(controls[name])
    ? clamp(controls[name], 0, 1) : Number(controls.has(name));
  return {
    gas: pedal('gas'), reverse: pedal('reverse'), brake: pedal('brake'), handbrake: pedal('handbrake'),
    steering: Number.isFinite(controls.steering) ? clamp(controls.steering, -1, 1)
      : Number(controls.has('right')) - Number(controls.has('left')),
  };
}
