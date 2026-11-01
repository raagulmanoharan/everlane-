// Bounded actual-gameplay comparisons for the campus lighting/weathering pass.
// Uses the existing production-scene capture; this wrapper changes only its
// output directory and frame selection. See the capture report for evidence
// limits. SwiftShader captures do not establish hardware frame-rate parity.
//
// CAPTURE_LABEL=after node tools/capture-campus-lighting-wear.cjs
// CAPTURE_LABEL=after-night node tools/capture-campus-lighting-wear.cjs
// CAPTURE_PROJECT selects an isolated checkout for a clean baseline. Existing
// CAPTURE_FRAMES/OUTPUT/PORT overrides remain available for bounded recaptures.
const path=require('node:path');
const label=process.env.CAPTURE_LABEL||'after';
const night=process.env.CAPTURE_NIGHT==='1'||label.endsWith('-night');
process.env.CAPTURE_LABEL=label;
process.env.CAPTURE_OUTPUT||=path.resolve('artifacts/campus-lighting-wear',label);
process.env.CAPTURE_PORT||=night?'5434':'5433';
process.env.CAPTURE_NIGHT=night?'1':'0';
if(night){
  // A production chase-camera orbit beside the pylons makes their lower wall
  // wash inspectable without the cockpit roof. Keep the same pose on baseline
  // and candidate; the daytime
  // approach remains the separate full-height architectural comparison.
  const overrides=JSON.parse(process.env.CAPTURE_FRAME_OVERRIDES||'{}');
  overrides['survey-sanctuary']={x:0,z:18,yaw:.85,pitch:.12,mode:'third-person',...overrides['survey-sanctuary']};
  process.env.CAPTURE_FRAME_OVERRIDES=JSON.stringify(overrides);
}else{
  // Stop beyond the new checkpoint on the same paved axis, so its roof does
  // not hide the monumental pylons. Apply this only to the new review; the
  // shared historical capture tool keeps its original approach pose.
  const overrides=JSON.parse(process.env.CAPTURE_FRAME_OVERRIDES||'{}');
  overrides['survey-sanctuary']={x:0,z:-68,yaw:0,pitch:.25,mode:'cockpit',...overrides['survey-sanctuary']};
  process.env.CAPTURE_FRAME_OVERRIDES=JSON.stringify(overrides);
}
process.env.CAPTURE_FRAMES||=(night
  ?['north-hall-interior','north-covered-entry','north-arrival','survey-sanctuary','relay-research-works']
  :['north-covered-entry','north-arrival','north-hall-interior','north-hall-chase','survey-sanctuary','relay-research-works']).join(',');
require('./capture-connected-destinations.cjs');
