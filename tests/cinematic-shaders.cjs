const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const assert=require('node:assert/strict'),fs=require('fs');
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const errors=[];try{const p=await b.newPage({viewport:{width:640,height:400}});p.on('pageerror',e=>{errors.push(e.message);console.error('Browser:',e.message);});p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error('WebGL:',m.text().slice(0,1800));}});
await p.route('**/__cinema-probe',r=>r.fulfill({contentType:'text/html',body:`<body><script type="module">
const entry=await fetch('/src/atmosphere.js').then(r=>r.text());
const THREE=await import(JSON.parse(entry.match(/from (.*?);/)[1]));
import {configureGround,configureRoad,configureAuxiliarySurfaces} from '/src/surfaces.js';
import {createNightLighting} from '/src/night-lighting.js';import {installHeightFog} from '/src/atmosphere.js';import {installMaterialPatina} from '/src/material-patina.js';import {createPostProcessing} from '/src/postprocessing.js';
installHeightFog();installMaterialPatina();
const renderer=new THREE.WebGLRenderer();renderer.setSize(640,400);document.body.append(renderer.domElement);const scene=new THREE.Scene();scene.fog=new THREE.FogExp2(0x829085,.018);scene.background=new THREE.Color(0x829085);scene.add(new THREE.HemisphereLight(0xffffff,0x333333,2));
createNightLighting(scene,{chunks:new Map()});
const camera=new THREE.PerspectiveCamera(60,1.6,.045,48000);camera.position.set(0,5,12);camera.lookAt(0,0,0);
const tex=new THREE.DataTexture(new Uint8Array([110,100,76,255]),1,1);tex.needsUpdate=true;tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
const w={seed:42,grassTexture:tex,rockTexture:tex,forestTexture:tex,gravelTexture:tex,roadLookup:tex,roadRange:new THREE.Vector2(-1000,4),nearCoverage:tex,nearCoverageOrigin:new THREE.Vector2(),gridSize:11};
for(const key of ['terrainMaterial','farMaterial','roadMaterial','vergeMaterial'])w[key]=new THREE.MeshStandardMaterial({map:tex});w.paintMaterial=new THREE.MeshStandardMaterial({color:0xeeeecc});
configureGround(w,w.terrainMaterial);configureGround(w,w.farMaterial);configureRoad(w);configureAuxiliarySurfaces(w);
for(const [i,m]of [w.terrainMaterial,w.farMaterial,w.roadMaterial,w.vergeMaterial,w.paintMaterial,new THREE.MeshStandardMaterial({color:0x888888})].entries()){const g=new THREE.PlaneGeometry(3,7,4,4);g.rotateX(-Math.PI/2);g.setAttribute('treeCover',new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count),1));g.setAttribute('fieldMask',new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count),1));const o=new THREE.Mesh(g,m);o.position.x=(i-2.5)*3;scene.add(o);}
const post=createPostProcessing(renderer,scene,camera,{width:640,height:400});post.update(.03,{mood:.9,mist:.8,daylight:1},{speed:18});post.render(.03);camera.position.z-=.1;post.update(.03,{mood:.9,mist:.8,daylight:1},{speed:18});post.render(.03);
window.result={gl:renderer.getContext().getError(),post:post.state,programs:renderer.info.programs.map(p=>({runnable:p.diagnostics?.runnable??true}))};
</script></body>`}));await p.goto((process.env.CINEMA_TEST_URL||'http://127.0.0.1:5400')+'/__cinema-probe');await p.waitForFunction(()=>window.result,null,{timeout:120000});const r=await p.evaluate(()=>window.result);r.errors=errors;console.log(JSON.stringify(r,null,2));assert.equal(errors.length,0);assert.equal(r.gl,0);assert(r.post.motionBlur.amount>0);assert(r.programs.every(p=>p.runnable));fs.writeFileSync('artifacts/cinematic-shaders.json',JSON.stringify({passed:true,...r},null,2));}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1)});
