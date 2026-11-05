const fs=require('node:fs');
const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const views=JSON.parse(fs.readFileSync('experiments/webgpu-sector/detail-views.json'));
const destination=process.env.CAPTURE_DIR||'docs/plans/webgpu-sector/coast/refinement/after';
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',env:{...process.env,VK_ICD_FILENAMES:'/usr/lib/chromium/vk_swiftshader_icd.json'},args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-webgpu','--enable-features=Vulkan','--use-vulkan=swiftshader','--use-angle=swiftshader','--disable-vulkan-surface']});
 try{
 const page=await browser.newPage({viewport:{width:1600,height:900}}),errors=[],http=[];
 page.on('pageerror',e=>{errors.push(e.message);console.log('ERROR',e.message)});
 page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,1800))});
 page.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('favicon.ico'))http.push({url:r.url(),status:r.status()})});
 await page.goto((process.env.COAST_URL||'http://127.0.0.1:5265/')+'?scene=coast&capture=1');
 await page.waitForFunction(()=>window.coast?.ready||document.querySelector('#error'),{},{timeout:300000});if(await page.locator('#error').count())throw Error(await page.locator('#error').textContent());console.log('READY');
 const report={kind:'Actual native WebGPU diagnostic captures, fixed camera positions, not driving evidence',viewport:[1600,900],shots:[],errors,http};
 fs.mkdirSync(destination,{recursive:true});
 for(const view of views){
 const png=await page.evaluate(async v=>{coast.camera.position.fromArray(v.position);coast.camera.fov=v.fov;coast.camera.lookAt(...v.target);coast.camera.updateProjectionMatrix();coast.camera.updateMatrixWorld();coast.clock.value=12;coast.setNight(!!v.night);await coast.render();return coast.renderer.domElement.toDataURL('image/png').split(',')[1]},view);
 fs.writeFileSync(destination+'/'+view.name+'.png',Buffer.from(png,'base64'));
 report.shots.push({view,...await page.evaluate(()=>coast.stats()),pose:view.name});console.log('CAPTURE',view.name);
 }
 report.resources=[];for(let i=0;i<3;i++){await page.evaluate(async i=>{coast.clock.value=13+i;await coast.render()},i);report.resources.push(await page.evaluate(()=>coast.stats().memory));}
 fs.writeFileSync(destination+'/capture.json',JSON.stringify(report,null,2));
 if(errors.length||http.length||report.shots.some(s=>s.errors.length))throw Error(JSON.stringify({errors,http,shader:report.shots.flatMap(s=>s.errors)}));
 console.log('COMPLETE');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
