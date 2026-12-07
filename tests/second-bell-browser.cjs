// Browser presentation/audio lifecycle; physics journeys are checked separately.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
(async()=>{const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
const report={passed:false,errors:[]};
try{const page=await browser.newPage();page.on('pageerror',e=>report.errors.push(e.message));await page.goto((process.env.GAME_URL||'http://127.0.0.1:5402')+'/credits.html');
report.result=await page.evaluate(async()=>{
 const [{createDrivingAudio},{installSecondBell},THREE,{COUNTY_ASSET_ROOT},{loadCountyAtlas}]=await Promise.all([import('/src/drive-audio.js'),import('/src/second-bell-browser.js'),import('/node_modules/three/build/three.module.js'),import('/src/county-release.js'),import('/src/county-atlas.js')]);
 const county=await loadCountyAtlas(p=>fetch(COUNTY_ASSET_ROOT+'/'+p.split('/').pop()));
 const plan=county.sites.find(s=>s.id==='echo_underpass'),world={authored:()=>({plan:()=>plan}),groundHeightAt:()=>plan.y},scene=new THREE.Scene();
 let contexts=0;const driving=createDrivingAudio({contextFactory:()=>{contexts++;return new AudioContext();}});await driving.unlock();
 const encounter=installSecondBell({world,params:new URLSearchParams('speech=recorded'),scene,audio:driving});
 const position={...encounter.anchors.bay},forward={x:0,z:-1};
 const step=()=>encounter.update(.05,position,0,position,forward,true,true,true);step();
 for(let i=0;i<100&&(!encounter.state.bellDecoded||encounter.state.voiceClips<6||!encounter.state.figure.ready);i++)await new Promise(r=>setTimeout(r,100));
 step();const ready=encounter.state,offer=[...document.querySelectorAll('button')].find(b=>b.textContent==='Offer a lift');
 const offerVisible=!!offer&&!offer.hidden;offer.click();step();const riding=encounter.state;
 encounter.suspend();const suspended=encounter.state,visibleButtons=[...document.querySelectorAll('aside[aria-label="Return Crossing encounter"] button')].filter(b=>!b.hidden).length;
 const drivingStillRunning=driving.getBus()?.context.state==='running';window.dispatchEvent(new PageTransitionEvent('pagehide'));driving.dispose();
 return{contexts,ready,offerVisible,riding,suspended,visibleButtons,drivingStillRunning,sceneChildrenAfterDispose:scene.children.length,uiDisposed:!document.querySelector('aside[aria-label="Return Crossing encounter"]')};
});
const r=report.result;assert.equal(r.contexts,1);assert(r.ready.figure.ready&&r.ready.figure.visible&&!r.ready.figure.error);assert(r.ready.bellDecoded&&r.ready.voiceClips===6);assert(r.ready.decodedBytes<6*1024*1024);assert(r.offerVisible&&r.riding.riding&&!r.riding.figure.visible);assert(!r.suspended.offer&&!r.suspended.speaking&&r.visibleButtons===0);assert(r.drivingStillRunning);assert.equal(r.sceneChildrenAfterDispose,0);assert(r.uiDisposed);assert.deepEqual(report.errors,[]);report.passed=true;console.log(JSON.stringify(report));
}finally{fs.mkdirSync('artifacts/atmosphere-pass',{recursive:true});fs.writeFileSync('artifacts/atmosphere-pass/second-bell-browser.json',JSON.stringify(report,null,2));await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
