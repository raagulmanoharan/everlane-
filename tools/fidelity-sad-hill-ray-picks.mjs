// Read-only classification aid for the reviewer's dark shapes. This tests the
// actual cached cemetery geometry, not vegetation or alpha-texture occlusion.
import fs from 'node:fs';
import * as THREE from 'three';
import {World} from '../src/world.js';
import {readAtlas} from './world/read-atlas.mjs';
import {createCountyRoute} from '../src/county-route.js';
import {createAuthoredDiscoveryRenderer} from '../src/authored-discovery-renderer.js';
const directory='artifacts/fidelity-execution-2026-11-04',source=JSON.parse(fs.readFileSync(directory+'/captures/round2-matched/capture-06-07-08-09-10.json')).shots.find(s=>s.id==='10-sad-hill');
const county=readAtlas(),world=Object.assign(Object.create(World.prototype),{county,route:createCountyRoute(county),seed:county.manifest.seedNumber,size:64});
const context=new Proxy({},{get:(o,k)=>o[k]||(()=>{}),set:(o,k,v)=>(o[k]=v,true)});globalThis.document={createElement:()=>({getContext:()=>context})};
const texture=new THREE.DataTexture(new Uint8Array([128,128,128,255]),1,1);
for(const name of ['stoneTexture','asphaltTexture','gravelTexture','rockTexture','sadStoneNormal','sadStoneRoughness','sadWoodColor','sadWoodNormal','sadWoodRoughness','botanicalSoilTexture','botanicalSoilNormal'])world[name]=texture;
world.surfaceUniforms={surfaceWetness:{value:.86},surfaceSnow:{value:0}};
const renderer=createAuthoredDiscoveryRenderer(world),plan=world.authored().plan('sad_hill'),scene=renderer.build(plan),camera=new THREE.PerspectiveCamera(),ray=new THREE.Raycaster();
camera.position.fromArray(source.replay.camera.position);camera.quaternion.fromArray(source.replay.camera.quaternion);camera.projectionMatrix.fromArray(source.replay.camera.projection);camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();camera.updateMatrixWorld(true);scene.updateMatrixWorld(true);
const report={camera:source.replay.camera,sourceImage:source.file,sourceImageSha256:source.sha256,countyRoadHash:county.manifest.sha256,method:'Ray intersections with the actual cached Sad Hill mesh/instances at round2 camera, 3×3 samples around each requested pixel. Geometry is the unchanged current candidate layout, not a substitute scene render.',limitations:'Only cemetery template geometry is present. Vegetation, terrain and alpha occlusion are absent; a hit does not prove it is the first visible surface in the game. A miss means that pixel is not cemetery marker/mound geometry.',samples:[]};
try{
 for(const [x,y]of [[522,615],[689,616],[714,641],[877,584],[307,561],[113,521]]){
  const samples=[];
  for(const dx of [-4,0,4])for(const dy of [-4,0,4]){
   ray.setFromCamera(new THREE.Vector2((x+dx)/1200*2-1,1-(y+dy)/750*2),camera);
   const hit=ray.intersectObject(scene,true)[0];samples.push({pixel:[x+dx,y+dy],hit:hit?{name:hit.object.name||'Merged static Sad Hill surface',instanceId:hit.instanceId??null,distance:hit.distance,world:hit.point.toArray()}:null});
  }
  report.samples.push({center:[x,y],hits:samples.filter(s=>s.hit).length,samples});
 }
 fs.writeFileSync(directory+'/agent-10-sad-hill-ray-picks.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report.samples.map(s=>({center:s.center,hits:s.hits,names:[...new Set(s.samples.filter(s=>s.hit).map(s=>s.hit.name))]}))));
}finally{scene.traverse(o=>{if(o.isInstancedMesh)o.dispose();});renderer.dispose();texture.dispose();}
