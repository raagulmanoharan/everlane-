import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshStandardNodeMaterial} from 'three/webgpu';
import {float,normalLocal,positionGeometry,texture,uv,vec2} from 'three/tsl';
import {surfaceLayer,live,projectedUV} from './render/surface-nodes.js';
import {configureSnowMaterial} from './snow.js';
import {ROAD_SITE_ANCHORS} from './road-site-anchors.js';

// Vertex colour includes contact shading baked at the joinery in Blender.
// The only UV carries metal and roughness. Sample the county scans in metres
// so rain streaks stay in place on both the distant sites and small props.
function countyFinish(world){
  const material=new MeshStandardNodeMaterial({name:'County / exposed fittings',vertexColors:true});
  const wet=live(world.surfaceUniforms.surfaceWetness),p=positionGeometry;
  const {concrete,metal}=world.architecture.surfaces;
  const pores=texture(concrete.color,projectedUV(p,normalLocal).div(1.85)).g.sub(.24);
  const run=texture(metal.color,vec2(p.x.add(p.z.mul(.72)).mul(.75),p.y.mul(.12))).r;
  surfaceLayer(material,'exposed fittings',24,s=>{
    const stain=run.sub(.12).mul(.58).clamp(0,.27);
    const soak=wet.mul(normalLocal.y.max(0).mul(.1).add(.07));
    return {
      color:s.color.mul(pores.mul(.8).add(1).sub(stain).clamp(.58,1.34)).mul(float(1).sub(soak)),
      metalness:uv().x,
      roughness:uv().y.add(pores.mul(.19)).sub(soak).clamp(.24,.97)
    };
  });
  configureSnowMaterial(material,world.surfaceUniforms.surfaceSnow);
  return material;
}

export function createSiteDetails(world){
  const loader=new GLTFLoader(),slots=new Map();
  let finish,lastX=Infinity,lastZ=Infinity,disposed=false;

  async function read(slot){
    const {id,controller}=slot;
    const response=await fetch('/assets/site-design/'+id+'.glb.gz',{signal:controller.signal});
    if(!response.ok)throw Error('HTTP '+response.status);
    let data=await response.arrayBuffer();
    if(new Uint8Array(data)[0]===31)
      data=await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    if(controller.signal.aborted)return;
    const {scene}=await loader.parseAsync(data,'');
    const model=scene.children[0];
    model.removeFromParent();
    model.material.dispose();
    if(controller.signal.aborted){model.geometry.dispose();return;}
    model.name='County / '+id;
    model.material=finish??=countyFinish(world);
    model.receiveShadow=true;
    if(slot.anchor){
      const {x,y,z,yaw}=slot.anchor;
      model.position.set(x,y,z);
      model.rotation.y=yaw;
    }
    slot.model=model;
    slot.root?.add(model);
  }
  function prepare(id,anchor){
    if(disposed||slots.has(id))return;
    const slot={id,anchor,controller:new AbortController()};
    slots.set(id,slot);
    slot.ready=read(slot).catch(error=>{
      if(!slot.controller.signal.aborted)console.warn('Site detail unavailable',id,error);
    });
  }
  function release(id){
    const slot=slots.get(id);
    if(!slot)return;
    slots.delete(id);
    slot.controller.abort();
    slot.model?.removeFromParent();
    slot.model?.geometry.dispose();
  }
  function attach(root,id,anchor){
    if(disposed)return;
    prepare(id,anchor);
    const slot=slots.get(id);
    slot.root=root;
    if(slot.model)root.add(slot.model);
    return ()=>{if(slots.get(id)===slot&&root===slot.root)release(id);};
  }
  function update({x,z}){
    if(disposed||(x-lastX)**2+(z-lastZ)**2<24**2)return;
    lastX=x;lastZ=z;
    for(const anchor of ROAD_SITE_ANCHORS){
      const d=(x-anchor.x)**2+(z-anchor.z)**2;
      if(d>650**2)release(anchor.id);
      else if(d<510**2&&!slots.has(anchor.id))attach(world.scene,anchor.id,anchor);
    }
  }
  return {prepare,attach,release,update,
    async ready(){
      await Promise.all(Array.from(slots.values(),s=>s.ready));
      return Array.from(slots.values()).filter(s=>s.model?.parent).map(s=>s.id);
    },
    dispose(){
      disposed=true;
      for(const id of slots.keys())release(id);
      finish?.dispose();
    }
  };
}
