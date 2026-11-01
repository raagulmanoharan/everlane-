// Compare identities in successive real forest reserves. Distances are from
// the simulated car to each new card's root, not camera visibility or FPS.
import * as THREE from 'three';
import {World} from '../src/world.js';
import {createForestImpostors} from '../src/forest-impostors.js';

const load=THREE.TextureLoader.prototype.loadAsync;
THREE.TextureLoader.prototype.loadAsync=async()=>new THREE.Texture();
let seed=2166136261;for(const c of 'evergreen')seed=Math.imul(seed^c.charCodeAt(0),16777619);
const world=Object.assign(Object.create(World.prototype),{seed:seed|0,size:64,scene:new THREE.Scene(),vegetation:{uniforms:{}},treeCache:new Map()});
const forest=createForestImpostors(world);await forest.ready;
const meshes=world.scene.children.filter(m=>m.name==='Instanced four-view forest');
function entries(mesh){
  const g=mesh.geometry,root=g.attributes.treeRoot,tier=g.attributes.treeTier,entries=new Map();
  for(let i=0;i<g.instanceCount;i++){
    const x=root.getX(i),z=root.getZ(i),level=tier.getX(i);
    entries.set(`${level}:${x}:${z}`,{x,z,level});
  }
  return entries;
}
try{
  let previous=null;const samples=[];
  for(let step=0;step<=5;step++){
    const z=180-step*128,position=new THREE.Vector3(world.roadCenter(z)-1.8,0,z);
    forest.update(position,true);
    const current=entries(meshes.find(m=>m.visible));
    if(previous){
      const added=[...current].filter(([id])=>!previous.has(id)).map(([,p])=>Math.hypot(p.x-position.x,p.z-position.z)).sort((a,b)=>a-b);
      const removed=[...previous.keys()].filter(id=>!current.has(id)).length;
      samples.push({z,added:added.length,removed,closest:added[0]??null,within300:added.filter(d=>d<300).length,within650:added.filter(d=>d<650).length,within1000:added.filter(d=>d<1000).length});
    }
    previous=current;
  }
  console.log(JSON.stringify({scenario:'evergreen, five 128 m reserve shifts',samples},null,2));
}finally{forest.dispose();THREE.TextureLoader.prototype.loadAsync=load;}
