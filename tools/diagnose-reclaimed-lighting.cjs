// Controlled runtime diagnostics in the real production scene. The existing
// lazy materialReview QA entry supplies scene access to this ephemeral module.
// This never writes production assets or presents diagnostic frames as gameplay.
const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs'),path=require('node:path');
const root='artifacts/sparse-plants-materials-2026-11-05',out=path.join(root,'lighting-diagnostic');fs.mkdirSync(out,{recursive:true});
const input=JSON.parse(fs.readFileSync(path.join(root,'r2-path-controls-inputs.json'))).inputs[0];
const report={kind:'Actual production scene with explicit runtime lighting isolation; diagnostic only',sourceBuild:'production-build-r5.json',width:640,height:400,frames:[],errors:[]};
const save=()=>fs.writeFileSync(path.join(out,'diagnostic.json'),JSON.stringify(report,null,2));
const moduleSource=`export function renderMaterialReview({sourceScene:scene,world,renderer}){
 const material=world.buildingKit.reclaimedLeaves,objects=[];
 scene.traverse(o=>{if(o.isMesh&&o.material===material)objects.push({o,cast:o.castShadow,receive:o.receiveShadow});});
 const previous=material.onBeforeCompile,key=material.customProgramCacheKey;
 const attributes=objects.slice(0,4).map(({o})=>{const g=o.geometry,n=g.attributes.normal,c=g.attributes.color,s=g.attributes.reclaimSurface;let leaves=0,minimum=Infinity,maximum=0,colour=[0,0,0];for(let i=0;i<n.count;i++)if(s.getX(i)<.5){const l=Math.hypot(n.getX(i),n.getY(i),n.getZ(i));minimum=Math.min(minimum,l);maximum=Math.max(maximum,l);leaves++;colour[0]+=c.getX(i);colour[1]+=c.getY(i);colour[2]+=c.getZ(i);}return{leaves,normalLengths:[minimum,maximum],meanColour:colour.map(v=>v/Math.max(leaves,1))};});
 window.__plantLightDiagnostic=mode=>{
  material.onBeforeCompile=previous;material.customProgramCacheKey=key;material.needsUpdate=true;
  for(const r of objects){r.o.castShadow=mode==='no-cast'||mode==='no-shadows'?false:r.cast;r.o.receiveShadow=mode==='no-receive'||mode==='no-shadows'?false:r.receive;}
  if(mode==='thin-leaf'){material.onBeforeCompile=shader=>{previous.call(material,shader);shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',\`#include <lights_fragment_end>
   #if defined(RE_IndirectDiffuse)
   reflectedLight.indirectDiffuse+=(irradiance+iblIrradiance)*diffuseColor.rgb*reclaimLeaf*.25;
   #endif\`);};material.customProgramCacheKey=()=>key.call(material)+':qa-thin-leaf';}
  renderer.shadowMap.needsUpdate=true;scene.traverse(o=>{if(o.isLight&&o.shadow)o.shadow.needsUpdate=true;});
  return{mode,objects:objects.length,attributes,material:{color:material.color.toArray(),roughness:material.roughness,envMapIntensity:material.envMapIntensity,vertexColors:material.vertexColors}};
 };return window.__plantLightDiagnostic('baseline');
}`;
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:320,height:200},deviceScaleFactor:1});page.setDefaultTimeout(900000);
  page.on('pageerror',e=>{report.errors.push(e.message);save();});page.on('console',m=>{if(m.type()==='error'&&/THREE|WebGL|shader|GL_INVALID/.test(m.text())){report.errors.push(m.text());save();}});
  await page.route('**/assets/material-review-*.js',route=>route.fulfill({contentType:'application/javascript',body:moduleSource}));
  await page.addInitScript(()=>{let api;Object.defineProperty(window,'__everwild',{configurable:true,get:()=>api,set:v=>{api=v;queueMicrotask(()=>api.stop?.());}});});
  await page.goto('http://127.0.0.1:5229/?qa=1');await page.waitForFunction(()=>window.__everwild?.replayCapture);await page.waitForSelector('#loading',{state:'detached'});
  await page.addStyleTag({content:'#app > :not(#game){visibility:hidden!important}'});
  await page.evaluate(s=>__everwild.replayCapture({...s,weatherMode:'matched',settle:true}),input);
  await page.setViewportSize({width:640,height:400});await page.evaluate(()=>window.dispatchEvent(new Event('resize')));
  report.replay=await page.evaluate(s=>__everwild.replayCapture({...s,weatherMode:'matched',settle:true}),input);
  report.initial=await page.evaluate(()=>__everwild.materialReview());save();console.log('DIAGNOSTIC READY');
  for(const mode of ['baseline','no-receive','no-cast','no-shadows','thin-leaf']){
   const state=await page.evaluate(mode=>{const state=__plantLightDiagnostic(mode);__everwild.reviewTone({});return state;},mode);
   const file=path.join(out,mode+'.png');await page.screenshot({path:file});report.frames.push({file,state});save();console.log('CAPTURED',mode);
  }
  await page.evaluate(()=>{__plantLightDiagnostic('baseline');__everwild.effects(false);});const file=path.join(out,'raw-baseline.png');await page.screenshot({path:file});report.frames.push({file,kind:'Post-processing disabled only; production shadows restored'});
 }finally{report.completedAt=new Date().toISOString();save();await browser.close();}
 if(report.errors.length)throw Error(report.errors.join('\n'));
})().catch(e=>{console.error(e);process.exitCode=1;});
