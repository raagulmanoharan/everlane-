// Native WebGPU compilation/readback gate; software timings are not desktop FPS.
const fs=require('node:fs'),path=require('node:path');
const {createRequire}=require('node:module');
const requireRuntime=createRequire('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/package.json');
let playwright;try{playwright=require('playwright');}catch{playwright=requireRuntime('playwright');}
const root=path.resolve(__dirname,'../..'),output=path.resolve(process.env.CAPTURE_OUTPUT||'artifacts/webgpu-port/material-gate');
const mirrorBaselineCommit=process.env.GATE_MIRROR_BASELINE;
const mirrorBaselineRoot=process.env.GATE_MIRROR_BASELINE_ROOT&&path.resolve(process.env.GATE_MIRROR_BASELINE_ROOT);
const sourceBaselineRoot=process.env.GATE_SOURCE_BASELINE_ROOT&&path.resolve(process.env.GATE_SOURCE_BASELINE_ROOT);
const sourceBaselineRef=process.env.GATE_SOURCE_BASELINE_REF;
if(sourceBaselineRoot&&(!sourceBaselineRef||!/^[0-9a-f]{7,40}$/.test(sourceBaselineRef)))throw Error('A full source baseline needs its hexadecimal revision label');
if(sourceBaselineRoot&&mirrorBaselineCommit)throw Error('Choose one full-source or mirror-only baseline owner');
if(mirrorBaselineCommit&&!/^[0-9a-f]{7,40}$/.test(mirrorBaselineCommit))throw Error('A hexadecimal baseline commit is required');
if(mirrorBaselineRoot&&!mirrorBaselineCommit)throw Error('A baseline root must have an explicit baseline commit label');
const baselineSource=file=>mirrorBaselineRoot?fs.readFileSync(path.join(mirrorBaselineRoot,file),'utf8'):require('node:child_process').execFileSync('git',['show',mirrorBaselineCommit+':'+file],{cwd:root,encoding:'utf8'});
const mirrorBaselineSource=mirrorBaselineCommit?baselineSource('src/mirrors.js'):null;
// Freeze the helper too: swapping only mirrors.js would import candidate
// scheduling into a baseline module that already depends on this helper.
const mirrorBaselineHelper=mirrorBaselineSource?.includes("'./render/mirror-shadow-reuse.js'")?baselineSource('src/render/mirror-shadow-reuse.js'):null;
const port=Number(process.env.CAPTURE_PORT||5421);
const report={kind:'Diagnostic primitives using existing game material maps; not gameplay',backend:'native WebGPU',softwareAdapter:true,viewport:[960,540],errors:[],shots:[]};
const sourceModules={};
if(sourceBaselineRoot){report.sourceBaselineRoot=sourceBaselineRoot;report.sourceBaselineRef=sourceBaselineRef;}
report.sourceModules=sourceModules;
if(mirrorBaselineCommit)report.mirrorBaselineCommit=mirrorBaselineCommit;
if(mirrorBaselineRoot)report.mirrorBaselineRoot=mirrorBaselineRoot;
if(mirrorBaselineCommit){const hash=s=>require('node:crypto').createHash('sha256').update(s).digest('hex');report.mirrorBaselineModules={'src/mirrors.js':hash(mirrorBaselineSource),...(mirrorBaselineHelper?{'src/render/mirror-shadow-reuse.js':hash(mirrorBaselineHelper)}:{})};}
fs.mkdirSync(output,{recursive:true});
(async()=>{
 const {createServer}=await import('vite');
 const server=await createServer({root,cacheDir:path.join(output,'vite-cache'),optimizeDeps:{entries:[path.join(root,'tools/webgpu',process.env.GATE_FIXTURE||'material-fixture.js')]},server:{host:'127.0.0.1',port,strictPort:true,hmr:false,watch:null},plugins:[{name:'material-gate',enforce:'pre',transform(code,id){
  // The same diagnostic can compile the complete original production graph.
  // Freeze every existing src module, not only a changed caller whose imports
  // would otherwise silently resolve to candidate helpers.
  const filename=id.split('?')[0],relative=path.relative(root,filename);
  if(relative.startsWith('src'+path.sep)&&filename.endsWith('.js')){
   if(sourceBaselineRoot){
    const original=path.join(sourceBaselineRoot,relative);
    if(!fs.existsSync(original))throw Error('Source module did not exist in the selected baseline: '+relative);
    code=fs.readFileSync(original,'utf8');
   }
   sourceModules[relative.replaceAll(path.sep,'/')]=require('node:crypto').createHash('sha256').update(code).digest('hex');
   if(sourceBaselineRoot)return code;
  }
  // Explicit mirror baseline variant; no source checkout is reset or edited.
  if(mirrorBaselineSource&&id.split('?')[0].endsWith('/src/mirrors.js'))return mirrorBaselineSource;
  if(mirrorBaselineHelper&&id.split('?')[0].endsWith('/src/render/mirror-shadow-reuse.js'))return mirrorBaselineHelper;
  // Only explicit diagnostic module variants force intersection rejection.
  // The production module and algorithm are never changed by this test.
  if(!id.includes('/src/render/reflection-stage.js?__gate='))return null;
  const marker='If( confidence.lessThan( .025 ), () => {';
  if(!code.includes(marker))throw Error('Reflection diagnostic insertion point changed');
  const variant=id.split('__gate=')[1];
  const injection=variant==='reject-first'?'If( refinedHits.equal( 1 ), () => { confidence.assign( 0. ); } );':variant==='reject-all'?'confidence.assign( 0. );':null;
  if(!injection)throw Error('Unknown reflection diagnostic');
  return code.replace(marker,injection+'\n'+marker);
 },configureServer(server){server.middlewares.use((req,res,next)=>{if(req.url!=='/__materials')return next();res.setHeader('Content-Type','text/html');res.end('<html><head><link rel="icon" href="data:,"/><style>body{margin:0;background:#000}canvas{display:block}</style></head><body><script type="module" src="/tools/webgpu/'+(process.env.GATE_FIXTURE||'material-fixture.js')+'"></script></body></html>');});}}]});
 await server.listen();
 let browser;
 try{
  browser=await playwright.chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',env:{...process.env,VK_ICD_FILENAMES:'/usr/lib/chromium/vk_swiftshader_icd.json'},args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-webgpu','--enable-features=Vulkan','--use-vulkan=swiftshader','--use-angle=swiftshader','--disable-vulkan-surface']});
  const page=await browser.newPage({viewport:{width:960,height:540}});page.setDefaultTimeout(120000);
  report.browser=browser.version();
  page.on('pageerror',e=>{report.errors.push(e.message);console.error(e.message);});
  page.on('console',m=>{if(m.type()==='error'){report.errors.push(m.text());console.error(m.text().slice(0,1500));}});
  await page.goto('http://127.0.0.1:'+port+'/__materials');await page.waitForFunction(()=>window.__ready);
  const selected=process.env.GATE_ONLY?process.env.GATE_ONLY.split(','):['dry','wet','snow','clouds','water','surfaces','vegetation','pipeline'];
  for(const state of selected){
   const {image,...data}=await page.evaluate(s=>['dry','wet','snow'].includes(s)?__materials.frame(s):__materials[s](),state);
   if(data.shaders){fs.writeFileSync(path.join(output,'shaders.json'),JSON.stringify(data.shaders));delete data.shaders;}
   if(data.debug){for(const [name,img]of Object.entries(data.debug))fs.writeFileSync(path.join(output,state+'-'+name+'.png'),Buffer.from(img.split(',')[1],'base64'));delete data.debug;}
   const file=state+'.png';fs.writeFileSync(path.join(output,file),Buffer.from(image.split(',')[1],'base64'));
   const pixels=await page.evaluate(async image=>{const blob=await(await fetch(image)).blob(),bitmap=await createImageBitmap(blob),canvas=new OffscreenCanvas(96,54),ctx=canvas.getContext('2d');ctx.drawImage(bitmap,0,0,96,54);bitmap.close();const rgba=ctx.getImageData(0,0,96,54).data;let sum=0,visible=0;for(let i=0;i<rgba.length;i+=4){const value=(rgba[i]+rgba[i+1]+rgba[i+2])/3;sum+=value;if(value>3)visible++;}return {mean:sum/(rgba.length/4),visibleFraction:visible/(rgba.length/4)};},image);
   if(pixels.mean<1||pixels.visibleFraction<.05)report.errors.push('Black/empty native image: '+state);
   report.shots.push({file,pixels,...data});console.log('CAPTURED',state);
  }
  await page.evaluate(()=>__materials.dispose());
  report.passed=report.errors.length===0&&report.shots.every(s=>s.renderer.backend==='WebGPU'&&!s.renderer.errors.length);
  if(!report.passed)throw Error('Material GPU gate failed');
 }finally{await browser?.close();await server.close();}
})().catch(e=>{report.failure=e.stack;process.exitCode=1;}).finally(()=>{fs.writeFileSync(path.join(output,'report.json'),JSON.stringify(report,null,2));console.log(report.passed?'PASS':'FAIL',output);});
