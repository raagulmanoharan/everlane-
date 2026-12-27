// Active Story Mode seconds, including time actually watched in the opening.
// A phrase's wait starts at the *end* of the preceding line. Driver gates
// measure moving time, never time spent parked during a roadside cut.
import {LINES} from './v6-lines.js';

function phrases(scene, beats) {
  return beats.map((beat, i) => {
    const [wait, gate] = Array.isArray(beat) ? beat : [beat];
    const id = scene + String(i + 1).padStart(2, '0');
    if (!(LINES[id]?.seconds > 0)) throw Error('Missing Story Mode cue ' + id);
    return {id, wait, gate};
  });
}

const photographer = phrases('photographer', [
  .6, [.35, 'seated'], [20, 'drive'], 2.3, .9, .9,
  30, 1.2, 2.8, 1.3, 1.3, 1.4, .12, 45
]);
photographer.splice(11, 0, {effect:'shutter', wait:12, gate:'drive'});

const stranger = phrases('stranger', [
  [30, 'drive'], 1, 1.8, .34, 1.2, 6, 40,
  1.5, 1.3, 1.5, 3.4, 1.6, 1.8, 30, .75, 1.1, 1.6, 1.8, 7
]);
stranger.splice(16, 0, {effect:'page', wait:4});

const reveal = phrases('reveal', [
  1.4, 1.3, 1.5, 3.9, 1.5, 1.4, 1.25, 1.6, 7, 1.9, 2.5, 1.35,
  [20, 'drive'], .65, 5, 2.4, 7.5, 3.5, 1.88, .12, 3.25, 2.2, 2.5
]);
reveal.splice(22, 0, {effect:'chair', track:'away', wait:1.5});
reveal.splice(18, 0, {effect:'breath', wait:.35});
reveal.splice(3, 0, {effect:'page', track:'revealPage', wait:1.4});
reveal.splice(1, 0, {effect:'chair', track:'revealChair', wait:.8});

const loss = phrases('loss', [16, 6, 2, 4, 39, 2, 7, 3.5]);
loss.splice(7, 0, {effect:'chair', track:'lossChair', wait:1.25});

// The normal windows retain the original edit. On the surveyed circuit
// allow an early or late arrival at the actual object, never a timer alone.
// The two callbacks below use an existing exchange once, with no new VO.
// The scheduler only polls its current row and the two deferred coastal
// effects. Completion is keyed by stable ID in the journey's save record.
export const EVENTS = [
  {id:'opening', start:0, end:45, location:'coast', gate:'opening', assets:['page','chair','key'],
    beats:[], fallback:'skip to ignition'},
  {id:'window', start:180, end:300, location:'hidden coast', gate:'seaCanStart', assets:['window','sea'],
    beats:phrases('window', [.2, .9, .9, 1.7]), fallback:'next verified hidden approach'},
  {id:'familiarity', start:420, end:540, location:'approaching turn', gate:'bendAhead', assets:[],
    beats:phrases('familiarity', [0, [.55,'bend'], .7, 1.4]), fallback:'expire'},
  {id:'photographer', start:600, end:1200, location:'coastal lay-by', gate:'firstBay', assets:['photographer','shutter','buckle','door'],
    beats:photographer, rider:true, fallback:'pass in silence'},
  {id:'echo', start:720, end:2400, location:'alone', gate:'departure', assets:['shutter'],
    beats:[], fallback:'cancel on next boarding'},
  {id:'house', arrival:[990,1560], start:1200, end:1380, location:'empty plot beyond trees', gate:'houseAhead', assets:['house'],
    beats:phrases('house', [0,.8,.7,3]), fallback:'dialogue only or expire'},
  {id:'cinema', arrival:[1080,1770], start:1380, end:1620, location:'road overlooking cinema', gate:'screenFacing', assets:['cinema'],
    beats:phrases('cinema', [0,1.35,.85]), fallback:'expire'},
  {id:'driver', start:1620, end:1800, location:'quiet road', gate:'engineOn', assets:[],
    beats:phrases('driver', [0,1,.8,3.3]), fallback:'expire'},
  {id:'stranger', start:1800, end:2400, location:'isolated upland', gate:'strangerBay', assets:['stranger','page','door','buckle'],
    beats:stranger, rider:true, fallback:'pass in silence'},
  {id:'road', start:2400, end:2640, location:'untravelled road', gate:'firstTraversal', assets:[],
    beats:phrases('road', [0,1.4,1.45,1,3.5]), fallback:'expire'},
  {id:'stop', start:2400, end:2640, location:'voluntary stop', gate:'stopped', assets:[],
    beats:phrases('stop', [0,1.4,.95,[0,'depart']]), fallback:'omit unsupported observations'},
  {id:'meridian', arrival:[2060,2820], start:2640, end:2820, location:'facility approach', gate:'meridianApproach', assets:['sign'],
    beats:phrases('meridian', [0,.63,1.65,1.8,.95,1.3]), fallback:'expire'},
  {id:'destination', start:2820, end:3000, location:'quiet road', gate:'drive', assets:[],
    beats:phrases('destination', [0,7.5,1.9,1.6,1.6,2.3,1.25,4.4,7.5]), essential:true, fallback:'next quiet stretch'},
  {id:'reveal', start:3000, end:3300, location:'anywhere', gate:'afterDestination', assets:['room','chair','page'],
    beats:reveal, essential:true, fallback:'after 60 seconds of driving'},
  {id:'loss', start:3300, end:3405, location:'anywhere', gate:'afterReveal', assets:['room','chair'],
    beats:loss, essential:true, fallback:'after reveal'},
  {id:'disconnection', start:3405, end:3420, location:'anywhere', gate:'afterLoss', assets:['key'],
    beats:[], essential:true, fallback:'wait for player ignition'},
  {id:'final', start:3420, end:3600, location:'original hidden coast', gate:'reversal', assets:['window','sea'],
    beats:[], essential:true, fallback:'same surveyed bend on return'},
  {id:'credits', start:3450, end:3600, location:'anywhere', gate:'afterPane', assets:[],
    beats:[], essential:true, fallback:'continue driving'}
];
export const SCENES = Object.fromEntries(EVENTS.map(e => [e.id, e]));
