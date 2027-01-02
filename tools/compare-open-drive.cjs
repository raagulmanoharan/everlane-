// Local-only reproducible photo run. Read the actual game target before
// DOM overlays. Never introduce a capture endpoint in the shipped bundle.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const root=path.resolve(__dirname,'..'),out=path.resolve(process.argv[2]||'artifacts/open-drive');
const evidence=require('../docs/qa/canopy/samples.json');
const cases=['woods','cabin','summit','pier'];
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const header=read('tools/narrative/sample-hook.txt').split('  const qa=story.qa;')[0];
const hook=header+'\n  const rig=window.driveRig={};window.drivePhoto=async shot=>{\n'+read('tools/open-drive-photo.txt')+'\n};';
const edits=[
 ['pixelRatio:presentationPixelRatio(v.width,v.height,devicePixelRatio,mobile,reduced)','pixelRatio:1'],
 ['renderPixelLimits(v.width,v.height,devicePixelRatio,mobile,reduced)','{baseRatio:1,minRatio:1}'],
 ['    pickupCamera.frame(car);','    pickupCamera.frame(car);window.driveRig?.place?.();'],
 ["usageEvent('game_loaded');",'{\n'+hook+'\n}']
];
async function main(){
 const {createServer}=await import('vite');
 fs.mkdirSync(out,{recursive:true});
 const server=await createServer({root,cacheDir:path.join(out,'vite-cache'),server:{host:'127.0.0.1',port:0,watch:null,hmr:false},
   plugins:[{name:'open-drive-photos',enforce:'pre',transform(code,id){
    if(id!==path.join(root,'src/main.js'))return;
    for(const [key,value]of edits){
     assert(code.includes(key),'Missing capture anchor '+key);
     code=code.replace(key,()=>value);
    }
    return code;
   }}]});
 let browser;
 try{
  await server.listen();
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,
    args:['--disable-background-networking','--disable-gpu-watchdog','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=gl-egl','--ignore-gpu-blocklist']});
  const p=await browser.newPage({viewport:{width:1920,height:1080}});
  p.setDefaultTimeout(480000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error'&&/shader|webgl|three/i.test(m.text()))errors.push(m.text())});
  await p.goto('http://127.0.0.1:'+server.httpServer.address().port+'/?graphics=safe&qa=1&entry=drive&mode=free&view=cockpit',{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>!!window.drivePhoto||document.body.dataset.uiState==='error');
  await p.keyboard.press('Shift');
  for(const name of cases){
   const {inputs,coordinates}=evidence['H'+name];
   const {jpeg,...run}=await p.evaluate(shot=>window.drivePhoto(shot),inputs);
   assert.deepEqual(errors,[]);
   for(const key of ['scenePixels','storagePixels','outputPixels'])assert.deepEqual(run.presentation[key],[1920,1080]);
   assert.equal(run.minContacts,4);
   assert.equal(run.cost.length,inputs.n);
   for(const [i,t]of run.trace.entries()){
    for(const key of ['xyz','camera'])assert(t[key].every((v,j)=>Math.abs(v-coordinates[i][key][j])<.01),name+' '+key+' shifted');
   }
   fs.writeFileSync(path.join(out,name+'.jpg'),Buffer.from(jpeg,'base64'));
   fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify(run,null,2)+'\n');
   console.log(name,run.backend,run.cost.map(s=>Math.round(s.ms)));
  }
 }finally{await browser?.close();await server.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
