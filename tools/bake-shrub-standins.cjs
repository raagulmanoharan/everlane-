// Offline, transparent views of the game's actual seeded EZ shrubs. Runtime
// only loads the resulting atlas; there is no in-game baking or generation.
const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs');
(async()=>{const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{const page=await browser.newPage();page.on('pageerror',e=>console.error(e));
await page.route('**/shrub-bake',r=>r.fulfill({contentType:'text/html',body:`<!doctype html><script type="module">
import * as THREE from '/node_modules/three/build/three.module.js';
import {generateBotanical} from '/src/botanical-geometry.js';
import {variation,BUSH_PRESETS} from '/src/botanical-plan.js';
import {botanicalGeometry,loadBotanicalTextures} from '/src/botanical-runtime.js';
const textures=await loadBotanicalTextures(),renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});renderer.setSize(768,1536);renderer.setClearColor(0,0);renderer.autoClear=false;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.NoToneMapping;renderer.clear();
const scene=new THREE.Scene(),entries=[];
for(let variant=0;variant<6;variant++){
 const preset=BUSH_PRESETS[Math.floor(variant/2)],seed=5713+variant*137,data=generateBotanical(variation(preset,seed),'full'),group=new THREE.Group();let radius=0;
 const foliage=botanicalGeometry(data.foliage),colors=new Float32Array(foliage.attributes.position.count*3),positions=data.foliage.position;
 for(let i=0;i<colors.length/3;i++){const ao=.55+.45*data.foliage.canopy[i]/255;colors.set([ao,ao,ao],i*3);radius=Math.max(radius,Math.hypot(positions[i*3],positions[i*3+2]));}
 foliage.setAttribute('color',new THREE.BufferAttribute(colors,3));
 const bark=new THREE.Mesh(botanicalGeometry(data.bark),new THREE.MeshBasicMaterial({map:textures[data.barkType+':color'],color:0x999999}));
 const leaves=new THREE.Mesh(foliage,new THREE.MeshBasicMaterial({map:textures[data.leafType+':leaf'],side:THREE.DoubleSide,alphaTest:.43,vertexColors:true}));group.add(bark,leaves);scene.add(group);
 const width=radius*2.08,height=10.4,bottom=-.2,camera=new THREE.OrthographicCamera(-width/2,width/2,height/2,-height/2,.1,100);
 for(let view=0;view<3;view++){const angle=view*Math.PI/3;camera.position.set(Math.sin(angle)*40,5,Math.cos(angle)*40);camera.lookAt(0,5,0);renderer.setViewport(view*256,(5-variant)*256,256,256);renderer.render(scene,camera);}
 entries.push({variant,preset,seed,width,height,bottom});scene.remove(group);for(const mesh of [bark,leaves]){mesh.geometry.dispose();mesh.material.dispose();}
}
window.result={data:renderer.domElement.toDataURL('image/png').split(',')[1],entries};
</script>`}));
await page.goto((process.env.GAME_URL||'http://127.0.0.1:5461')+'/shrub-bake');await page.waitForFunction(()=>window.result,null,{timeout:180000});const result=await page.evaluate(()=>window.result);
fs.writeFileSync('public/assets/shrub-standins.png',Buffer.from(result.data,'base64'));
fs.writeFileSync('src/shrub-standin-atlas.json',JSON.stringify({source:'Offline renders of vendored EZ Tree release/v2.0.0 (MIT); full leaf geometry, albedo and canopy occlusion; no baked direct lighting.',columns:3,rows:6,views:3,entries:result.entries},null,2)+'\n');console.log('Baked six actual shrub variants × three views');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});
