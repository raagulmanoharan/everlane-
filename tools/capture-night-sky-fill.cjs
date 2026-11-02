// Actual-world comparisons for faint natural night-sky illumination.
// Uses the production renderer, bounded light pools and existing cameras.
// CAPTURE_LABEL=after-night node tools/capture-night-sky-fill.cjs
// CAPTURE_LABEL=after node tools/capture-night-sky-fill.cjs
const path=require('node:path');
const label=process.env.CAPTURE_LABEL||'after-night';
process.env.CAPTURE_LABEL=label;
process.env.CAPTURE_OUTPUT||=path.resolve('artifacts/night-sky-fill',label);
process.env.CAPTURE_PORT||='5455';
process.env.CAPTURE_NIGHT||=label.endsWith('-night')?'1':'0';
process.env.CAPTURE_FRAMES||=process.env.CAPTURE_NIGHT==='1'?'north-covered-entry,highway-road-grit,north-red-sector,relay-red-sector':'north-covered-entry';
require('./capture-connected-destinations.cjs');
