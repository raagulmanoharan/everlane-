const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'),fs=require('fs'),assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const errors=[],shots=[];try{
 const page=await browser.newPage({viewport:{width:960,height:576}});page.setDefaultTimeout(300000);page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('503'))errors.push(m.text());});await page.route('https://**/*',r=>r.fulfill({status:503,body:'Offline visual review'}));
 await page.goto('http://127.0.0.1:5402/?qa=1&seed=evergreen');await page.waitForFunction(()=>window.__everwild?.snapshot().frames>0);await page.evaluate(()=>__everwild.stop());await page.waitForSelector('#loading',{state:'detached'});console.log('READY');
 const plans=await page.evaluate(()=>__everwild.authoredPlans().map(p=>({id:p.id,name:p.name,z:p.z,mapCode:p.mapCode,style:p.journey.style})));
 const views={keeper_pier:'.65:site',north_observatory:'.55',last_mile_overlook:'.48:edge',reservoir_steps:'.8:site',orchard_screen:'.57:site',departure_court:'.27',relay_garden:'.40',blue_hour_lido:'.55',echo_underpass:'.82',winter_conservatory:'.65:site'};
 const frames=plans.map(p=>({id:p.id,view:'journey:main:'+views[p.id],name:'journey-'+p.id}));
 frames.push({id:'keeper_pier',view:'waterfront',name:'journey-wharf-arrival'},{id:'north_observatory',view:'journey:main:.12',name:'journey-meridian-entry'},{id:'echo_underpass',view:'journey:exit:.60',name:'journey-crossing-exit'});
 for(const frame of frames.filter(f=>!process.env.JOURNEY_REVIEW_ONLY||process.env.JOURNEY_REVIEW_ONLY.split(',').includes(f.id))){
  const p=plans.find(p=>p.id===frame.id);await page.evaluate(z=>__everwild.climate({elapsed:1800*7*(8.4-Math.abs(z-180)/4000),solarElapsed:1800*7.4,weatherAmount:.35,wetness:.72,mist:.8}),p.z);
  const state=await page.evaluate(async f=>{const s=await __everwild.surveyAuthored(f.id,f.view);return{render:s.render,chunks:s.chunks,site:{id:s.site.id,style:s.site.journey.style,length:s.site.journey.length},vegetation:s.scenery?.vegetation?.uploads};},frame);
  await page.locator('.discovery-notice').evaluateAll(nodes=>nodes.forEach(n=>n.style.visibility='hidden'));
  await page.screenshot({path:'public/review/'+frame.name+'.jpg',type:'jpeg',quality:91});shots.push({...frame,...state});console.log('CAPTURE',frame.name);assert(state.chunks<=121);
 }
 assert.equal(errors.length,0,errors.join('\n'));const output='artifacts/discovery-journey-review.json',previous=process.env.JOURNEY_REVIEW_ONLY&&fs.existsSync(output)?JSON.parse(fs.readFileSync(output)).shots:[];const allShots=[...previous.filter(p=>!shots.some(s=>s.name===p.name)),...shots];fs.writeFileSync(output,JSON.stringify({passed:true,errors,shots:allShots},null,2));console.log('PASSED');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exit(1)});
