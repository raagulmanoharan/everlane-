// Actual WebGPU material/readback comparison. No FPS claim from software GPUs.
const fs=require('fs'),path=require('path'),{createRequire}=require('module');
const project=process.cwd(),requireProject=createRequire(path.join(project,'package.json'));
const playwright=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
(async()=>{
 const {createServer}=await import(requireProject.resolve('vite'));
 const output=process.argv[2];if(!output)throw Error('Usage: node tools/qualify-textures.cjs OUTPUT');fs.mkdirSync(output,{recursive:true});
 const source=`import * as THREE from 'three/webgpu';import {texture} from 'three/tsl';import {createRuntimeTextureDelivery} from '/src/render/texture-delivery.js';import catalog from '/src/render/compressed-textures.json';
 window.run=async()=>{
  const renderer=new THREE.WebGPURenderer({antialias:false});renderer.setSize(512,512);await renderer.init();renderer.toneMapping=THREE.NoToneMapping;
  const delivery=createRuntimeTextureDelivery(renderer),plain=new THREE.TextureLoader(),scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-1,1,1,-1,0,10);camera.position.z=2;
  const material=new THREE.MeshBasicNodeMaterial({toneMapped:false}),plane=new THREE.Mesh(new THREE.PlaneGeometry(2,2),material);scene.add(plane);
  const target=new THREE.RenderTarget(512,512,{depthBuffer:false});target.texture.colorSpace=THREE.SRGBColorSpace;
  const render=async t=>{material.colorNode=texture(t);material.needsUpdate=true;renderer.setRenderTarget(target);renderer.render(scene,camera);return Array.from(await renderer.readRenderTargetPixelsAsync(target,0,0,512,512));};
  const png=bytes=>{const canvas=document.createElement('canvas');canvas.width=canvas.height=512;canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(bytes),512,512),0,0);return canvas.toDataURL('image/png');};
  const results=[];
  for(const [url,e]of Object.entries(catalog.entries)){
   const a=await plain.loadAsync(url),b=await delivery.loadAsync(url);a.colorSpace=b.colorSpace=e.colorSpace==='srgb'?THREE.SRGBColorSpace:THREE.NoColorSpace;
   const before=await render(a),after=await render(b);let sq=0,max=0;for(let i=0;i<before.length;i++){if(i%4===3)continue;const d=Math.abs(before[i]-after[i]);sq+=d*d;max=Math.max(max,d);}
   results.push({url,format:b.format,compressed:b.isCompressedTexture,levels:b.mipmaps.length,presentationPSNR:10*Math.log10(255*255/(sq/(512*512*3))),maxError:max,before:png(before),after:png(after)});a.dispose();b.dispose();
  }
  const report={kind:'Fresh native WebGPU texture probe, 512px view; software graphics, no hardware FPS qualification',adapter:Object.fromEntries(['vendor','architecture','device','description','isFallbackAdapter'].map(k=>[k,renderer.backend.device.adapterInfo?.[k]??renderer.backend.adapter?.info?.[k]??null])),delivery:delivery.state,results};delivery.dispose();plane.geometry.dispose();material.dispose();target.dispose();renderer.dispose();return report;
 };`;
 const server=await createServer({root:project,server:{host:'127.0.0.1',port:5475,strictPort:true,hmr:false,watch:null},plugins:[{name:'texture-qualification',configureServer(server){server.middlewares.use((req,res,next)=>{if(req.url==='/texture-lab.html'){res.setHeader('Content-Type','text/html');res.end('<script type="module" src="/texture-lab.js"></script>');}else next();});},resolveId(id){if(id==='/texture-lab.js')return '\0texture-lab';},load(id){if(id==='\0texture-lab')return source;}}]});
 let browser;
 try{await server.listen();browser=await playwright.chromium.launch({headless:true,executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-webgpu','--enable-features=Vulkan','--use-vulkan=swiftshader','--use-angle=swiftshader','--disable-vulkan-surface']});const page=await browser.newPage();page.on('pageerror',e=>console.error(e));await page.goto('http://127.0.0.1:5475/texture-lab.html');await page.waitForFunction(()=>!!window.run);const report=await page.evaluate(()=>run());
 for(const [i,r]of report.results.entries())for(const which of ['before','after']){const name=i+'-'+which+'.png';fs.writeFileSync(path.join(output,name),Buffer.from(r[which].split(',')[1],'base64'));r[which]=name;}
 report.passed=report.delivery.fallbacks===0&&report.results.length>0&&report.results.every(r=>r.compressed&&Number.isFinite(r.presentationPSNR)&&r.presentationPSNR>=30);fs.writeFileSync(path.join(output,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));if(!report.passed)throw Error('Native texture probe failed compression/presentation checks');
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
