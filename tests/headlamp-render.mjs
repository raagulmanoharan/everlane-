// node tests/headlamp-render.mjs · real Three.js WebGPU lighting in Chromium.
// Use the fitted sedan optics in front of a neutral test wall. Compare the
// linear fog buffer directly so pavement highlights cannot masquerade as mist.
import {build} from 'vite';
import {createRequire} from 'node:module';
import {serve} from '../tools/narrative/bench-browser.mjs';
import {readGLBGeometry} from './helpers/glb-geometry.mjs';
import {existsSync} from 'node:fs';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');

async function probe(T,createHeadlamps,VolumetricFogPass){
 const renderer=new T.WebGPURenderer({antialias:false});
 await renderer.init();
 if(!renderer.backend.isWebGPUBackend)throw Error('WebGPU required');
 const w=512,h=288;
 const camera=new T.PerspectiveCamera(58,w/h,.045,48000);
 const car=new T.Group(),scene=new T.Scene();
 const body=new T.BufferGeometryLoader().parse(await (await fetch('/body.json')).json());
 const rig=createHeadlamps(car,body,new T.DataTexture(new Uint8Array([255,255,255,255]),1,1));
 car.getObjectByName('Fitted headlamp lenses').visible=false;
 scene.add(car);
 const material=new T.MeshStandardNodeMaterial({color:0x646464,roughness:1});
 const floor=new T.Mesh(new T.PlaneGeometry(200,200),material);
 floor.rotation.x=-Math.PI/2;scene.add(floor);
 const wall=new T.Mesh(new T.PlaneGeometry(90,60),material);
 wall.position.z=-36;scene.add(wall);
 const target=new T.RenderTarget(w,h,{type:T.HalfFloatType,depthTexture:new T.DepthTexture(w,h,T.FloatType)});
 const volume=new VolumetricFogPass(camera,{depthTexture:target.depthTexture});
 volume.setLights(rig.lights);volume.setSize(w,h);
 const air=new T.FogExp2(0x34485c,.014);volume.update({},air);
 const read=async dest=>{
   const data=await renderer.readRenderTargetPixelsAsync(dest,0,0,dest.width,dest.height);
   return Float32Array.from(data,T.DataUtils.fromHalfFloat);
 };
 async function sample(level=1,mask=0){
   rig.setBroken(mask);rig.setLevel(level);rig.updateWorld();
   renderer.setRenderTarget(target);renderer.render(scene,camera);
   volume.render(renderer,null,target);return read(volume.filtered);
 }
 const delta=(a,b)=>{
   let total=0,max=0,trans=0,count=0;
   for(let i=0;i<a.length;i+=4){
     const d=Math.abs(a[i]-b[i]);
     total+=d;max=Math.max(max,d);trans=Math.max(trans,Math.abs(a[i+3]-b[i+3]));
     if(d>.003)count++;
   }
   return {total,max,count,trans};
 };
 // The larger Y also puts the camera farther behind the lamp pair.
 const results=[];
 for(const y of [1.32,2.0]){
   camera.position.set(0,y,y<1.5?0:5.6);camera.lookAt(0,.5,-26);
   const unlit=await sample(0),lit=await sample(),off=await sample(1,3),single=await sample(1,1);
   const repeat=await sample();
   const surface=await read(target);
   function patch(x,y){
     const p=new T.Vector3(x,y,-36).project(camera);
     return surface[(Math.floor((1-p.y)*h/2)*w+Math.floor((1+p.x)*w/2))*4];
   }
   // Block the view between the observer and the front of the sedan.
   wall.position.z=-1;
   const close=await sample(0),blocked=await sample();
   wall.position.z=-36;
   results.push({y,lit:delta(lit,unlit),single:delta(single,unlit),broken:delta(off,unlit),repeat:delta(lit,repeat),
    occluded:delta(close,blocked),low:patch(0,.6),high:patch(0,5),shoulder:patch(4,.6)});
 }
 rig.dispose();volume.dispose();target.dispose();renderer.dispose();
 return results;
}
const code=`import * as T from 'three/webgpu';
import {createHeadlamps} from './src/headlamps.js';
import {VolumetricFogPass} from './src/volumetric-fog.js';
window.probe=()=> (${probe})(T,createHeadlamps,VolumetricFogPass);`;
const entry=resolve('headlamp-probe.js');
const result=await build({configFile:false,logLevel:'error',plugins:[{name:'probe',resolveId(id){if(id===entry)return id},load(id){if(id===entry)return code}}],build:{write:false,minify:false,rollupOptions:{input:entry}}});
const files=new Map(result.output.map(o=>[o.fileName,{bytes:Buffer.from(o.code)}]));
const body=await readGLBGeometry('public/assets/uploaded-car.glb','Vehicle_Body');
files.set('body.json',{bytes:Buffer.from(JSON.stringify(body.toJSON()))});
files.set('index.html',{bytes:Buffer.from('<link rel="icon" href="data:,"><script type="module" src="/'+result.output.find(o=>o.isEntry).fileName+'"></script>')});
const server=serve(files,()=>{});await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
let browser;
try{
 const env={...process.env},icd='/usr/lib/chromium/vk_swiftshader_icd.json';
 if(existsSync(icd))env.VK_ICD_FILENAMES=icd;
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',env,args:['--enable-unsafe-webgpu','--enable-unsafe-swiftshader','--enable-features=Vulkan','--use-angle=vulkan','--use-vulkan=swiftshader','--disable-background-networking','--disable-gpu-watchdog']});
 const page=await browser.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,240));});
 await page.goto('http://127.0.0.1:'+server.address().port+'/');
 const results=await page.evaluate(()=>window.probe());
 console.log(JSON.stringify({errors,results},null,2));
 assert.deepEqual(errors,[]);
 for(const r of results){
   assert(r.lit.total>1&&Math.abs(r.single.total/r.lit.total-.5)<.03,'one bulb should contribute about half the scattered light');
   assert(r.lit.max<.75&&r.lit.trans===0,'protect cabin visibility and the original fog transmission');
   assert.equal(r.broken.total,0);assert.equal(r.repeat.total,0);assert.equal(r.occluded.total,0);
   assert(r.low>r.high*10&&r.shoulder>r.high*5,'the cutoff must favour the road and verge over the treetops');
 }
}finally{await browser?.close();server.close()}
