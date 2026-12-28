// Original, short mono contact sounds. Render on first use, then reuse the
// AudioBuffer. A cloth stroke excites a band of noise. A rigid impact adds
// a few differently damped resonances to its initial scrape.
const rate = 22050;
const tau = 2 * Math.PI;
const brush = (at, span, gain, hz, q, attack = .3) => ({at, span, gain, hz, q, attack});
const ring = (at, span, gain, hz, glide = 0) => ({at, span, gain, hz, glide});
const clip = (pan, ...layers) => ({pan, layers});

export const FOLEY = Object.freeze({
  phone: clip(-.16,ring(0,.164,.145,438),ring(0,.17,.12,486),brush(0,.14,.026,1220,.83)),
  lid: clip(-.45,brush(0,.077,.13,1380,1.3,.12),ring(.016,.148,.081,619,-21),
    ring(.023,.124,.081,1743),ring(.083,.085,.105,388,-41)),
  // One folded page lifts, rasps along its neighbour, then settles flat.
  page: clip(-.14,
    brush(0,.11,.051,3670,.83,.32),brush(.071,.27,.088,1560,.94,.51),
    brush(.13,.32,.048,4110,.72,.59),brush(.385,.098,.094,563,1.07,.14),
    brush(.396,.24,.037,2384,1.3,.19)),
  chair: clip(.1,
    brush(0,.32,.067,198,.9,.15),ring(.05,.23,.026,233,-42),
    brush(.085,.21,.039,885,4.1),ring(.286,.15,.049,101,-15)),
  // A mechanical record latch and the softer transport engaging behind it.
  record: clip(-.16,
    brush(0, .029, .18, 2040, 1.1, .06), ring(.006, .078, .061, 605, -91),
    brush(.057, .048, .12, 793, .84, .07), ring(.059, .061, .033, 283),
    brush(.078, .19, .019, 372, .9, .13)),
  breath: clip(-.07,
    brush(0, .77, .021, 610, 1.34, .49), brush(.06, .83, .012, 2110, .86, .32),
    brush(.9, 1.28, .018, 385, .85, .23), brush(.94, .92, .014, 1470, 1.7, .26)),
  drop: clip(.14,
    brush(0, .038, .19, 1670, 1, .045), ring(.001, .115, .078, 1230, 520),
    ring(.002, .208, .048, 354, -16), brush(.019, .096, .048, 2400, 2.2)),
  // One distant stroke at the baths. A low slap, the arm pulling under
  // water, then a thin spray coming back down. No continuous ambience.
  stroke: clip(-.12,
    brush(0, .192, .083, 273, .73, .13), brush(.038, .237, .058, 1640, .92, .23),
    brush(.052, .573, .044, 570, 1.18, .39), brush(.279, .799, .019, 1030, .67, .19),
    brush(.351, .144, .026, 1930, .81), brush(.486, .102, .021, 2260, .76)),
  key: clip(.16,
    brush(.003, .075, .084, 2880, .68), ring(.012, .129, .032, 3700),
    ring(.05, .127, .027, 2750), ring(.074, .108, .018, 4390),
    brush(.124, .08, .12, 860, 1.45, .052), ring(.126, .093, .031, 490, -170)),
  step: clip(-.7,
    brush(0, .165, .17, 239, .94, .047), ring(.003, .105, .039, 99, -45),
    brush(.032, .186, .055, 2570, 1.3, .1), brush(.13, .11, .065, 1330, 1.1),
    brush(.181, .06, .031, 3350, 1.45)),
  fabric: clip(-.37,
    brush(0, .326, .029, 2390, .81), brush(.132, .465, .042, 865, 1.06, .4),
    brush(.321, .31, .022, 3500, 1.1)),
  hinge: clip(-.63,
    brush(0, .083, .154, 990, .81, .052), ring(.012, .127, .059, 274, -95),
    brush(.062, .141, .105, 465, 1.68, .1), brush(.14, .565, .103, 181, 1.2),
    brush(.241, .301, .037, 920, 7.2, .54)),
  door: clip(-.55,
    brush(0, .203, .197, 250, 1.3, .093), ring(.008, .347, .13, 89, -24),
    ring(.017, .239, .059, 185, -67), brush(.031, .104, .117, 1150, .76, .032),
    ring(.055, .093, .031, 720, -150), brush(.063, .216, .054, 1640, .92, .11)),
  seat: clip(-.36,
    brush(0, .385, .134, 172, .76, .17), ring(.046, .412, .041, 103, -38),
    brush(.076, .455, .049, 530, 1.2), brush(.13, .514, .029, 1220, 2.1, .39)),
  buckle: clip(-.26,
    brush(0, .27, .041, 1340, 1.42), brush(.237, .052, .138, 2420, .63, .075),
    brush(.259, .105, .126, 683, 1.1, .069), ring(.267, .095, .047, 422, -80)),
  unbuckle: clip(-.26,
    brush(0, .081, .096, 2120, .7, .065), ring(.008, .081, .029, 1210, -210),
    brush(.045, .114, .055, 950, 1.21), brush(.143, .46, .051, 1580, 1.87)),
  window: clip(-.64,
    // Match glassTravel's initial 380 ms movement, slip and longer turn.
    brush(0, .067, .08, 985, .67, .05), brush(.044, .321, .084, 284, 1.2),
    brush(.45, .162, .067, 672, 1.9), brush(.93, 1.475, .094, 220, 1.39, .24),
    brush(.988, 1.37, .038, 734, 3.7), ring(2.336, .147, .035, 220, -105),
    brush(2.339, .093, .064, 1305, .89)),
  shutter: clip(-.29,
    brush(0, .029, .099, 2150, .92, .045), ring(.004, .064, .028, 735, -110),
    brush(.042, .042, .077, 1420, .9, .117), ring(.05, .066, .026, 596, -135),
    brush(.079, .033, .057, 2710, .8, .076)),
  crackle: clip(-.21,
    brush(0, .265, .019, 2070, .88), brush(.083, .047, .046, 2660, .91, .02),
    brush(.21, .034, .029, 1830, .91, .06), brush(.274, .091, .03, 1210, 1.1))
});

// Keep the two sample loops independent of Web Audio objects and each other.
// A new caller's buffer type cannot invalidate the filter's inner loop.
function rub(data, begin, count, {gain, hz, q, attack}, seed) {
  // Constant-peak bandpass. The two halves of a brush contact have
  // different lengths and meet at zero slope at maximum pressure.
  const omega = tau * hz / rate, a = Math.sin(omega) / (2 * q);
  const b0 = a / (1 + a), a1 = -2 * Math.cos(omega) / (1 + a), a2 = (1 - a) / (1 + a);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < count; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const x = seed / 2147483648 - 1;
    const y = b0 * (x - x2) - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    const t = i / count;
    const p = Math.min(t / attack, (1 - t) / (1 - attack));
    data[begin + i] += y * gain * p * p * (3 - 2 * p);
  }
  return seed;
}

function resonate(data, begin, count, {gain, hz, glide}) {
  const decay = Math.exp(-6.9 / count);
  let level = gain, phase = 0;
  for (let i = 0; i < count; i++) {
    data[begin + i] += Math.sin(phase) * level * Math.min(1, i / 18);
    phase += tau * (hz + glide * i / count) / rate;
    level *= decay;
  }
}

export function makeFoley(context, id) {
  const {layers} = FOLEY[id];
  const length = Math.ceil(rate * Math.max(...layers.map(({at, span}) => at + span)));
  const buffer = context.createBuffer(1, length, rate);
  const data = buffer.getChannelData(0);
  let seed = 314159;
  for (const layer of layers) {
    const begin = Math.floor(layer.at * rate), count = Math.floor(layer.span * rate);
    if (layer.q) seed = rub(data, begin, count, layer, seed);
    else resonate(data, begin, count, layer);
  }
  return buffer;
}
