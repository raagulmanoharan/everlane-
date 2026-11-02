// Actual WebGL2 shader/resource verification, separate from artistic game review.
const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const assert=require('node:assert/strict'),fs=require('node:fs');
const base=process.env.GAME_URL||'http://127.0.0.1:5440';
(async()=>{
 fs.mkdirSync('artifacts/visual-fidelity',{recursive:true});
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const errors=[];
 try{
  const page=await browser.newPage({viewport:{width:640,height:400}});page.setDefaultTimeout(180000);
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/THREE|shader|WebGL/.test(m.text()))errors.push(m.text());});
  await page.route('**/__fidelity-probe',r=>r.fulfill({contentType:'text/html',body:`<script type="module">
   import {createPavementMaterials} from '/src/pavement-materials.js';
   import {configureRoad,configureAuxiliarySurfaces} from '/src/surfaces.js';
   import {createVehicleFinish} from '/src/vehicle-materials.js';
   import {createRainParticles} from '/src/rain-particles.js';
   import {createRainSplashes} from '/src/rain-splashes.js';
   const entry=await fetch('/src/pavement-materials.js').then(r=>r.text()),THREE=await import(JSON.parse(entry.match(/from (.*?);/)[1]));
   const renderer=new THREE.WebGLRenderer({preserveDrawingBuffer:true});renderer.setSize(640,400);renderer.toneMapping=THREE.AgXToneMapping;document.body.append(renderer.domElement);
   const scene=new THREE.Scene();scene.background=new THREE.Color('#586579');scene.add(new THREE.HemisphereLight(0xcbd9eb,0x151b1d,1));
   const source=new THREE.Scene();source.background=new THREE.Color('#8e9db6');const pmrem=new THREE.PMREMGenerator(renderer),env=pmrem.fromScene(source,.04,.1,100,{size:64});scene.environment=env.texture;scene.environmentIntensity=.6;pmrem.dispose();
   const camera=new THREE.PerspectiveCamera(65,1.6,.05,300);camera.position.set(0,3.6,9);camera.lookAt(0,0,-15);
   const uniforms={surfaceWetness:{value:0},surfaceSnow:{value:0},surfaceAutumn:{value:0},surfaceSummer:{value:0}};
   const pavements=createPavementMaterials(uniforms),lookup=new THREE.DataTexture(new Float32Array(513*4),513,1,THREE.RGBAFormat,THREE.FloatType);for(let i=0;i<513;i++)lookup.image.data[i*4+3]=8.1;lookup.needsUpdate=true;
   const world={pavements,roadMaterial:new THREE.MeshPhysicalMaterial({map:pavements.asphalt.map,clearcoat:.55,roughness:.96}),surfaceUniforms:uniforms,gravelTexture:pavements.asphalt.map,roadLookup:lookup,roadRange:new THREE.Vector2(-1024,4),paintMaterial:new THREE.MeshStandardMaterial(),vergeMaterial:new THREE.MeshStandardMaterial(),terrainMaterial:pavements.asphalt,forestTexture:pavements.asphalt.map,grassTexture:pavements.asphalt.map};
   configureRoad(world);configureAuxiliarySurfaces(world);
   const floor=new THREE.Mesh(new THREE.PlaneGeometry(16,160),world.roadMaterial);floor.rotation.x=-Math.PI/2;scene.add(floor);
   const stripe=new THREE.Mesh(new THREE.PlaneGeometry(.10,160),world.paintMaterial);stripe.rotation.x=-Math.PI/2;stripe.position.set(-2,.015,0);scene.add(stripe);
   const car=createVehicleFinish(new THREE.MeshStandardMaterial({color:0xa2a5a8,roughness:.7,metalness:0}));const box=new THREE.Mesh(new THREE.BoxGeometry(1.8,1.1,4),car.material);box.position.set(1,.8,-2);scene.add(box);
   const lamp=new THREE.PointLight(0xffbd79,600,35,2);lamp.position.set(-2,3,-5);scene.add(lamp);
   const rain=createRainParticles('probe');scene.add(rain.mesh);const anchor=new THREE.Vector3(0,3,0);
   const impacts=createRainSplashes({seed:71,groundHeightAt:()=>0});scene.add(impacts.mesh);
   const read=()=>{renderer.render(scene,camera);const bytes=new Uint8Array(640*400*4);renderer.getContext().readPixels(0,0,640,400,renderer.getContext().RGBA,renderer.getContext().UNSIGNED_BYTE,bytes);return bytes;};
   const difference=(a,b)=>a.reduce((n,v,i)=>n+Math.abs(v-b[i]),0)/(a.length*255);
   const dry=read();uniforms.surfaceWetness.value=1;uniforms.surfaceRain.value=.8;uniforms.surfaceTime.value=15;car.update({wetness:1});const wet=read();
   const repeat=difference(wet,read());uniforms.surfaceTime.value=15.23;const rippled=read();rain.update(15,anchor,.3,.8);const rainA=read();const version=rain.geometry.attributes.position.version;rain.update(15.11,anchor,.3,.8);const rainB=read();
   const memoryBefore={...renderer.info.memory};for(let i=0;i<12;i++){rain.update(16+i/60,anchor,.3,.8);renderer.render(scene,camera);}const memoryAfter={...renderer.info.memory};
   rain.mesh.visible=false;const noImpacts=read();const impactAnchor=new THREE.Vector3(0,.4,0);for(let i=0;i<24;i++)impacts.update(23.2,impactAnchor,1);const impactA=read(),impactVersion=impacts.geometry.attributes.position.version;impacts.update(23.27,impactAnchor,1);const impactB=read();
   window.result={dryWet:difference(dry,wet),repeat,ripples:difference(wet,rippled),rainMotion:difference(rainA,rainB),impactPixels:difference(noImpacts,impactA),impactMotion:difference(impactA,impactB),impactVersionBefore:impactVersion,impactVersionAfter:impacts.geometry.attributes.position.version,versionBefore:version,versionAfter:rain.geometry.attributes.position.version,memoryBefore,memoryAfter,programs:renderer.info.programs.map(p=>p.diagnostics?.runnable??true),glError:renderer.getContext().getError()};
  </script>`}));
  await page.goto(base+'/__fidelity-probe');await page.waitForFunction(()=>window.result);const result=await page.evaluate(()=>window.result);
  fs.writeFileSync('artifacts/visual-fidelity/shader-probe.json',JSON.stringify({errors,...result},null,2));
  assert.deepEqual(errors,[]);assert(result.programs.every(Boolean));assert.equal(result.glError,0);assert.equal(result.repeat,0);
  assert(result.dryWet>.003,'wetness must change actual rendered material response');assert(result.rainMotion>.0001,'rain must move on the GPU');
  assert.equal(result.versionBefore,result.versionAfter);assert.deepEqual(result.memoryBefore,result.memoryAfter,'no per-frame texture/geometry allocation');
  assert(result.impactPixels>1.e-7&&result.impactMotion>1.e-7,'ground impacts must exist and animate in actual WebGL pixels');assert.equal(result.impactVersionBefore,result.impactVersionAfter,'settled impact roots must remain on static GPU buffers');
  console.log(JSON.stringify({passed:true,...result}));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
