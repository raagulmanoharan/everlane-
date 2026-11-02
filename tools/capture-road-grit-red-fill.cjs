// Bounded actual-gameplay evidence for road grit and deliberate red-lit bays.
// Highway closeups are explicitly labelled QA inspection views; every other
// view uses the production cockpit/chase camera. No rendering-quality overrides.
// CAPTURE_LABEL=after node tools/capture-road-grit-red-fill.cjs
// CAPTURE_LABEL=after-night node tools/capture-road-grit-red-fill.cjs
// CAPTURE_PROJECT points at an isolated checkout for a clean baseline.
const path=require('node:path');
const label=process.env.CAPTURE_LABEL||'after';
const night=process.env.CAPTURE_NIGHT==='1'||label.endsWith('-night');
process.env.CAPTURE_LABEL=label;
process.env.CAPTURE_OUTPUT||=path.resolve('artifacts/road-grit-red-fill',label);
process.env.CAPTURE_PORT||=night?'5454':'5453';
process.env.CAPTURE_NIGHT=night?'1':'0';
process.env.CAPTURE_FRAMES||=(night
  ?['north-red-sector','relay-red-sector','north-covered-entry','highway-road-grit']
  :['north-covered-entry','highway-road-grit','north-red-sector','relay-red-sector']).join(',');
require('./capture-connected-destinations.cjs');
