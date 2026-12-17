import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshStandardNodeMaterial} from 'three/webgpu';
import {float,mix} from 'three/tsl';
import {surfaceLayer,live} from './render/surface-nodes.js';
import {configureSnowMaterial} from './snow.js';

// At most two immutable models. The streaming owner clones transforms, while
// the world owns GPU resources. Decode in the approach, outside the reveal.
export function createHeadlandModels(world){
  const states=new Map(),loader=new GLTFLoader();
  const sites=world.county.sites.filter(p=>p.id==='north_observatory'||p.id==='keeper_pier')
    .map(p=>world.authored().plan(p.id)).filter(p=>p.headland);
  let disposed=false;
  function free(model){
    const textures=new Set();
    model?.traverse(o=>{
      if(!o.isMesh)return;
      if(o.material.map)textures.add(o.material.map);
      o.material.dispose();o.geometry.dispose();
    });
    for(const t of textures){t.dispose();t.source.data?.close?.();}
  }
  async function read(p){
    const res=await fetch('/assets/headlands/'+p.id+'.glb.gz',{signal:AbortSignal.timeout(20000)});
    if(!res.ok)throw Error('HTTP '+res.status);
    let bytes=await res.arrayBuffer();
    // Some CDNs already expand .gz when serving with Content-Encoding.
    if(new Uint8Array(bytes)[0]===31)
      bytes=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const model=(await loader.parseAsync(bytes,'')).scene;
    model.name='Blender / '+p.id;
    model.position.set(p.headland==='keeper'?14:0,0,p.headland==='keeper'?79:25);
    model.traverse(o=>{
      if(!o.isMesh)return;
      const m=o.material;
      const next=new MeshStandardNodeMaterial({name:m.name,map:m.map,color:m.color,metalness:m.metalness,
        roughness:m.roughness,emissive:m.emissive,emissiveIntensity:m.emissiveIntensity,vertexColors:true});
      if(!m.emissiveIntensity||!m.emissive.getHex()){
        const wet=live(world.surfaceUniforms.surfaceWetness);
        surfaceLayer(next,'rain-darkening',20,s=>({color:s.color.mul(mix(float(1),float(.84),wet)),
          roughness:s.roughness.mul(mix(float(1),float(.77),wet)).max(.2)}));
        configureSnowMaterial(next,world.surfaceUniforms.surfaceSnow);
      }
      o.material=next;o.receiveShadow=true;m.dispose();
    });
    if(disposed)free(model);
    else states.get(p.id).model=model;
  }
  function prepare(pos){
    if(disposed)return;
    for(const p of sites){
      if(Math.abs(p.x-pos.x)>1220||Math.abs(p.z-pos.z)>1220)continue;
      if(!states.has(p.id)){
        const state={};
        states.set(p.id,state);
        state.ready=read(p).catch(err=>{
          if(disposed)return;
          console.warn('Using the built-in landmark for '+p.id,err);
        });
      }
      return states.get(p.id).ready;
    }
  }
  return {prepare,has:p=>!!states.get(p.id)?.model,
    instance:p=>states.get(p.id)?.model?.clone(),
    dispose(){disposed=true;for(const s of states.values())free(s.model);states.clear();}};
}
