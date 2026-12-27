// Offline QA from the repository root. Run the Jolt tests first with
// ARRIVAL_TRACES=artifacts/field-drives/paths for campuses, /latest for
// hills and streets, /parking for the parking trace. Supply an output folder
// and one or more site IDs or 'all'. Alternatively use PACKED=1 to replay
// the quantised gallery poses without rerunning the physics tests.
// Set WEBGL=1 to use Three's compatibility backend
// with the desktop scene and postprocessing intact. Set SNAPSHOT to a source
// archive root with a src/ directory for a repeatable earlier baseline.
import {createServer} from 'vite';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {existsSync,mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {resolve,join,relative} from 'node:path';
import {tmpdir} from 'node:os';
import {decodeTrace,keyFor,sites} from './field-records.js';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const [folder,...ids]=process.argv.slice(2);
if(!folder||!ids.length)throw Error('Usage: node tools/site_design/drive-capture.mjs output-directory all|site [site…]');
const names=ids.length===1&&ids[0]==='all'?[...sites.map(s=>s.id),'last_mile_parking']:ids;
const packed=process.env.PACKED==='1';
const width=Number(process.env.WIDTH||512),height=Math.round(width*9/16);
const tier=Number(process.env.TIER||3);
const gl=process.env.WEBGL==='1',snapshot=process.env.SNAPSHOT;
const out=resolve(folder),paths=process.env.PATHS||'artifacts/field-drives/paths';
const latest=process.env.LATEST??'artifacts/field-drives/latest';
const parking=process.env.PARKING||'artifacts/field-drives/parking';
const mark=(...args)=>console.log((performance.now()/1000).toFixed(1)+'s',...args);

// Nearest recorded pose to the survey entrance or the beginning of the turnout.
// Start before the turn, continue beyond it. The hillside drives run to the bay.
const at={
  keeper_pier:250,north_observatory:168,last_mile_overlook:166,reservoir_steps:174,
  orchard_screen:169,departure_court:174,relay_garden:174,blue_hour_lido:220,
  echo_underpass:168,winter_conservatory:173,hollow_grove:202,sad_hill:175,
  greyhaven_field:147,sound:141,'high-pass':146,crescent:146,'west-reach':143
};
// At the street frontages there is no turn. Keep the pass-by at real speed.
const streetStart={dunwich:41,crosstown:31};
const toBay={'high-pass':146,crescent:134};
function request(id){
  const reverse=id==='last_mile_parking',street=Object.hasOwn(streetStart,id);
  if(!reverse&&!street&&!Object.hasOwn(at,id))throw Error('Unknown approach '+id);
  const site=sites.find(s=>s.id===(reverse?'last_mile_overlook':id));
  const revised=latest&&join(latest,id+'.json');
  const path=packed?join('docs/art-direction/site-design/replay',keyFor(site,reverse?'parking':site.clips[0])+'.json'):
    reverse?join(parking,site.id+'.json'):
    revised&&existsSync(revised)?revised:join(paths,id+'.json');
  const input=readFileSync(path);
  const data=JSON.parse(input);
  const trace=packed?{id:site.id,frames:decodeTrace(data)}:data[0];
  if(reverse&&!packed){
    // The trace is unsigned. Project displacement onto local +Z (reverse)
    // as in pack-drives.mjs, retaining the exact recorded body transforms.
    const frames=trace.frames;
    for(const [i,f] of frames.entries()){
      const a=frames[i-1]??f,b=frames[i+1]??f;
      const dx=b.position[0]-a.position[0],dz=b.position[2]-a.position[2];
      const [x,y,z,w]=f.quaternion;
      if(dx*2*(x*z+w*y)+dz*(1-2*(x*x+y*y))>0)f.speed*=-1;
    }
  }
  const step=Number(process.env.STEP??(street?1:3));
  // At Last Mile include turn-in, stop, reverse through the turn and pull-away.
  const start=Number(process.env.FIRST??(reverse?174:street?streetStart[id]:at[id]-60));
  const count=Number(process.env.COUNT??(reverse?156:street?60:toBay[id]??50));
  if(![step,start,count].every(Number.isInteger)||step<=0||count<=0||start<0||
     trace.id!==site.id||!trace.frames[start+(count-1)*step])throw Error('Invalid recording window for '+id);
  const digest=createHash('sha256').update(input).digest('hex');
  const take={id,start,step,count,width,height,tier,packed,traceSha256:digest};
  return {frames:trace.frames,take};
}
const requests=names.map(request);

function replace(source,before,after){
  if(!source.includes(before))throw Error('Lost QA injection '+before);
  return source.replace(before,after);
}
const plugin={
  name:'site-drive-qa',enforce:'pre',
  load(id){
    if(snapshot&&id.startsWith(resolve('src')+'/')&&id.endsWith('.js'))
      return readFileSync(join(snapshot,relative('.',id)),'utf8');
  },
  transform(src,id){
    if(gl&&id===resolve('src/render/runtime.js')){
      // In-memory exception only. Keep desktop validation in shipped builds.
      src=replace(src,"forceWebGL: mobile && (!platform?.gpu || canvas?.id==='mobile-surface')","forceWebGL: true");
      return replace(src,'(!mobile || !gl)','!gl');
    }
    if(id!==resolve('src/main.js'))return;
    src=replace(src,'{pixelsFirst:greywater}',`{initialTier:${tier},pixelsFirst:greywater}`);
    src=replace(src,'// Only assets near the chosen start',`position.fromArray(window.firstPose);
  // Only assets near the chosen start`);
    const review=readFileSync('tools/site_design/drive-page.js','utf8');
    src=replace(src,"usageEvent('game_loaded');",`renderer.setAnimationLoop(null);{\n${review}\n}`);
    return "import {createTracePose} from '/tools/site_design/drive-pose.js';\n"+src;
  }
};
const server=await createServer({
  root:process.cwd(),cacheDir:join(tmpdir(),'drive-vite'),
  server:{host:'127.0.0.1',port:5612,hmr:false,watch:null},plugins:[plugin]
});
let browser;
try{
  await server.listen();
  const url='http://127.0.0.1:'+server.httpServer.address().port+'/?mode=free&entry=drive&view=chase&qa=1';
  browser=await chromium.launch({
    headless:true,executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
    args:['--disable-gpu-watchdog','--enable-unsafe-webgpu','--enable-unsafe-swiftshader','--enable-features=Vulkan',
      '--use-angle=swiftshader',gl?'--use-vulkan=native':'--use-vulkan=swiftshader','--disable-vulkan-surface']
  });
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});
  const errors=[];
  page.on('response',r=>{if(r.status()>=400)mark('missing',r.url());});
  page.on('pageerror',e=>{errors.push(e.message);mark('page error',e.message);});
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text().slice(0,500));mark('error',errors.at(-1));}});
  const first=requests[0];
  await page.addInitScript(p=>{window.firstPose=p;},first.frames[first.take.start].position);
  mark('launch',url);
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!window.fieldDrive||document.body.dataset.uiState==='error'||
    !document.getElementById('error')?.hidden,null,{timeout:400000});
  const renderer=await page.evaluate(()=>({...__everwild.rendererInfo(),profile:__everwild.snapshot().renderProfile}));
  if(renderer.profile!=='desktop'||renderer.errors.length||renderer.lost)throw Error('Desktop renderer failed');
  mark('ready',renderer);
  for(const {frames,take} of requests){
    const {id,start,count,step}=take;
    const destination=join(out,id);
    mkdirSync(destination,{recursive:true});
    const report={...take,renderer,errors,results:[]};
    report.setup=await page.evaluate(input=>fieldDrive.setup(input),{frames,start});
    mark('setup',id,report.setup);
    for(let i=0;i<count;i++){
      const {jpeg,...data}=await page.evaluate(n=>fieldDrive.frame(n),start+i*step);
      const path=join(destination,String(i).padStart(4,'0')+'.jpg');
      if(!data.tris||jpeg.length<5000)throw Error('Invalid frame '+path);
      writeFileSync(path,Buffer.from(jpeg.split(',')[1],'base64'));
      report.results.push(data);
      writeFileSync(join(destination,'stats.json'),JSON.stringify(report));
      if(i%10===0||i===count-1)mark(id,i,data.tris,data.draws,data.ms);
    }
  }
  if(errors.length)throw Error('Browser reported errors, inspect stats.json');
}finally{await browser?.close();await server.close();}
