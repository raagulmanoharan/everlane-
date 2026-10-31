const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('fs');
(async()=>{
  const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const plantsOnly=process.env.PLANTS==='1', report={errors:[],captures:[]};
  try {
    const page=await browser.newPage({viewport:{width:1440,height:810},deviceScaleFactor:1});
    page.on('pageerror',e=>{report.errors.push(e.message);console.log('ERROR',e.message);});
    page.on('console',m=>{if(m.type()==='error'){report.errors.push(m.text());console.log('CONSOLE',m.text().slice(0,1800));}});
    await page.goto('http://127.0.0.1:5380/?qa=1&seed=evergreen&mood=neighborhood',{timeout:180000});
    await page.waitForFunction(()=>window.__everwild?.snapshot().frames>=2,undefined,{timeout:420000});
    await page.evaluate(()=>window.__everwild.stop());
    report.build=await page.locator('script[type=module]').getAttribute('src');
    report.initial=await page.evaluate(()=>window.__everwild.botanyReady());
    console.log('prepared',JSON.stringify(report.initial));
    await page.evaluate(()=>{
      const q=window.__everwild,z=q.snapshot().position[2],offset=((1.3-Math.abs(z-180)/4000)%4+4)%4;
      q.climate({elapsed:1800*(Math.floor(offset*7)+.45),weatherAmount:.05,wetness:.2,mist:.12,cloudCover:.65,mood:.6,warmth:.1,wind:.8});q.evolve(.1);
    });
    const save=async(name,state)=>{
      await page.screenshot({path:'public/review/ez-fidelity-'+name+'.jpg',type:'jpeg',quality:92,timeout:240000});
      report.captures.push({name,state});console.log('captured',name);
    };
    await save('ash',await page.evaluate(()=>window.__everwild.surveyTree('Ash')));
    await save('leaves',await page.evaluate(()=>window.__everwild.surveyTree('Ash',true)));
    for(const kind of ['shrub','grass'])await save(kind,await page.evaluate(k=>window.__everwild.surveyPlant(k),kind));
    await save('neighborhood',await page.evaluate(()=>window.__everwild.surveyStreet()));
    await page.evaluate(()=>window.__everwild.relocate(180));
    await page.evaluate(()=>window.__everwild.botanyReady());
    await save('road',await page.evaluate(()=>window.__everwild.view('third-person')));
    if(report.errors.length)throw new Error(report.errors.join('\n'));
    report.passed=true;
  } finally {
    fs.writeFileSync(`artifacts/ez-fidelity-review.json`,JSON.stringify(report,null,2));
    await browser.close();
  }
  console.log(JSON.stringify({passed:report.passed,errors:report.errors}));
})().catch(e=>{console.error(e);process.exit(1)});
