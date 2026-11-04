// Production grass geometry/material at exact 24 Hz simulation timestamps.
// SwiftShader captures are visual evidence, not a hardware FPS benchmark.
const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const folder='artifacts/grass-wind';fs.mkdirSync(folder,{recursive:true});
 const compare=process.env.COMPARE==='1',frames=Number(process.env.FRAMES||1);
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const errors=[];
 try{
  const page=await browser.newPage({viewport:{width:960,height:540}});page.setDefaultTimeout(180000);
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(0,1500));}});
  await page.route('**/__grass-wind',r=>r.fulfill({contentType:'text/html',body:`<style>body{margin:0}</style><script type="module">
   import {loadEZGrass} from '/src/ez-grass.js';import {configureGrassCover} from '/src/grass-cover.js';import {checkGrassWind} from '/tests/grass-wind-probe.js';import {weatherWind} from '/src/climate.js';
   const entry=await fetch('/src/grass-cover.js').then(r=>r.text()),THREE=await import(JSON.parse(entry.match(/from (.*?);/)[1]));
   const {createGrass}=await import('/node_modules/three.terrain.js/src/grass.js');
   const check=checkGrassWind(),{geometry,map}=await loadEZGrass(),renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setSize(960,540);renderer.toneMapping=THREE.AgXToneMapping;renderer.toneMappingExposure=.78;document.body.append(renderer.domElement);
   const scene=new THREE.Scene();scene.background=new THREE.Color('#5b656c');scene.fog=new THREE.FogExp2('#5b656c',.035);scene.add(new THREE.HemisphereLight(0xb8c5d4,0x333024,2));const sun=new THREE.DirectionalLight(0xcbd3d9,1.5);sun.position.set(-4,6,3);scene.add(sun);
   const camera=new THREE.PerspectiveCamera(48,960/540,.05,90);camera.position.set(5,1.25,7);camera.lookAt(0,.22,-4);
   const ground=new THREE.Mesh(new THREE.PlaneGeometry(70,70),new THREE.MeshStandardMaterial({color:0x252a20,roughness:1}));ground.rotation.x=-Math.PI/2;ground.position.y=-.015;scene.add(ground);
   const make=configure=>{const tuft=createGrass({width:1.6,height:.95,bladeCount:24,windStrength:.2}),old=tuft.material;tuft.material=new THREE.MeshStandardMaterial({map,vertexColors:true,side:THREE.DoubleSide,alphaTest:.38,forceSinglePass:true,roughness:.88,envMapIntensity:.12});tuft.material.userData.grassUniforms=old.userData.grassUniforms;if(configure!==configureGrassCover)tuft.material.onBeforeCompile=old.onBeforeCompile;
     const world={grass:tuft,surfaceUniforms:{surfaceSnow:{value:0},surfaceWetness:{value:.8},surfaceAutumn:{value:0},surfaceSummer:{value:0}}};configure(world);world.grassViewer.value.copy(camera.position);old.dispose();tuft.geometry.dispose();return tuft.material;};
   const after=make(configureGrassCover),before=${compare ? "make((await import('/artifacts/grass-wind/grass-cover-before.js')).configureGrassCover)" : 'null'};
   const mesh=new THREE.InstancedMesh(geometry,after,1800),dummy=new THREE.Object3D(),color=new THREE.Color();let i=0;
   const random=n=>{const x=Math.sin(n*78.233+19.12)*43758.5453;return x-Math.floor(x);};
   for(let z=0;z<45;z++)for(let x=0;x<40;x++){dummy.position.set((x-20)*.53+random(i)*.28,0,(z-35)*.53+random(i+1)*.28);dummy.rotation.y=random(i+2)*6.283;dummy.scale.set(1.3+random(i+3)*.4,.24+random(i+4)*.5,1.25+random(i+5)*.4);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);mesh.setColorAt(i,color.setRGB(.14+random(i+6)*.2,.15,.2));i++;}scene.add(mesh);
   window.capture=(mode,t)=>{mesh.material=mode==='before'?before:after;const u=mesh.material.userData.grassUniforms,wind=weatherWind(.35,.76,t);u.time.value=t;u.windStrength.value=mode==='before'?.12+wind*.32:.28+wind*.52;u.windSpeed.value=.7+wind*.7;renderer.render(scene,camera);return {render:{...renderer.info.render},memory:{...renderer.info.memory},glError:renderer.getContext().getError()};};
   const initial=capture('after',13320);window.result={check,initial,trianglesPerTuft:geometry.index.count/3};
  </script>`}));
  await page.goto('http://127.0.0.1:5440/__grass-wind');await page.waitForFunction(()=>window.result);const result=await page.evaluate(()=>window.result);assert.equal(result.check.glError,0);assert(result.trianglesPerTuft<=18,'shared stand-ins must retain their bounded triangle budget');
  for(const mode of compare?['before','after']:['after']){
   fs.mkdirSync(`${folder}/${mode}`,{recursive:true});
   for(let i=0;i<frames;i++){const state=await page.evaluate(({mode,t})=>capture(mode,t),{mode,t:13320+i/24});assert.equal(state.glError,0);assert.equal(state.render.calls,2);assert.equal(state.render.triangles,1800*result.trianglesPerTuft+2);await page.screenshot({path:`${folder}/${mode}/${String(i).padStart(4,'0')}.png`});result[mode]=state;}
   console.log('Captured',mode,frames,'frames');
  }
  assert.deepEqual(errors,[]);fs.writeFileSync(`${folder}/motion-check.json`,JSON.stringify({errors,...result},null,2));console.log(JSON.stringify(result));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
