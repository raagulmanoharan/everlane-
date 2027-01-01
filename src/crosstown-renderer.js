import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {LandscapeMaterial,MeshStandardNodeMaterial} from './render/materials.js';
import {crosstownStreet,nearHill} from './crosstown-street.js';
import {weatherStreetMaterial} from './crosstown-overgrowth.js';
import {streetLabels} from './street-geometry.js';
export {buildHill} from './street-geometry.js';
const path='/assets/crosstown/';
function canvasMap(w,h,paint){
  const image=document.createElement('canvas');
  image.width=w;image.height=h;
  paint(image.getContext('2d'));
  return new THREE.CanvasTexture(image);
}
const surface=(map,properties={})=>{
  const Material=properties.alphaTest?LandscapeMaterial:MeshStandardNodeMaterial;
  return new Material({map,defines:{SHORT_SPAN:1},vertexColors:true,roughness:.79,...properties});
};
// The succession atlas also supplies the seed heads at the baths. Keep it
// resident. Storefronts, terrace windows and fixtures belong to one street.
export async function prepareHill(world,defer=false){
  if(!defer)return loadHill(world);
  if(!world.county?.manifest.crosstown||typeof document==='undefined')return;
  world.streetPlants=await world.textureLoader.loadAsync(path+'succession.webp');
  world.streetPlants.colorSpace=THREE.SRGBColorSpace;
  world.streetPlants.anisotropy=4;
  let pending=null,retryAfter=0;
  world.ensureHill=({x,z})=>{
    if(!nearHill(x,z,2300)||world.hill||world.disposed||performance.now()<retryAfter)return;
    return pending??=loadHill(world).then(()=>{
      if(world.disposed){world.hill.dispose();return;}
      world.ensureHill=null;
      // An instant map relocation may have published fallback buildings.
      world.refreshHill=true;
    }).catch(error=>{
      console.warn('Crosstown detail unavailable',error);
      pending=null;retryAfter=performance.now()+15000;
    });
  };
}
export async function loadHill(world){
  if(!world.county?.manifest.crosstown||typeof document==='undefined')return;
  const [model,brick,shops,succession]=await Promise.all([
    new GLTFLoader().loadAsync(path+'fixtures.glb'),
    ...['sash','shops'].map(id=>world.textureLoader.loadAsync(path+id+'.webp')),
    world.streetPlants??world.textureLoader.loadAsync(path+'succession.webp')
  ]);
  const labels=streetLabels();
  const links=canvasMap(128,128,ctx=>{
    ctx.lineWidth=3;ctx.strokeStyle='#85877d';
    for(let i=-4;i<=4;i++)for(const s of [-1,1]){
      ctx.beginPath();ctx.moveTo(32*i,0);ctx.lineTo(32*i+128*s,128);ctx.stroke();
    }
  });
  for(const t of [brick,shops,labels,links]){
    t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;
  }
  succession.colorSpace=THREE.SRGBColorSpace;
  succession.anisotropy=4;
  const parts={};
  model.scene.traverse(o=>{if(o.isMesh){parts[o.name]=o.geometry;o.material.dispose();}});
  const materials={
    brick:surface(brick),shop:surface(shops,{roughness:.84}),
    growth:surface(succession,{side:THREE.DoubleSide,alphaTest:.34,roughness:.94,forceSinglePass:true}),
    steel:surface(null,{roughness:.56,metalness:.21}),
    glass:surface(null,{roughness:.18,metalness:.48}),
    sign:surface(labels,{roughness:.5}),fence:surface(links,{side:THREE.DoubleSide,alphaTest:.35}),
    concrete:world.concreteMaterial
  };
  weatherStreetMaterial(materials,world.surfaceUniforms);
  world.hill={parts,materials,plan:crosstownStreet(world.county),dispose(){
    for(const g of Object.values(parts))g.dispose();
    for(const t of [brick,shops,labels,links])t.dispose();
    if(!world.streetPlants)succession.dispose();
    for(const [id,m] of Object.entries(materials))if(id!=='concrete')m.dispose();
  }};
}
