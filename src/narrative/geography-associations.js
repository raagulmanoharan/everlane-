// An association points to a region of a road, never to the building itself.
// The house and classroom are on the gauge and departure court arteries.
const recalled = new Map([
  ['W02', 'keeper_pier'],
  ['C01', 'orchard_screen'],
  ['F03', 'reservoir_steps'],
  ['T01', 'departure_court'],
]);

export function recallSite(cue) {
  return recalled.get(cue) ?? null;
}

// R06 is only plausible on the quiet service approaches and the old quarry
// detour. In particular, the highway above Return Crossing is familiar.
const independent = new Set([
  'last_mile_overlook', 'relay_garden', 'echo_underpass',
  'regional-161', 'regional-168', 'detour-1--1',
]);

export function independentRoad(id, parent) {
  const key = typeof id === 'string' ? id : id?.id;
  return !!key && (independent.has(parent ?? id?.parent) ||
    independent.has(key.split(/[/:]/, 1)[0]));
}
