// Offline atlas of the actual vendored EZ Tree geometry, not painted tree cards.
const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs');
(async()=>{const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{const page=await browser.newPage();page.on('pageerror',e=>console.error(e));
await page.route('**/forest-bake',r=>r.fulfill({contentType:'text/html',body:`<!doctype html><script type="module">
import * as THREE from '/node_modules/three/build/three.module.js';
import {generateBotanical} from '/src/botanical-geometry.js';
import {variation} from '/src/botanical-plan.js';
import {botanicalGeometry,loadBotanicalTextures} from '/src/botanical-runtime.js';
const textures=await loadBotanicalTextures(),renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});renderer.setSize(2048,1024);renderer.setClearColor(0,0);renderer.autoClear=false;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.NoToneMapping;renderer.clear();
const scene=new THREE.Scene();scene.add(new THREE.HemisphereLight(0xdde7e1,0x323e2d,2));const light=new THREE.DirectionalLight(0xffffff,.45);light.position.set(-8,15,12);scene.add(light);
const camera=new THREE.OrthographicCamera(-6,6,6,-6,.1,100),species=['Oak','Ash','Aspen','Pine'],entries=[];
for(let row=0;row<4;row++)for(let variant=0;variant<2;variant++){
 const preset=species[row]+' '+(variant?'Large':'Medium'),seed=1201+row*831+variant*1307,o=variation(preset,seed),data=generateBotanical(o),group=new THREE.Group();
 const bark=new THREE.Mesh(botanicalGeometry(data.bark),new THREE.MeshStandardMaterial({map:textures[data.barkType+':color'],roughness:1}));
 const foliage=new THREE.Mesh(botanicalGeometry(data.foliage),new THREE.MeshStandardMaterial({map:textures[data.leafType+':leaf'],side:THREE.DoubleSide,alphaTest:.43,roughness:.9}));group.add(bark,foliage);scene.add(group);
 for(let view=0;view<4;view++){const angle=view*Math.PI/2;camera.position.set(Math.sin(angle)*25,5,Math.cos(angle)*25);camera.lookAt(0,5,0);renderer.setViewport((variant*4+view)*256,(3-row)*256,256,256);renderer.render(scene,camera);}
 entries.push({species:species[row],variant,preset,seed});scene.remove(group);for(const m of [bark,foliage]){m.geometry.dispose();m.material.dispose();}
}
window.result={data:renderer.domElement.toDataURL('image/png').split(',')[1],entries};
</script>`}));
await page.goto('http://127.0.0.1:5400/forest-bake');await page.waitForFunction(()=>window.result,null,{timeout:180000});const result=await page.evaluate(()=>window.result);fs.writeFileSync('public/assets/forest-impostors.png',Buffer.from(result.data,'base64'));fs.writeFileSync('public/assets/forest-impostors.json',JSON.stringify({source:'Vendored EZ Tree release/v2.0.0 (MIT)',columns:8,rows:4,views:4,treeHeight:10,planeWidth:12,planeHeight:12,bottom:-1,entries:result.entries},null,2));console.log('Baked',result.entries.length,'tree variants × 4 views');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exit(1)});
