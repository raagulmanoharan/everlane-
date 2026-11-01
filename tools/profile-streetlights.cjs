// Diagnostic against real loaded neighborhood chunks; software WebGL is not a
// hardware GPU benchmark. Runtime access is added only to the served module.
const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs'),assert=require('node:assert/strict');
const label=process.argv[2]||'candidate';
if(!/^[a-z0-9-]+$/.test(label))throw new Error('Invalid profile label');
const base=process.env.PROFILE_URL||'http://127.0.0.1:5410';
function stats(a){const s=a.slice().sort((x,y)=>x-y),at=p=>s[Math.min(s.length-1,Math.floor(s.length*p))];return{count:s.length,medianMs:at(.5),p95Ms:at(.95),p99Ms:at(.99),maxMs:s.at(-1)};}
(async()=>{
 fs.mkdirSync('artifacts',{recursive:true});
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const errors=[];
 try{
  const page=await browser.newPage({viewport:{width:640,height:400}});
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.route(/\/src\/main\.js(?:\?.*)?$/,async route=>{
   const response=await route.fetch();let body=await response.text();
   const needle='const drivingAudio=createDrivingAudio({seed:worldSeed}),nightLighting=createNightLighting(scene,world);';
   if(!body.includes(needle))throw new Error('Light probe injection target missing');
   body=body.replace(needle,needle+'window.__lightProbe={world,nightLighting,environment,renderer,get position(){return position;}};');
   await route.fulfill({response,body});
  });
  await page.goto(`${base}/?qa=1&seed=evergreen&mood=neighborhood`,{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(()=>window.__everwild?.snapshot().frames>1,null,{timeout:300000});
  const result=await page.evaluate(()=>{
   window.__everwild.stop();const {world,nightLighting,environment,renderer,position}=window.__lightProbe;
   const lamps=[...world.chunks.values()].flatMap(c=>c.group.userData.streetLamps||[]);
   if(!lamps.length)throw new Error('No street lamps in neighborhood scenario');
   const anchor=lamps.slice().sort((a,b)=>Math.abs(a.z-position.z)-Math.abs(b.z-position.z))[0];
   const p=position.clone(),state={...environment.state,daylight:0,mist:.8,cloudCover:.95},times=[],transitions=[];let previous='',maxActive=0;
   for(let i=0;i<1000;i++){
    p.z=anchor.z+80-i*.16;p.x=world.roadCenter(p.z)-1.8;
    const t=performance.now();nightLighting.update(.05,p,state);times.push(performance.now()-t);
    const s=nightLighting.state,key=s.streetTargets.join(',');maxActive=Math.max(maxActive,s.streetActive);
    if(key!==previous){transitions.push({step:i,z:p.z,targets:s.streetTargets,active:s.streetActive});previous=key;}
   }
   const programsBefore=renderer.info.programs?.length??0,comparisons=[];
   for(const enabled of [false,true,false,true]){
    const before=renderer.info.programs?.length??0,t=performance.now();
    window.__everwild.localLighting(enabled);renderer.getContext().finish();
    comparisons.push({enabled,elapsedMs:performance.now()-t,programsBefore:before,programsAfter:renderer.info.programs?.length??0});
   }
   return {times,transitions,maxActive,lamps:lamps.length,anchor:{x:anchor.x,z:anchor.z},programsBefore,comparisons};
  });
  assert(result.maxActive>0,'neighborhood must have lit street fixtures');assert.equal(errors.length,0,errors.join('\n'));
  const report={label,scenario:'evergreen neighborhood; 160 m simulated light selection, no world streaming; software WebGL light-toggle comparison',lightingUpdate:stats(result.times),...result,errors};delete report.times;
  fs.writeFileSync(`artifacts/streetlights-${label}.json`,JSON.stringify(report,null,2));console.log(JSON.stringify(report));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
