// Inspect a few stills with AT="3.5 9.5 86.5" node tools/narrative/review-ride.cjs
// Recreate the 104 s print from the repository root after generating voices
// AA=0 WIDTH=896 FPS=16 node tools/narrative/review-ride.cjs --movie
// RIDE_OUT can place the MP4 on a RAM disk. The encoder reads frames from stdin.
const fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const {once}=require('node:events'),{spawn}=require('node:child_process');
const {chromium}=require('playwright');
const movie=process.argv.includes('--movie'),dir='artifacts/voiced';
const width=Number(process.env.WIDTH)||960,fps=Number(process.env.FPS)||24;
const out=process.env.RIDE_OUT||dir+'/ride-silent.mp4',voice=dir+'/envelopes.json';
const mime={'.js':'text/javascript','.json':'application/json','.glb':'model/gltf-binary','.jpg':'image/jpeg','.webp':'image/webp'};
const map={imports:{three:'/node_modules/three/build/three.module.js','three/tsl':'/node_modules/three/build/three.tsl.js',
  'three/webgpu':'/node_modules/three/build/three.webgpu.js','three/addons/':'/node_modules/three/examples/jsm/'}};
const server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://127.0.0.1').pathname;
  if(url==='/'){
    res.setHeader('Content-Type','text/html');
    return res.end('<script type="importmap">'+JSON.stringify(map)+'</script><link rel="icon" href="data:,">');
  }
  const file=(url.startsWith('/assets/')?'public':'')+url;
  if(!/^\/?(public\/assets|node_modules\/three|src|tools\/narrative)\//.test(file)||file.includes('..')){
    res.writeHead(404);return res.end();
  }
  res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');
  fs.createReadStream(file.replace(/^\//,'')).on('error',()=>{res.writeHead(404);res.end();}).pipe(res);
});
(async()=>{
  fs.mkdirSync(dir,{recursive:true});
  if(movie)fs.mkdirSync(path.dirname(out),{recursive:true});
  const envelopes=movie||fs.existsSync(voice)?JSON.parse(fs.readFileSync(voice)):null;
  if(movie)for(const id of ['B03','B05','B07','B08a','B08b','B09a','B09b','B10']){
    const samples=envelopes?.[id];
    if(!Array.isArray(samples)||!samples.length||samples.some(v=>!Number.isFinite(v)||v<0||v>1))
      throw Error('Missing or invalid 30 ms envelope for '+id);
  }
  server.listen(0,'127.0.0.1');await once(server,'listening');
  let browser,encoder;
  try{
    browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',
      ignoreDefaultArgs:['--disable-dev-shm-usage'],
      args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-background-timer-throttling','--disable-gpu-shader-disk-cache']});
    const page=await browser.newPage({viewport:{width,height:width*9/16}});
    page.on('console',m=>console.log(m.type(),m.text().slice(0,2000)));
    page.on('pageerror',err=>console.error(err));
    page.on('response',res=>{if(res.status()>299)console.error(res.status(),res.url());});
    await page.goto('http://127.0.0.1:'+server.address().port+'/');
    await page.evaluate(async args=>{
      const {rehearse}=await import('/tools/narrative/review-ride.js');
      window.render=await rehearse(args);
    },{envelopes,width,fps,aa:process.env.AA!=='0'});
    const render=async frame=>Buffer.from(await page.evaluate(i=>window.render(i),frame),'base64');
    const begin=Date.now();
    if(!movie){
      const samples=(process.env.AT||'0 3.2 5 6 7.7 9.7 14.5 16.6 18 20.5 28 39 48.7 60 75 86.8 94 99').split(' ');
      for(const s of samples){
        const start=Date.now(),frame=await render(Math.round(Number(s)*fps));
        fs.writeFileSync(dir+'/ride-'+s+'.jpg',frame);
        console.log(s,Date.now()-start,'ms');
      }
      return;
    }
    encoder=spawn('ffmpeg',['-loglevel','error','-hide_banner','-nostats','-y','-framerate',String(fps),'-threads','1',
      '-f','image2pipe','-vcodec','mjpeg','-i','pipe:0','-an','-vcodec','libx264','-preset','veryfast',
      '-vf','vignette=PI/7.2','-crf','18','-maxrate','2780k','-bufsize','3600k','-pix_fmt','yuv420p','-threads','1','-movflags','+faststart',out],
      {stdio:['pipe','ignore','inherit']});
    const done=once(encoder,'exit');encoder.stdin.on('error',err=>console.error(err));
    const frames=104*fps;
    for(let i=0;i<frames;i++){
      const frame=await render(i);
      if(encoder.exitCode!==null)throw Error('Encoder exited early');
      if(!encoder.stdin.write(frame))await once(encoder.stdin,'drain');
      if([3.5,6,8.5,9.5,12.5,14.5,16.5,20.5,32,49,56,76,86.5,94,99].includes(i/fps))
        fs.writeFileSync(dir+'/ride-'+(i/fps)+'.jpg',frame);
      if(i%fps===0){
        const elapsed=(Date.now()-begin)/1000;
        console.log(i/fps,elapsed.toFixed(1)+'s',((frames-1-i)*elapsed/(1+i)).toFixed(0)+'s left');
      }
    }
    encoder.stdin.end();
    if((await done)[0])throw Error('Encoder failure');
    console.log(out,fs.statSync(out).size);
  }finally{
    if(encoder&&!encoder.stdin.writableEnded)encoder.stdin.end();
    await browser?.close();server.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1});
