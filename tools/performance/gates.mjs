export const routes={
  opening:{view:'chase',time:'day'},
  forest:{route:'forest-fork',view:'cockpit',time:'day',weather:'rain',menu:'1'},
  bridge:{route:'northshore-bridge',view:'chase',time:'day',menu:'1'},
  mountain:{route:'meridian',view:'cockpit',time:'day',menu:'1'}
};

export function deviceClass({adapter,renderer}){
  const id=[renderer,adapter?.vendor,adapter?.architecture,adapter?.description].filter(Boolean).join(' ');
  if(adapter?.isFallbackAdapter||/swiftshader|llvmpipe|lavapipe|softpipe|software|swrast|warp\b|basic render|virtualbox|virgl|vmware/i.test(id))return 'software';
  if(/adreno|apple|nvidia|geforce|radeon|intel|amd\b|qualcomm|mali|powervr|arm\b|xclipse/i.test(id))return 'hardware-reported';
  return 'unknown';
}

export function percentile(values,p){
  if(!values.length)return null;
  return values.slice().sort((a,b)=>a-b)[Math.ceil(values.length*p)-1];
}
export function summarize(trace){
  const gaps=trace.slice(1).map((r,i)=>r[0]-trace[i][0]);
  const elapsed=gaps.reduce((a,b)=>a+b,0);
  if(!elapsed||gaps.some(t=>!Number.isFinite(t)||t<=0))throw Error('Missing or invalid frame samples');
  const column=i=>trace.map(r=>r[i]);
  return {samples:gaps.length,elapsedMs:elapsed,fps:1000*gaps.length/elapsed,
    p50:percentile(gaps,.5),p95:percentile(gaps,.95),p99:percentile(gaps,.99),
    over100:gaps.filter(t=>t>100).length,callbackP95:percentile(column(1),.95),
    trianglesP50:percentile(column(4),.5),callsP50:percentile(column(3),.5),
    skipped:trace.at(-1)[5]-trace[0][5]};
}

export function failures(run){
  const reasons=[];
  const {metrics:m,profile,renderProfile,errors,adapter,kind,links,compares}=run;
  if(errors.length||run.failed||run.lateGround)reasons.push('runtime');
  if(profile!==renderProfile||(run.safe&&profile!=='mobile')||run.reduced)reasons.push('graphics fallback');
  if(!run.build||!run.moved||!['mobile','desktop'].includes(profile))reasons.push('incomplete drive');
  if(links.length||run.pipelines?.some(p=>p.start>=run.playingMs))reasons.push('new shader during drive');
  if(kind==='parity'){
    if(compares.length!==3||compares.some(c=>c.referenceDrift||c.changed||!c.lit||c.counts[2]>c.counts[1]))reasons.push('image parity');
    if(run.route==='opening'&&!compares.some(c=>c.counts[2]<c.counts[1]))reasons.push('no measured culling');
    return reasons;
  }
  if(kind!=='timing')return reasons;
  if(!run.probe||!Number.isFinite(m?.callbackP95))reasons.push('missing trace');
  if(!(run.playingMs>0&&run.playingMs<10000))reasons.push('startup');
  if(run.initial&&run.presentation&&run.initial.outputPixels.some((n,i)=>n!==run.presentation.outputPixels[i]))
    reasons.push('output size changed');
  const hz=profile==='mobile'?30:60;
  if(!m||!(m.fps>=hz&&m.p95<=1500/hz&&m.over100===0))reasons.push('pacing');
  if(!run.connected||deviceClass(adapter)!=='hardware-reported'||!run.physicalDevice)reasons.push('hardware unverified');
  if(!sufficient(run))reasons.push('insufficient coverage');
  return reasons;
}

function sufficient({metrics:m,duration}){
  return !!m&&m.samples>=30&&m.elapsedMs>=Math.max(3000,(duration||0)*900);
}

function signature(run){
  // GL adapters have no WebGPU metadata. Older builds omit that key.
  const {backend,renderer,adapter}=run.adapter||{};
  const identity=[backend,renderer??null,adapter??null];
  return JSON.stringify([run.route,run.profile,run.renderProfile,run.viewport,run.browser,
    run.connected,run.physicalDevice,identity,run.start,run.weather?.toFixed(3),run.seed,run.duration,run.kind,run.initial,run.safe,run.reduced,run.metrics?.clock??"submission"]);
}
function middle(values){
  if(!values.length||!values.every(Number.isFinite))return null;
  const sorted=values.slice().sort((a,b)=>a-b);
  return (sorted[Math.floor((values.length-1)/2)]+sorted[Math.floor(values.length/2)])/2;
}
export function compare(reference,candidate){
  if(!reference.length||reference.length!==candidate.length)throw Error('Unmatched sample count');
  const key=signature(reference[0]);
  for(const runs of [reference,candidate]){
    if(runs.some(r=>r.build!==runs[0].build||!r.moved||r.errors.length||r.failed||r.lateGround||
      !Number.isFinite(r.metrics?.fps)||!Number.isFinite(r.metrics?.p95)))throw Error('Invalid trial or mixed builds');
  }
  if([...reference,...candidate].some(r=>signature(r)!==key||r.kind!=='timing'||!r.metrics))throw Error('Incompatible benchmark conditions');
  const median=(runs,metric)=>middle(runs.map(r=>r.metrics[metric]));
  const changes={};
  for(const metric of ['fps','p95','p99','callbackP95','trianglesP50','callsP50'])
    changes[metric]=[median(reference,metric),median(candidate,metric)];
  const [prev,next]=changes.fps,[before,after]=changes.p95;
  const time=runs=>middle(runs.map(r=>r.playingMs));
  changes.playingMs=[time(reference),time(candidate)];
  const [oldMs,newMs]=changes.playingMs;
  const resolution=r=>r.presentation?.scenePixels?.reduce((n,v)=>n*v,1);
  const pixels=runs=>middle(runs.map(resolution));
  changes.scenePixels=[pixels(reference),pixels(candidate)];
  const [priorPixels,newPixels]=changes.scenePixels;
  const detailLoss=candidate.some(r=>r.tier!=null)&&reference.every(r=>r.tier!=null)&&
    middle(candidate.map(r=>r.tier))>middle(reference.map(r=>r.tier));
  const insufficient=[...reference,...candidate].some(r=>!sufficient(r));
  const [oldTail,newTail]=changes.p99;
  const tailLoss=oldTail!=null&&newTail!=null&&newTail>oldTail*1.1;
  return {changes,detailLoss,insufficient,regressed:detailLoss||tailLoss||next<prev*.95||after>before*1.05||newMs>oldMs*1.1||newPixels<priorPixels};
}
