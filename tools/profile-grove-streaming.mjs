import * as THREE from 'three';
import {pathToFileURL} from 'node:url';
import {writeFileSync} from 'node:fs';
const root=process.env.GROVES_SOURCE||process.cwd(),{World}=await import(pathToFileURL(root+'/src/world.js')),{createForestImpostors}=await import(pathToFileURL(root+'/src/forest-impostors.js'));
THREE.TextureLoader.prototype.loadAsync=async()=>new THREE.Texture();
const seed=[...'evergreen'].reduce((h,c)=>Math.imul(h^c.charCodeAt(0),16777619),2166136261)|0;
const world=Object.assign(Object.create(World.prototype),{seed,size:64,scene:new THREE.Scene(),vegetation:{uniforms:{}},treeCache:new Map()}),forest=createForestImpostors(world);await forest.ready;
const samples=[];
for(let step=0;step<=5;step++){
 const z=180-step*128,p=new THREE.Vector3(world.roadCenter(z)-1.8,0,z),start=performance.now();forest.update(p,true);
 samples.push({z,ms:performance.now()-start,instances:forest.state.instances,nativeCache:world.groveCache?.size||0,distantCache:world.farGroveCache?.size||0});
}
const result={samples,incrementalTotalMs:samples.slice(1).reduce((sum,v)=>sum+v.ms,0),note:'CPU placement fixture, not gameplay FPS. Immediate builds deliberately drain cooperative work.'};
writeFileSync(`artifacts/groves/${process.env.GROVES_STAGE||'after'}-streaming-cost.json`,JSON.stringify(result,null,2));console.log(JSON.stringify(result));forest.dispose();
