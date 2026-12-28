// node tests/lens-glare.mjs — isolated SwiftShader pixel test, no county data.
// Compare linear HDR renders before grading. A *bright* closer panel hides the
// emitter without dimming its aperture, testing depth rejection in isolation.
import assert from 'node:assert/strict';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {build} from 'vite';
import {serve} from '../tools/narrative/bench-browser.mjs';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');

async function probe(T,{texture,vec4},createLensGlare,{gl,capture}){
  const w=256,h=144,renderer=new T.WebGPURenderer({forceWebGL:gl,antialias:false});
  await renderer.init();
  if(!(gl?renderer.backend.isWebGLBackend:renderer.backend.isWebGPUBackend))throw Error('unexpected renderer fallback');
  const device=renderer.backend.device,errors=[];
  device?.addEventListener('uncapturederror',e=>errors.push(e.error.message));
  const camera=new T.PerspectiveCamera(58,w/h,.045,48000),scene=new T.Scene();
  scene.background=new T.Color(.036,.042,.049);
  const sun=new T.DirectionalLight(),lamp=new T.PointLight();
  const lens=createLensGlare(camera,sun);
  lens.setFixtures([lamp]);
  const emitter=new T.Mesh(new T.CircleGeometry(1,32),new T.MeshBasicNodeMaterial());
  const panel=new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicNodeMaterial());
  scene.add(emitter,panel);
  const hdr=new T.RenderTarget(w,h,{type:T.HalfFloatType,depthTexture:new T.DepthTexture(w,h,T.FloatType)});
  const output=new T.RenderTarget(w,h,{type:T.FloatType,depthBuffer:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter});
  const source=texture(hdr.texture).rgb;
  function pipeline(rgb){
    const p=new T.RenderPipeline(renderer);
    p.outputColorTransform=false;
    p.outputNode=vec4(rgb,1);
    return p;
  }
  const plain=pipeline(source),effect=pipeline(source.add(lens.node(hdr)));
  async function sample(pipe){
    renderer.setRenderTarget(output);
    pipe.render();
    const pixels=await renderer.readRenderTargetPixelsAsync(output,0,0,w,h);
    if(!(pixels instanceof Float32Array)||pixels.length!==w*h*4)throw Error('unexpected output texture');
    return pixels;
  }
  function compare(before,after){
    let total=0,max=0,darkening=0,peak=0,peakPixel=0;
    for(let i=0;i<before.length;i+=4){
      peak=Math.max(peak,before[i]);
      for(let c=0;c<3;c++){
        const d=after[i+c]-before[i+c];
        if(!Number.isFinite(d))throw Error('invalid output');
        if(d>max){max=d;peakPixel=i/4;}
        darkening=Math.min(darkening,d);
        total+=Math.abs(d);
      }
    }
    let offset=null;
    if(max>0){
      const [u,v]=lens.state.uv;
      const row=(Math.floor(peakPixel/w)+.5)/h;
      offset=Math.hypot((peakPixel%w+.5)-u*w,((gl?1-row:row)-v)*h);
    }
    return {mean:total/(w*h*3),max,darkening,offset,peak};
  }
  // Optional review sheet. Columns are baseline / clear with lens / blocked.
  // Top row is sun, bottom row is lamp. Use the same exposure throughout.
  const sheet=capture?document.createElement('canvas'):null;
  if(sheet){sheet.width=w*3;sheet.height=h*2;}
  function savePixels(pixels,col,row){
    const context=sheet.getContext('2d'),image=context.createImageData(w,h);
    for(let i=0;i<w*h;i++){
      const index=gl?(h-1-Math.floor(i/w))*w+i%w:i;
      for(let c=0;c<3;c++){
        const v=pixels[index*4+c];
        image.data[i*4+c]=255*(v<.0031308?12.92*v:1.055*v**(1/2.4)-.055);
      }
      image.data[i*4+3]=255;
    }
    context.putImageData(image,col*w,row*h);
  }
  async function frame(kind,{blocked=false,rain=0,off=false,edge=false,dim=false,below=false}={}){
    const solar=kind==='sun',beacon=kind==='beacon',distance=solar?3000:beacon?64:12;
    // Distinct off-axis vertical positions catch inverted texture coordinates.
    const x=edge?1.3:solar?.32:-.38,y=below?-.1:solar?.23:-.20;
    sun.position.set(x,y,-1);
    sun.intensity=solar&&!off?2:0;
    lamp.position.set(x*distance,y*distance,-distance);
    lamp.intensity=kind==='lamp'&&!off?360:0;
    lens.setBeacon(beacon?{origin:lamp.position,direction:lamp.position.clone().normalize(),strength:off?0:.33}:null);
    emitter.position.copy(sun.position).multiplyScalar(distance);
    emitter.scale.setScalar(distance*.035);
    emitter.material.color.setScalar(dim?.05:4);
    panel.visible=blocked;
    panel.position.copy(sun.position).multiplyScalar(2);
    panel.scale.setScalar(.14);
    panel.material.color.setScalar(5);
    renderer.setRenderTarget(hdr);
    renderer.render(scene,camera);
    lens.locate({weatherAmount:rain});
    const before=await sample(plain),after=await sample(effect);
    if(sheet&&!beacon&&!off&&!edge&&!dim&&!below&&!rain){
      const row=solar?0:1;
      if(!blocked)savePixels(before,0,row);
      savePixels(after,blocked?2:1,row);
    }
    return {...lens.state,...compare(before,after)};
  }
  const results={};
  for(const kind of ['sun','lamp','beacon']){
    for(const [name,options] of Object.entries({clear:{},blocked:{blocked:true},dim:{dim:true},off:{off:true},outside:{edge:true},rain:{rain:1},clamped:{rain:3}})){
      results[kind+'_'+name]=await frame(kind,options);
    }
  }
  results.sun_night=await frame('sun',{below:true});
  if(gl){
    const ctx=renderer.backend.gl,code=ctx.getError();
    if(code!==ctx.NO_ERROR)errors.push('WebGL error '+code);
  }else await device.queue.onSubmittedWorkDone();
  renderer.setRenderTarget(null);
  for(const item of [emitter.material,panel.material,emitter.geometry,panel.geometry,hdr,output,plain,effect,renderer])item.dispose();
  return {results,errors,capture:sheet?.toDataURL()};
}

const entry=resolve('lens-glare-probe.js');
const code=`import * as T from 'three/webgpu';
import * as tsl from 'three/tsl';
import {createLensGlare} from './src/render/lens-glare.js';
window.probe=mode=>(${probe})(T,tsl,createLensGlare,mode);`;
const bundle=await build({configFile:false,logLevel:'error',plugins:[{name:'lens-glare-probe',
  resolveId(id){if(id===entry)return id;},load(id){if(id===entry)return code;}
}],build:{write:false,minify:false,rollupOptions:{input:entry}}});
const files=new Map(bundle.output.map(o=>[o.fileName,{bytes:Buffer.from(o.code)}]));
files.set('index.html',{bytes:Buffer.from('<link rel="icon" href="data:,"><script type="module" src="/'+bundle.output.find(o=>o.isEntry).fileName+'"></script>')});
const server=serve(files,()=>{});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const reports={},evidence=process.argv.includes('--evidence');
if(evidence)mkdirSync('artifacts/storm',{recursive:true});
try{
  for(const gl of [true,false]){
    const key=gl?'WebGL2':'WebGPU',env={...process.env},icd='/usr/lib/chromium/vk_swiftshader_icd.json';
    if(existsSync(icd))env.VK_ICD_FILENAMES=icd;
    const browser=await chromium.launch({executablePath:env.CHROMIUM_PATH||'/usr/bin/chromium',env,
      args:['--enable-unsafe-swiftshader','--disable-gpu-watchdog','--disable-background-networking',
        ...(gl?['--use-angle=swiftshader']:['--enable-unsafe-webgpu','--enable-features=Vulkan','--use-angle=vulkan','--use-vulkan=swiftshader'])]});
    const issues=[];
    try{
      const page=await browser.newPage();
      page.on('pageerror',e=>issues.push(e.message));
      page.on('console',m=>{
        if(m.type()==='error'||m.type()==='warning'&&/shader|validation|WebGL.*INVALID|error/i.test(m.text()))issues.push(m.text().slice(0,700));
      });
      await page.goto('http://127.0.0.1:'+server.address().port+'/');
      const report=await page.evaluate(mode=>window.probe(mode),{gl,capture:evidence});
      if(report.capture)writeFileSync('artifacts/storm/lens-'+key+'.png',Buffer.from(report.capture.split(',')[1],'base64'));
      issues.push(...report.errors);
      reports[key]={results:report.results,issues};
    }catch(err){
      reports[key]={issues:[...issues,err.message]};
    }finally{await browser.close();}
    console.log(JSON.stringify({[key]:reports[key]}));
  }
}finally{server.close();}
if(evidence)writeFileSync('artifacts/storm/lens-glare.json',JSON.stringify(reports,null,2)+'\n');
for(const [key,{results:r,issues}] of Object.entries(reports)){
  assert.deepEqual(issues,[],key+' errors');
  for(const kind of ['sun','lamp','beacon']){
    const clear=r[kind+'_clear'],blocked=r[kind+'_blocked'],dim=r[kind+'_dim'];
    assert.equal(clear.candidate,kind);
    assert(clear.peak>3&&clear.mean>.00001&&clear.max>.03&&clear.max<.19&&clear.darkening>=-1e-6,key+' '+kind+' linear response');
    assert(clear.offset<1.5,key+' '+kind+' peak must align with the emitter');
    assert.equal(blocked.candidate,kind);
    assert(blocked.peak>4.9&&blocked.mean===0,key+' '+kind+' depth rejection');
    assert(dim.candidate===kind&&dim.peak<.06&&dim.mean===0,key+' '+kind+' radiance rejection');
    for(const suffix of ['off','outside']){
      const test=r[kind+'_'+suffix];
      assert(test.candidate===null&&test.mean===0,key+' '+kind+' '+suffix);
    }
    assert.deepEqual(r[kind+'_rain'],r[kind+'_clamped'],key+' rain clamps');
  }
  assert(r.sun_night.mean===0&&r.sun_rain.mean===0&&r.lamp_rain.mean>r.lamp_clear.mean,key+' weather response');
}
for(const [name,r] of Object.entries(reports.WebGL2.results)){
  const other=reports.WebGPU.results[name];
  assert(Math.abs(r.mean-other.mean)<.00002&&Math.abs(r.max-other.max)<.0001,name+' backend agreement');
}
