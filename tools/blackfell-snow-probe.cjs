// Isolated production ground shader: verify scoped winter treatment without
// changing the surrounding county or snow-free ground. Not gameplay imagery.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const dir='artifacts/fidelity-closeout-2026-11-05/materials';
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const errors=[];
 try{
  const page=await browser.newPage({viewport:{width:600,height:400}});page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.route('**/__ground-before.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(dir+'/surfaces-before.js','utf8').replaceAll("from './","from '/src/").replace("from 'three'","from '/node_modules/three/build/three.module.js'")}));
  await page.route('**/__blackfell-snow',r=>r.fulfill({contentType:'text/html',body:`<style>body{margin:0}</style><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script><script type="module">
  import * as THREE from 'three';import {configureGround} from '/src/surfaces.js';import {configureGround as before} from '/__ground-before.js';import {createRockWeatheringTexture} from '/src/rock-weathering.js';
  const renderer=new THREE.WebGLRenderer({preserveDrawingBuffer:true});renderer.setSize(600,400);document.body.append(renderer.domElement);renderer.toneMapping=THREE.AgXToneMapping;renderer.toneMappingExposure=1;
  const texture=new THREE.DataTexture(new Uint8Array([65,73,69,255]),1,1);texture.needsUpdate=true;const rock=createRockWeatheringTexture(47);
  const world={seed:47,county:{},surfaceUniforms:{surfaceWetness:{value:.88},surfaceSnow:{value:.95}},grassTexture:texture,rockTexture:texture,forestTexture:texture,gravelTexture:texture,rockWeatheringTexture:rock,nearCoverage:texture,nearCoverageOrigin:new THREE.Vector2(),roadLookup:texture,roadRange:new THREE.Vector2(0,4)};
  const scene=new THREE.Scene();scene.background=new THREE.Color(0x31383d);scene.add(new THREE.HemisphereLight(0xdde4ee,0x292c27,.8));const key=new THREE.DirectionalLight(0xe6ebef,2);key.position.set(-30,90,45);scene.add(key);
  const camera=new THREE.PerspectiveCamera(40,1.5,.1,1000),results=[];
  for(const test of [{id:'blackfell-windward-snow',x:26300,z:-27300,angle:-.55,snow:.95},{id:'outside-region-snow',x:-25100,z:-26500,angle:-.55,snow:.95},{id:'blackfell-flat-snow',x:26300,z:-27300,angle:0,snow:.95},{id:'blackfell-no-snow',x:26300,z:-27300,angle:-.55,snow:0}]){
   world.surfaceUniforms.surfaceSnow.value=test.snow;camera.position.set(test.x,450,test.z+330);camera.lookAt(test.x,300,test.z);
   const g=new THREE.PlaneGeometry(320,320,32,32);g.rotateX(-Math.PI/2);g.rotateZ(test.angle);const n=g.attributes.position.count;g.setAttribute('treeCover',new THREE.Float32BufferAttribute(new Float32Array(n),1));g.setAttribute('fieldMask',new THREE.Float32BufferAttribute(new Float32Array(n),1));g.setAttribute('aridity',new THREE.Float32BufferAttribute(new Float32Array(n),1));const road=new Float32Array(n*2);for(let i=0;i<n;i++)road.set([1000,.8],i*2);g.setAttribute('surfaceRoad',new THREE.Float32BufferAttribute(road,2));
   const row={...test},frames=[];for(const [name,compile]of [['before',before],['after',configureGround]]){
    const m=new THREE.MeshStandardMaterial({map:texture,roughness:.95});compile(world,m);const mesh=new THREE.Mesh(g,m);mesh.position.set(test.x,300,test.z);scene.add(mesh);renderer.render(scene,camera);const pixels=new Uint8Array(600*400*4),gl=renderer.getContext();gl.readPixels(0,0,600,400,gl.RGBA,gl.UNSIGNED_BYTE,pixels);frames.push(pixels);row[name]={image:renderer.domElement.toDataURL()};scene.remove(mesh);m.dispose();
   }
   let changed=0,maximum=0,sum=0;for(let i=0;i<frames[0].length;i+=4){const delta=Math.max(...[0,1,2].map(c=>Math.abs(frames[1][i+c]-frames[0][i+c])));maximum=Math.max(maximum,delta);changed+=delta>1?1:0;sum+=frames[1][i]-frames[0][i];}row.changedPixels=changed;row.maximumDelta=maximum;row.meanRedDelta=sum/(600*400);results.push(row);g.dispose();
  }window.result={cases:results,glError:renderer.getContext().getError()};
  </script>`}));
  await page.goto('http://127.0.0.1:5443/__blackfell-snow');await page.waitForFunction(()=>window.result,null,{timeout:120000});const result=await page.evaluate(()=>window.result);
  for(const row of result.cases)for(const name of ['before','after']){fs.writeFileSync(dir+'/'+row.id+'-'+name+'.png',Buffer.from(row[name].image.split(',')[1],'base64'));delete row[name].image;}
  fs.writeFileSync(dir+'/blackfell-snow-shader.json',JSON.stringify({kind:'Scoped production shader regression; isolated synthetic geometry, not gameplay',errors,...result},null,2));assert.deepEqual(errors,[]);assert.equal(result.glError,0);assert(result.cases[0].changedPixels>100);for(const row of result.cases.slice(1))assert(row.maximumDelta<=1,row.id+' must retain its original surface response');console.log(JSON.stringify(result));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
