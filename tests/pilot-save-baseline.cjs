// Real browser storage and production modules on a separate ephemeral origin.
// This is a persistence fixture, not a native game/photo-mode acceptance drive.
const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
 const report={kind:'Fresh unchanged-reload persistence fixture; not native gameplay acceptance',errors:[]};
 try{
  const context=await browser.newContext();const page=await context.newPage();
  page.on('pageerror',e=>report.errors.push(e.message));
  await page.route('**/pilot-save-fixture',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>Save fixture</title><main id="pause"></main>'}));
  const url=(process.env.PILOT_URL||'http://127.0.0.1:5240')+'/pilot-save-fixture';
  const inspect=async(create)=>page.evaluate(async create=>{
   const [{createPhotoLibrary},{createDiscoveryJournal},sites]=await Promise.all([import('/src/photo-library.js'),import('/src/discovery-journal.js'),fetch('/world/mere-v2/sites.json').then(r=>r.json())]);
   const library=createPhotoLibrary(),ids=['keeper_pier','north_observatory'];
   if(create){
    const canvas=document.createElement('canvas');canvas.width=1280;canvas.height=960;const c=canvas.getContext('2d');c.fillStyle='#273d48';c.fillRect(0,0,1280,960);c.fillStyle='#9a8050';c.fillRect(120,650,1040,180);
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.94));
    await library.save({id:'pilot-baseline-photo',createdAt:1700000000000,filename:'baseline.jpg',width:1280,height:960,thumbnail:canvas.toDataURL('image/jpeg',.5),siteId:'keeper_pier'},blob);
    localStorage.setItem('everwild-night-survey-v1',JSON.stringify({evergreen:{ids,time:1700000000000}}));
   }
   const world={county:{manifest:{siteIds:sites.map(p=>p.id)}},authored:()=>({plan:id=>sites.find(p=>p.id===id)})};
   const journal=createDiscoveryJournal({world,seed:'evergreen',pauseMenu:document.querySelector('#pause')});
   const photos=await library.list(),blob=await library.get('pilot-baseline-photo');
   const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),v=>v.toString(16).padStart(2,'0')).join('');
   const result={photos,photoHash:hash,photoBytes:blob.size,discoveries:journal.state.found,names:[...document.querySelectorAll('.guide-entry-name')].map(e=>e.textContent),rawDiscoveries:localStorage.getItem('everwild-night-survey-v1')};journal.dispose();return result;
  },create);
  await page.goto(url);report.before=await inspect(true);await page.reload();report.after=await inspect(false);
  assert.deepEqual(report.after,report.before);assert.deepEqual(report.after.discoveries,['keeper_pier','north_observatory']);assert.equal(report.after.photos.length,1);assert.equal(report.after.names.length,2);assert.deepEqual(report.errors,[]);report.passed=true;
 }finally{fs.mkdirSync('artifacts/pattern-language-pilots-2026-11-05',{recursive:true});fs.writeFileSync('artifacts/pattern-language-pilots-2026-11-05/save-baseline.json',JSON.stringify(report,null,2));await browser.close();}
 console.log('Production photo library and discovery journal preserve representative saved data across a real browser reload.');
})().catch(e=>{console.error(e);process.exitCode=1;});
