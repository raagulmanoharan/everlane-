// Actual WebGL shader coverage for the mapped/instanced hard-surface profiles.
const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 fs.mkdirSync('artifacts/road-edges',{recursive:true});
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const errors=[];
 try{
 const page=await browser.newPage({viewport:{width:960,height:540}});page.setDefaultTimeout(180000);page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await page.route('**/__surface-probe',r=>r.fulfill({contentType:'text/html',body:`<style>body{margin:0}</style><script type="module">
 import {configureMaterialRelief,MATERIAL_RELIEF_KINDS} from '/src/material-relief.js';import {configureSnowMaterial} from '/src/snow.js';
 const entry=await fetch('/src/road-material.js').then(r=>r.text()),THREE=await import(JSON.parse(entry.match(/from (.*?);/)[1]));
 const renderer=new THREE.WebGLRenderer({preserveDrawingBuffer:true,antialias:true});renderer.setSize(960,540);renderer.toneMapping=THREE.AgXToneMapping;document.body.append(renderer.domElement);
 const scene=new THREE.Scene();scene.background=new THREE.Color('#3d464e');const camera=new THREE.PerspectiveCamera(40,960/540,.1,40);camera.position.set(0,2.3,10);camera.lookAt(0,.8,0);
 scene.add(new THREE.HemisphereLight(0xc4cfda,0x26352a,1.2));const sun=new THREE.DirectionalLight(0xffe6cd,3.3);sun.position.set(-7,2,4);scene.add(sun);
 const canvas=document.createElement('canvas');canvas.width=canvas.height=256;const c=canvas.getContext('2d');c.fillStyle='#8b8d81';c.fillRect(0,0,256,256);c.fillStyle='#272d30';c.fillRect(22,55,212,150);c.fillStyle='#c4c3af';c.font='22px monospace';c.textAlign='center';c.fillText('COUNTY ROAD',128,132);
 const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;const wet={value:.6},snow={value:0},materials=[],meshes=[];
 for(let i=0;i<MATERIAL_RELIEF_KINDS.length;i++){const kind=MATERIAL_RELIEF_KINDS[i],material=new THREE.MeshStandardMaterial({map:kind==='print'?map:null,color:kind==='wood'?0x82765f:0xa5a6a0,metalness:kind==='metal'?.7:0,roughness:kind==='metal'?.45:.8});configureSnowMaterial(material,snow);materials.push(material);const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(1.45,2.7,.5),material,1),m=new THREE.Matrix4().makeTranslation((i-2)*1.65,1.35,0);mesh.setMatrixAt(0,m);scene.add(mesh);meshes.push(mesh);}
 const read=()=>{renderer.render(scene,camera);const gl=renderer.getContext(),bytes=new Uint8Array(960*540*4);gl.readPixels(0,0,960,540,gl.RGBA,gl.UNSIGNED_BYTE,bytes);return bytes;};
 const before=read(),initial={...renderer.info.memory};materials.forEach((m,i)=>configureMaterialRelief(m,MATERIAL_RELIEF_KINDS[i],wet));const after=read();let changed=0;for(let i=0;i<after.length;i++)changed+=Math.abs(after[i]-before[i]);
 const final={...renderer.info.memory};snow.value=.8;read();snow.value=0;read();window.result={changed:changed/after.length,initial,final,glError:renderer.getContext().getError(),programs:renderer.info.programs.map(p=>p.diagnostics?.runnable??true)};
 </script>`}));
 await page.goto('http://127.0.0.1:5440/__surface-probe');await page.waitForFunction(()=>window.result);const result=await page.evaluate(()=>window.result);await page.screenshot({path:'artifacts/road-edges/material-profiles.png'});fs.writeFileSync('artifacts/road-edges/material-profiles.json',JSON.stringify({errors,...result},null,2));assert.deepEqual(errors,[]);assert.equal(result.glError,0);assert(result.programs.every(Boolean));assert.deepEqual(result.initial,result.final);assert(result.changed>.1);console.log(JSON.stringify(result));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
