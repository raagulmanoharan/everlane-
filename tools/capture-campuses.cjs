const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('fs');
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const report={errors:[],captures:[]};
 try{
  const p=await browser.newPage({viewport:{width:1440,height:810},deviceScaleFactor:1});
  p.on('pageerror',e=>{report.errors.push(e.message);console.log('ERROR',e.message);});
  p.on('console',m=>{if(m.type()==='error'){report.errors.push(m.text());console.log('ERROR',m.text().slice(0,1600));}});
  await p.goto((process.env.GAME_URL||'http://127.0.0.1:5386')+'/?qa=1&seed=evergreen',{timeout:180000});
  await p.waitForFunction(()=>window.__everwild?.snapshot().frames>=2,null,{timeout:420000});
  await p.evaluate(()=>window.__everwild.stop());report.build=await p.locator('script[type=module]').getAttribute('src');
  const targets=JSON.parse(fs.readFileSync('artifacts/campus-targets.json'));
  const shots=process.env.CAPTURE_SET==='service'?[['records',['service']]]:[['records',['gate','overview','foundation']],['church',['overview']],['frontage',['front']]];
  for(const [target,modes]of shots){
   const lot=targets[target];if(!lot)continue;
   await p.evaluate(z=>window.__everwild.relocate(z),lot.routeZ);await p.evaluate(()=>window.__everwild.botanyReady());
   await p.evaluate(z=>{const q=window.__everwild,offset=((1.3-Math.abs(z-180)/4000)%4+4)%4;q.climate({elapsed:1800*(Math.floor(offset*7)+.44),weatherAmount:.10,wetness:.38,mist:.2,cloudCover:.78,mood:.7,warmth:.12});q.evolve(.1);},lot.routeZ);
   console.log('prepared',target);
   for(const mode of modes){const state=await p.evaluate(({id,mode})=>window.__everwild.surveyLandmark(id,mode),{id:lot.id,mode});const file=`campus-${target}-${mode}.jpg`;await p.screenshot({path:'public/review/'+file,type:'jpeg',quality:92,timeout:240000});report.captures.push({target,mode,file,state});console.log('captured',file);}
  }
  if(process.env.CAPTURE_SET!=='service'){const lot=targets.records;await p.evaluate(z=>window.__everwild.relocate(z),lot.routeZ);await p.evaluate(()=>window.__everwild.botanyReady());
  await p.evaluate(()=>{const q=window.__everwild;q.climate({elapsed:1800*(Math.floor(q.snapshot().weather.elapsed/1800)+.02),cloudCover:.9,mist:.38,wetness:.68});});
  const state=await p.evaluate(id=>window.__everwild.surveyLandmark(id,'gate'),lot.id);await p.screenshot({path:'public/review/campus-night.jpg',type:'jpeg',quality:92,timeout:240000});report.captures.push({target:'records',mode:'night',file:'campus-night.jpg',state});}
  report.passed=report.errors.length===0;if(!report.passed)throw Error(report.errors.join('\n'));
 }finally{fs.writeFileSync(process.env.CAPTURE_SET==='service'?'artifacts/campus-service-review.json':'artifacts/campus-game-review.json',JSON.stringify(report,null,2));await browser.close();}
 console.log('Campus review passed');
})().catch(e=>{console.error(e);process.exit(1);});
