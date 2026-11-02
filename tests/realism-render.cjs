// Actual WebGL2 evidence for scanned materials and selective reflections.
const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 fs.mkdirSync('artifacts/realism',{recursive:true});
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const errors=[];
 try{
  const page=await browser.newPage({viewport:{width:800,height:500}});page.setDefaultTimeout(240000);
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text());}});
  await page.route('**/__realism-probe',route=>route.fulfill({contentType:'text/html',body:`<style>body{margin:0}</style><script type="module">
   import {loadRoadMaterial} from '/src/road-material.js';import {buildHighwayProfile,highwayCrossSection} from '/src/road-profile.js';import {configureRoad} from '/src/surfaces.js';import {createPostProcessing} from '/src/postprocessing.js';
   const entry=await fetch('/src/road-material.js').then(r=>r.text()),THREE=await import(JSON.parse(entry.match(/from (.*?);/)[1]));
   const {HDRLoader}=await import('/node_modules/three/examples/jsm/loaders/HDRLoader.js');
   const renderer=new THREE.WebGLRenderer({preserveDrawingBuffer:true});renderer.setSize(800,500);renderer.toneMapping=THREE.AgXToneMapping;renderer.toneMappingExposure=.62;document.body.append(renderer.domElement);
   const camera=new THREE.PerspectiveCamera(65,1.6,.045,600);camera.position.set(0,2.8,7);camera.lookAt(0,.7,-8);camera.updateMatrixWorld();
   const scene=new THREE.Scene();scene.background=new THREE.Color('#677786');scene.add(new THREE.HemisphereLight(0xbacbdd,0x19211b,.4));
   const hdr=await new HDRLoader().loadAsync('/assets/road-pbr/overcast.hdr'),pmrem=new THREE.PMREMGenerator(renderer),env=pmrem.fromEquirectangular(hdr);scene.environment=env.texture;scene.environmentIntensity=.24;pmrem.dispose();hdr.dispose();
   const roadPBR=loadRoadMaterial();await roadPBR.ready;
   const lookup=new THREE.DataTexture(new Float32Array(513*4),513,1,THREE.RGBAFormat,THREE.FloatType);for(let i=0;i<513;i++)lookup.image.data[i*4+3]=8.1;lookup.needsUpdate=true;
   const world={roadPBR,roadMaterial:new THREE.MeshPhysicalMaterial({map:roadPBR.color,color:0xbabcc0,clearcoat:.55}),surfaceUniforms:{surfaceWetness:{value:.95},surfaceSnow:{value:0},surfaceTime:{value:14},surfaceRain:{value:.5}},gravelTexture:roadPBR.color,roadLookup:lookup,roadRange:new THREE.Vector2(-1024,4),roadCenter:()=>0,roadHeight:()=>0,roadHalfWidth:()=>8.1};configureRoad(world);
   const laneMaterial=new THREE.MeshStandardMaterial({color:0x777b75});configureRoad(world,laneMaterial);const lane=new THREE.Mesh(new THREE.PlaneGeometry(3,35),laneMaterial);lane.rotation.x=-Math.PI/2;lane.position.set(10,.06,0);scene.add(lane);
   world.size=160;world.highwayProfile=z=>highwayCrossSection(world,z);const road=new THREE.Group();road.userData.ownedGeometries=[];const roadBuild=buildHighwayProfile(world,0,0,road);while(!roadBuild.next().done){}scene.add(road);
   const shapes=[];for(let i=0;i<5;i++){const mesh=new THREE.Mesh(new THREE.BoxGeometry(1.7,4,1.7),new THREE.MeshStandardMaterial({color:i%2?0x145740:0x7d1515,roughness:.8}));mesh.position.set((i-2)*2.5,2,-9-(i%2)*5);scene.add(mesh);shapes.push(mesh);}
   const lamp=new THREE.PointLight(0xffb56a,100,20);lamp.position.set(-3,2,-4);scene.add(lamp);
   const post=createPostProcessing(renderer,scene,camera,{width:800,height:500});post.setReflectionSource(world);post.setGpuTiming(true);post.update(0,{wetness:.95,snowBlend:0,daylight:1});
   const read=()=>{post.render(0);const bytes=new Uint8Array(800*500*4),gl=renderer.getContext();gl.readPixels(0,0,800,500,gl.RGBA,gl.UNSIGNED_BYTE,bytes);return bytes;};
   const difference=(a,b)=>a.reduce((s,v,i)=>s+Math.abs(v-b[i]),0)/(a.length*255);
   post.setReflections(false);const noSSR=read();post.setReflections(true);const withSSR=read();
   const rt=post.reflections.target,pixels=new Uint16Array(rt.width*rt.height*4);renderer.readRenderTargetPixels(rt,0,0,rt.width,rt.height,pixels);
   let coverage=0,maxConfidence=0;for(let i=3;i<pixels.length;i+=4){const a=THREE.DataUtils.fromHalfFloat(pixels[i]);if(a>.002)coverage++;maxConfidence=Math.max(a,maxConfidence);}
   const reflectionPixels=difference(noSSR,withSSR);post.setReflections(false);
   const configuredNormal=world.roadMaterial.normalScale.clone();world.roadMaterial.normalScale.set(0,0);const flat=read();world.roadMaterial.normalScale.copy(configuredNormal);const relief=read();
   const memoryBefore={...renderer.info.memory};for(let i=0;i<4;i++)post.render(0);const memoryAfter={...renderer.info.memory};
   post.setReflections(true);const wet=post.reflections.state;post.update(0,{wetness:0,snowBlend:0});const dryDisabled=!post.reflections.enabled;post.update(0,{wetness:1,snowBlend:1});const snowDisabled=!post.reflections.enabled;
   post.setReflections(true);post.update(0,{wetness:.95,snowBlend:0,daylight:1});post.render(0);
   // Query availability is asynchronous even when readPixels has completed.
   await new Promise(resolve=>setTimeout(resolve,50));post.render(0);
   window.result={gpuTiming:post.state.gpuTiming,reflectionPixels,normalPixels:difference(flat,relief),roadNormalPixels:difference(flat.subarray(0,800*250*4),relief.subarray(0,800*250*4)),coverage,maxConfidence,wet,dryDisabled,snowDisabled,memoryBefore,memoryAfter,glError:renderer.getContext().getError(),programs:renderer.info.programs.map(p=>p.diagnostics?.runnable??true)};
  </script>`}));
  await page.goto((process.env.GAME_URL||'http://127.0.0.1:5440')+'/__realism-probe');await page.waitForFunction(()=>window.result);
  const result=await page.evaluate(()=>window.result);await page.screenshot({path:'artifacts/realism/material-probe.png'});
  fs.writeFileSync('artifacts/realism/material-probe.json',JSON.stringify({errors,...result},null,2));console.log(JSON.stringify(result));
  assert.deepEqual(errors,[]);assert.equal(result.glError,0);assert(result.programs.every(Boolean));
  assert.equal(typeof result.gpuTiming.available,'boolean');assert(result.gpuTiming.pending<=4,'GPU diagnostics cannot accumulate unbounded queries');
  if(result.gpuTiming.available)assert(result.gpuTiming.samples>0&&result.gpuTiming.p95Ms>=0,'supported GPU queries must retire into measurements');
  assert(result.coverage>30&&result.maxConfidence>.01,'real scene geometry must appear in wet-road reflections');
  assert(result.reflectionPixels>.00002,'SSR must visibly affect real rendered pixels');assert(result.roadNormalPixels>.001,'scanned relief must affect light response in the road region');
  assert(result.dryDisabled&&result.snowDisabled);assert.deepEqual(result.memoryBefore,result.memoryAfter);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
