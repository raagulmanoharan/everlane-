import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshStandardNodeMaterial} from 'three/webgpu';
import {attribute,float,normalLocal,positionGeometry,uv,vec2} from 'three/tsl';
import {surfaceLayer,live,projectedUV,finishSampler} from './render/surface-nodes.js';
import {configureSnowMaterial} from './snow.js';
import {AFTER_HOURS} from './after-hours-bounds.js';
import {ROAD_SITE_ANCHORS} from './road-site-anchors.js';

// Vertex colour includes contact shading baked at the joinery in Blender.
// The only UV carries metal and roughness. Sample the county scans in metres
// so rain streaks stay in place on both the distant sites and small props.
function countyFinish(world,afterHours){
  const material=new MeshStandardNodeMaterial({name:'County / exposed fittings',vertexColors:true});
  const wet=live(world.surfaceUniforms.surfaceWetness),p=positionGeometry;
  const {concrete,metal}=world.architecture.surfaces;
  const pores=finishSampler(projectedUV(p,normalLocal).div(1.85))(concrete.color).g.sub(.24);
  const run=finishSampler(vec2(p.x.add(p.z.mul(.72)).mul(.75),p.y.mul(.12)))(metal.color).r;
  // One triangle batch for all the painted parts and lit glass at a stop.
  // Metal values above .95 are reserved for lamps in this second library.
  const lamp=uv().x.greaterThan(.95).select(1.,0.);
  if(afterHours){
    material.name='County / after hours';
    material.emissiveNode=attribute('color','vec3').mul(lamp).mul(1.5);
  }
  surfaceLayer(material,'exposed fittings',24,s=>{
    const stain=run.sub(.12).mul(.58).clamp(0,.27);
    const soak=wet.mul(normalLocal.y.max(0).mul(.1).add(.07));
    return {
      color:s.color.mul(pores.mul(.8).add(1).sub(stain).clamp(.58,1.34)).mul(float(1).sub(soak)),
      metalness:afterHours?uv().x.mul(lamp.oneMinus()):uv().x,
      roughness:uv().y.add(pores.mul(.19)).sub(soak).clamp(.24,.97)
    };
  });
  configureSnowMaterial(material,world.surfaceUniforms.surfaceSnow);
  return material;
}

export function createSiteDetails(world,{afterHours=false}={}){
  const folder=afterHours?'after-hours':'site-design';
  const loader=new GLTFLoader(),slots=new Map();
  let finish,lastX=Infinity,lastZ=Infinity,disposed=false;

  async function read(slot){
    const {id,controller}=slot;
    const response=await fetch('/assets/'+folder+'/'+id+'.glb.gz',{signal:controller.signal});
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
    if(id==='crosstown')model.userData.departureShader=true;
    model.material=finish??=countyFinish(world,afterHours);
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
      // Include the actual exposed fittings in the first pipeline pass
      // even at the uphill start (531 m from their surveyed origin).
      else if(d<(anchor.id==='crosstown'?560:510)**2&&!slots.has(anchor.id))attach(world.scene,anchor.id,anchor);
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

// The detail meshes share the existing site's transform and lifetime. A late
// arrival is aborted by the same eviction as its parent, including during
// preparation. Roadside anchors have no second model.
export function createIslandDetails(world){
  const base=createSiteDetails(world);
  const places=createSiteDetails(world,{afterHours:true});
  return {
    update:base.update,
    prepare(id,anchor){
      base.prepare(id,anchor);
      if(Object.hasOwn(AFTER_HOURS,id))places.prepare(id);
    },
    attach(root,id,anchor){
      const release=base.attach(root,id,anchor);
      if(!Object.hasOwn(AFTER_HOURS,id))return release;
      const drop=places.attach(root,id);
      return ()=>{drop();release();};
    },
    release(id){places.release(id);base.release(id);},
    async ready(){
      const [ids]=await Promise.all([base.ready(),places.ready()]);
      return ids;
    },
    dispose(){places.dispose();base.dispose();}
  };
}
