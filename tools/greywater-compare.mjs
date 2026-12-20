// Compare two completed greywater-review.mjs --workload surveys. The
// readbacks are intentionally offline. No data from here ships in-game.
import assert from 'node:assert/strict';
import {copyFileSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';

const [a,b,out,base,revision,subset]=process.argv.slice(2);
const creek=subset==='--creek';
assert(!subset||creek||subset==='--exteriors-only','Unknown view selection');
assert(revision,'Usage: node tools/greywater-compare.mjs BEFORE AFTER OUTPUT BASE_REV NEW_REV [--exteriors-only | --creek]');
const load=path=>JSON.parse(readFileSync(join(path,'results.json'),'utf8'));
const prior=load(a),next=load(b);
const distance=(v,w)=>Math.hypot(...v.map((x,i)=>x-w[i]));
const keys=creek?['rain','dry','approach','deck','profile']:['89-1-2','89-1-35','88-2-1','89-1-3'];

function measure(run,label){
  assert.deepEqual(run.errors,[]);
  for(const key of ['query','browser','viewport'])assert.deepEqual(run[key],prior[key],key);
  assert.deepEqual(run.start.renderer,prior.start.renderer);
  assert.equal(run.start.seed,prior.start.seed);
  const ids=run.shots.map(s=>s.id);
  if(creek)assert.deepEqual(ids.sort(),[...keys].sort());
  else assert.deepEqual(ids,keys);
  if(!creek)assert(run.seaBands.optics.peak<.003,'Check wet sea strip');
  // A diagnostic of the chase camera is useful even when the cabin
  // framing differs. Keep the complete run mandatory and the default strict.
  // Profile uses an elevated inspection camera after the measured chase
  // frame. Keep the image for inspection, exclude its counters.
  const selection=creek?keys.slice(0,-1).map(id=>run.shots.find(s=>s.id===id)):
    subset?run.shots.slice(0,3):run.shots;
  const views=selection.map(s=>{
    if(subset)assert.equal(s.view,'third-person');
    const ref=prior.shots.find(v=>v.id===s.id),{id,cam,q,position,weather,wetness,quality,scene,view,memory:m}=s;
    for(const key of ['view','quality','scene'])assert.equal(s[key],ref[key],id+' '+key);
    const cameraDeltaMetres=distance(cam,ref.cam);
    const angle=Math.min(distance(q,ref.q),distance(q,ref.q.map(x=>-x)));
    const aimDeltaDeg=4*Math.asin(angle/2)*180/Math.PI;
    assert(cameraDeltaMetres<.01&&aimDeltaDeg<.01&&distance(position,ref.position)<.01,'Pose mismatch at '+id);
    assert(Math.abs(weather-ref.weather)<.0001&&Math.abs(wetness-ref.wetness)<.0001,'Rain mismatch at '+id);
    const passes={},probe=s.reflections.probe;
    let draws=0,triangles=0;
    for(const [key,cost] of Object.entries(s.reflections.breakdown)){
      const pass=key.split(' / ')[0],p=passes[pass]??={draws:0,triangles:0};
      draws+=cost.draws;triangles+=cost.triangles;
      p.draws+=cost.draws;p.triangles+=cost.triangles;
      if(key.includes('EZ Tree multi-draw'))p.trees=(p.trees||0)+cost.triangles;
    }
    assert.equal(draws,s.render.drawCalls);
    assert.equal(triangles,s.render.triangles);
    assert(passes.MainSceneHDR&&passes['UnrealBloomPass.bright'],'Stale presentation at '+id);
    if(view==='third-person'){
      assert.equal(probe.strength,1,'Unsettled car probe at '+id);
      assert.equal(probe.luminance.length,6);
      assert(probe.luminance[2][2]>probe.luminance[2][0],'Empty sky in probe at '+id);
    }else assert.equal(probe.strength,0);
    if(creek){
      const steel=Object.entries(s.reflections.breakdown).filter(([name])=>name.includes('Saw_Creek')||name.includes('Galvanised steel'));
      if(label==='after'&&(id==='approach'||id==='deck'))assert(steel.length,'No bridge in '+id);
      if(steel.length){
        assert.equal(steel.length,1);
        const [[pass,cost]]=steel;
        assert(pass.startsWith('MainSceneHDR / ')&&cost.draws===1);
        passes.MainSceneHDR.bridge=cost.triangles;
      }
    }
    const memory={bytes:m.total,textures:m.textures,textureBytes:m.texturesSize,
      renderTargets:m.renderTargets,attributeBytes:m.attributesSize+m.indexAttributesSize};
    return {id,file:label+'-'+id+'.jpg',view,position,cam,q,cameraDeltaMetres,aimDeltaDeg,
      weather,wetness,quality,scene,draws,triangles,memory,passes,probe};
  });
  return {observedStartMs:Math.round(run.start.ms),observedColdBytes:run.coldBytes,
    surveyBytes:run.surveyBytes,seaBands:run.seaBands,views};
}
const before=measure(prior,'before'),after=measure(next,'after');
const data={base,revision,viewport:prior.viewport,renderer:prior.start.renderer,browser:prior.browser,
  seed:prior.start.seed,query:prior.query,scope:(creek?'Four matched chase views. Elevated profile for inspection only.':subset?'Three settled exterior samples. Cockpit excluded.':'Four settled samples.')+
    ' Loading and residency are asynchronous. No hardware FPS timing.',before,after};
mkdirSync(out,{recursive:true});
for(const [path,run] of [[a,before],[b,after]]){
  if(creek)copyFileSync(join(path,'profile.jpg'),join(out,(run===before?'before':'after')+'-profile.jpg'));
  for(const v of run.views)copyFileSync(join(path,v.id+'.jpg'),join(out,v.file));
  const sum=get=>run.views.reduce((n,v)=>n+get(v),0);
  console.log(path,{triangles:sum(v=>v.triangles),draws:sum(v=>v.draws),
    main:sum(v=>v.passes.MainSceneHDR.triangles),trees:sum(v=>v.passes.MainSceneHDR.trees||0)});
}
writeFileSync(join(out,'comparison.json'),JSON.stringify(data,null,2)+'\n');
