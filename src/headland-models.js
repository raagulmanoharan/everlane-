import {SAW_CREEK} from './saw-creek.js';
import {dressCreekBridge} from './render/saw-creek.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshStandardNodeMaterial} from 'three/webgpu';
import {float,mix,positionLocal,normalLocal,vec2,vec3} from 'three/tsl';
import {surfaceLayer,live,finishSampler,noise2} from './render/surface-nodes.js';
import {sourceReference} from './render/material-inputs.js';
import {configureSnowMaterial} from './snow.js';

// The beacon and observatory share a monochrome runoff scan. The baked UVs
// restarted at each course and turned the same dark flake into rows of spots.
// Blend the three projections around the curved shells and keep their vertical
// streaks upright. Local metres follow the moving shutter and leave the baked
// vertex tints, occlusion and panel edges in the original meshes.
function dressHeadland(material){
  const p=positionLocal,n=normalLocal.normalize(),w=n.mul(n);
  const scan=plane=>finishSampler(plane)(material.map).rgb;
  const walls=scan(p.xy.div(vec2(8.7,-14.9))).mul(w.z)
    .add(scan(p.zy.div(vec2(8.7,-14.9))).mul(w.x));
  const weather=walls.add(scan(p.xz.div(9.8)).mul(w.y));
  const exposure=noise2(p.xz.add(p.y.mul(vec2(.51,.27))).mul(.119));
  // Retain the Blender vertex shading. Lime and zinc catch more diffuse
  // sky on the drum and upper shell than the tarred window recesses.
  const reflectance=material.metalness>.35?w.y.mul(.92).add(1.65):float(1.94);
  surfaceLayer(material,'headland-runoff',0,()=>({
    color:weather.mul(sourceReference('color','color')).mul(exposure.mul(.24).add(.88)).mul(reflectance),
    alpha:float(1),
  }));
}

// At most four immutable models. The streaming owner clones transforms, while
// the world owns GPU resources. Decode in the approach, outside the reveal.
export function createHeadlandModels(world){
  const states=new Map(),loader=new GLTFLoader();
  const sites=world.county.sites.filter(p=>p.id==='north_observatory'||p.id==='keeper_pier')
    .map(p=>world.authored().plan(p.id)).filter(p=>p.headland);
  // Offshore outcrops use one shared Blender mesh and the existing terrain
  // texture. Fetch once on the outer approach and retire the instances when
  // leaving the headland. They are entirely beyond the recovery shoreline.
  const rocks=[
    [-31924,-9090,1.04,.96,1.21,.48],
    [-31776,-9830,.87,.57,.75,2.78],
    [-30580,-11164,.68,.84,1.26,-1.38],
  ];
  const stacks={id:'stacks'};
  const road=world.county.roads?.get(SAW_CREEK.road);
  const originOffset=road?(road.start+(SAW_CREEK.start+SAW_CREEK.end)/2)*8:0;
  const cx=road&&world.county.points[originOffset],cz=road&&world.county.points[originOffset+2];
  let disposed=false,visible=false,creekRange=Infinity,creekMesh=null;
  function showCreek(model){
    if(!model||disposed)return;
    if(!creekMesh){
      creekMesh=model.children[0];
      model.position.set(creekMesh.userData.origin[0],0,creekMesh.userData.origin[2]);
      world.scene.add(model);
    }
    model.visible=creekRange<1024;
    const ends=creekMesh.userData.drawEnds;
    const count=ends[creekRange>470?0:creekRange>286?1:2];
    if(creekMesh.geometry.drawRange.count!==count)creekMesh.geometry.setDrawRange(0,count);
  }
  function prepareCreek(pos){
    if(!road)return;
    const dx=pos.x-cx,dz=pos.z-cz;
    const square=dx*dx+dz*dz;
    creekRange=square>1350*1350?Infinity:Math.sqrt(square);
    if(!Number.isFinite(creekRange)&&!creekMesh)return;
    let state=states.get(SAW_CREEK.id);
    if(!state){
      state={};states.set(SAW_CREEK.id,state);
      state.ready=read(SAW_CREEK).then(()=>showCreek(state.model)).catch(err=>{
        if(disposed)return;
        world.county.useCreekPiers();
        console.warn('Using the causeway piers at Saw Creek',err);
      });
    }else showCreek(state.model);
    return state.ready;
  }
  const instances=[];
  function showStacks(model){
    if(disposed||!model)return;
    if(!instances.length)for(const [x,z,sx,sy,sz,angle] of rocks){
      const instance=model.clone();
      instance.scale.set(sx,sy,sz);
      instance.rotation.y=angle;
      instance.position.set(x,0,z);
      world.scene.add(instance);instances.push(instance);
    }
    for(const rock of instances)rock.visible=visible;
  }
  function free(model){
    const textures=new Set();
    model?.traverse(o=>{
      if(!o.isMesh)return;
      if(o.material.map&&o.material.map!==world.rockTexture)textures.add(o.material.map);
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
      // The unwashed wired glass catches broad sky tones. A mirror-like
      // solar glint here reads as two powered windows facing the forecourt.
      const weatheredPane=p.id==='north_observatory'&&m.name==='Dark wired glass';
      const next=new MeshStandardNodeMaterial({name:m.name,map:p===stacks?world.rockTexture:m.map,color:m.color,metalness:weatheredPane?0:m.metalness,
        roughness:weatheredPane?.7:m.roughness,emissive:m.emissive,emissiveIntensity:m.emissiveIntensity,vertexColors:true});
      if(p===SAW_CREEK){
        dressCreekBridge(next,world);
        configureSnowMaterial(next,world.surfaceUniforms.surfaceSnow);
      }else if(!m.emissiveIntensity||!m.emissive.getHex()){
        if((p.id==='north_observatory'||p.id==='keeper_pier')&&m.map&&!m.name.includes('glass'))dressHeadland(next);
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
    if(world.county.manifest.peninsula){
      const near=pos.x<-28300&&pos.z<-6820&&pos.z>-13350;
      if(visible!==near){
        visible=near;
        if(near&&!states.has(stacks.id)){
          const state={};states.set(stacks.id,state);
          state.ready=read(stacks).then(()=>showStacks(state.model)).catch(err=>{
            if(!disposed)console.warn('Coastal rock geometry unavailable',err);
          });
        }
        showStacks(states.get(stacks.id)?.model);
      }
      if(near||creekRange!==Infinity){
        const bridge=prepareCreek(pos);
        if(near){
          const coast=states.get(stacks.id)?.ready;
          if(!bridge)return coast;
          // No promises allocated in steady driving.
          const state=states.get(SAW_CREEK.id);
          return state.combined??=Promise.all([coast,bridge]);
        }
      }
    }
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
    dispose(){disposed=true;states.get(SAW_CREEK.id)?.model?.removeFromParent();for(const rock of instances)rock.removeFromParent();instances.length=0;for(const s of states.values())free(s.model);states.clear();}};
}
