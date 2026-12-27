// Offline visual A/B. Run from project root. No game hooks, revised GLBs or
// frame files are served by the playable build.
// node tools/narrative/characters/screen.mjs out/before --ref 4b26a39
// node tools/narrative/characters/screen.mjs out/after [--models <folder>] [--motion] [--handoff|--performance] [--only 2-3,2-4]
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {basename,join} from 'node:path';
import {parseArgs} from 'node:util';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const {values:{ref,models,motion,phone,handoff,performance,only},positionals:[out]}=parseArgs({
  allowPositionals:true,options:{ref:{type:'string'},models:{type:'string'},motion:{type:'boolean'},phone:{type:'boolean'},handoff:{type:'boolean'},performance:{type:'boolean'},only:{type:'string'}}
});
if(!out)throw Error('Supply an output directory');
if(handoff&&performance)throw Error('Choose either --handoff or --performance');
const requested=only&&new Set(only.split(','));
if(requested&&(motion||[...requested].some(tag=>!(/^[12]-[1-6]$/).test(tag))))
  throw Error('Select stills with --only 2-3,2-4');
const revision=ref&&execFileSync('git',['rev-parse','--verify',ref+'^{commit}'],{encoding:'utf8'}).trim();
const read=file=>revision?execFileSync('git',['show',revision+':'+file],{maxBuffer:64*1024**2}):readFileSync(file);
const imports={
  maath:'/maath/dist/maath.esm.js',
  'three':'/three/build/three.module.js','three/webgpu':'/three/build/three.webgpu.js',
  'three/tsl':'/three/build/three.tsl.js','three/addons/':'/three/examples/jsm/'
};
const server=createServer((req,res)=>{
  try{
    const path=new URL(req.url,'http://127.0.0.1').pathname;
    if(path==='/'){
      res.setHeader('Content-Type','text/html');
      return res.end('<!doctype html><script type="importmap">'+JSON.stringify({imports})+'</script>');
    }
    if(path==='/favicon.ico'){res.statusCode=204;return res.end();}
    if(!/^\/[a-zA-Z0-9_./-]+$/.test(path))throw Error('Invalid path');
    res.setHeader('Content-Type',path.endsWith('.json')?'application/json':path.endsWith('.glb')?'model/gltf-binary':'text/javascript');
    if(path==='/screen.js')return res.end(readFileSync(new URL('./screen-view.js',import.meta.url)));
    if(path.startsWith('/three/')||path.startsWith('/maath/dist/'))return res.end(readFileSync('node_modules'+path));
    if(/^\/audio\/story-v6\/(photographer05|stranger14)\.mp3$/.test(path)){
      res.setHeader('Content-Type','audio/mpeg');
      return res.end(read('public'+path));
    }
    if(path.startsWith('/src/'))return res.end(read(path.slice(1)));
    if(path==='/assets/uploaded-car-surfaces.json')return res.end(read('public'+path));
    if(/^\/assets\/(uploaded-car|anonymous-driver\/model|(narrative|phone)\/people\/(photographer|hitchhiker))\.glb$/.test(path))
      return res.end(models&&path.includes('/people/')?readFileSync(join(models,basename(path))):read('public'+path));
    throw Error('Unsupported resource '+path);
  }catch(e){console.error(e.message);res.statusCode=404;res.end();}
});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
let browser;
try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
    args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-gpu-watchdog','--disable-dev-shm-usage']});
  const page=await browser.newPage();
  const errors=[];
  page.on('pageerror',error=>errors.push(error));
  page.on('console',msg=>{if(msg.type()==='error')console.error(msg.text());});
  await page.goto('http://127.0.0.1:'+server.address().port);
  await page.evaluate(async()=>{window.screenTest=await import('/screen.js');});
  mkdirSync(out,{recursive:true});
  const manifest=[];
  for(const [index,id] of ['photographer','stranger'].entries()){
    const stem=String(index+1);
    const line=performance?(index?'stranger14':'photographer05'):null;
    let count=0;
    const dir=join(out,stem);
    if(motion)mkdirSync(dir,{recursive:true});
    const setups=handoff||line?[[0,false]]:[[0,true],[1,false]];
    for(const [which,waiting] of setups){
      // Focus moves to the advance lever or the listener at the end of the cut.
      const focus=index?'face':'hands';
      const lens=index?'listen':'recollect';
      const shots=line?[.25,.78,1.22,1.82,2.21,3.56].map(t=>[t,lens]):
        handoff?[[3.5,'cut'],[5.3,'cut'],[6.31,'cut'],[8.85,'cut'],[10.1,focus],[10.77,focus]]:
        waiting?[[1.4,'verge'],[3.55,'appeal']]:[[.4,'profile'],[1.55,'face'],[2.47,'cabin'],[4.2,'hands']];
      const frames=motion&&line?Array.from({length:60},(_,i)=>[i/15,lens]):
        motion&&handoff?Array.from({length:90},(_,i)=>[i/12+4.5,i<59?'cut':focus]):
        motion?Array.from({length:waiting?36:72},(_,i)=>[i/12,waiting?'appeal':i<16?'profile':i<35?'face':i<48?'cabin':'hands']):shots;
      const name=i=>stem+'-'+(which*2+i+1);
      if(requested&&!frames.some((_,i)=>requested.has(name(i))))continue;
      await page.evaluate(opts=>screenTest.setup(opts),{id,waiting,phone,handoff,line});
      for(const [i,[time,view]] of frames.entries()){
        if(requested&&!requested.has(name(i)))continue;
        const file=motion?join(stem,String(count).padStart(4,'0')+'.jpg'):name(i)+'.jpg';
        count++;
        const src=await page.evaluate(args=>screenTest.pose(...args),[time,view,motion]);
        writeFileSync(join(out,file),Buffer.from(src.split(',')[1],'base64'));
        manifest.push({id,file,time,view,handoff,line});
      }
      await page.evaluate(()=>screenTest.dispose());
    }
    if(motion){
      const audio=line?['-i','pipe:0','-af','adelay=500:all=1,apad=whole_dur=4','-t','4','-c:a','aac']:[];
      execFileSync('ffmpeg',['-loglevel','error','-framerate',line?'15':'12','-i',join(dir,'%04d.jpg'),...audio,
        '-frames:v',String(count),'-c:v','libx264','-threads','2','-crf','17','-pix_fmt','yuv420p',
        '-movflags','+faststart','-y',join(out,stem+'.mp4')],{input:line?read('public/audio/story-v6/'+line+'.mp3'):undefined});
    }
    if(count)console.log('Captured',id,count,'frames');
  }
  if(errors.length)throw errors[0];
  writeFileSync(join(out,'manifest.json'),JSON.stringify({revision,phone,models,fps:motion?(performance?15:12):undefined,manifest},null,2));
}finally{await browser?.close();server.close();}
