import {BufferGeometry,Mesh,MeshBasicMaterial,PlaneGeometry} from 'three';
import {createCourtReflection} from '../render/court-reflection.js';

// Zinc primitive in public/assets/headlands/north_observatory.glb.gz.
// tools/headlands/build.py writes the catwalk and drum first, then all 24
// gores, seams and shutter, then mast and wing. Share buffers and material
// with the streamed model. Never spin the service mast or the ladder.
const base=11456,mast=27152,end=28008;
function view(source,from,to){
  const g=new BufferGeometry();
  for(const [key,a] of Object.entries(source.geometry.attributes))g.setAttribute(key,a);
  g.setIndex(source.geometry.index);g.setDrawRange(3*from,3*(to-from));
  g.boundingSphere=source.geometry.boundingSphere;
  const mesh=new Mesh(g,source.material);
  mesh.receiveShadow=source.receiveShadow;mesh.castShadow=source.castShadow;
  source.parent.add(mesh);
  return mesh;
}

export function movableDome(group){
  const model=group?.getObjectByName('Blender / north_observatory');
  let source;
  model?.traverse(m=>{
    if(m.isMesh&&m.material?.name==='Pitted zinc and wrought iron')source=m;
  });
  if(!source||source.geometry.index?.count!==end*3||source.geometry.attributes.position.count!==56208)return null;
  const drum=view(source,0,base),gore=view(source,base,mast),wing=view(source,mast,end);
  source.visible=false;
  // A little cool spill between the lower shutter leaves. It never
  // illuminates the windows. The amber pane exists only in the water.
  const slit=new Mesh(new PlaneGeometry(.23,3.2),new MeshBasicMaterial({
    transparent:true,depthWrite:false,color:0xbbd1cf}));
  slit.position.set(-2.64,27.92,-27.88);slit.rotation.y=Math.PI;slit.rotation.x=.14;
  slit.name='North Meridian · shutter';gore.add(slit);
  return {
    update(angle,power){
      gore.rotation.y=angle;slit.visible=power>.001;slit.material.opacity=power*.68;
    },
    dispose(){
      source.visible=true;
      for(const m of [drum,gore,wing]){
        m.removeFromParent();
        // Buffer attributes and index remain owned by the streamed GLB.
        m.geometry.attributes={};m.geometry.setIndex(null);m.geometry.dispose();
      }
      slit.geometry.dispose();slit.material.dispose();
    },
  };
}

export function meridian({world,scene,sound},plan){
  let resident=null,drive=null,puddle=null,age=-1,seen=false,angle=0,lit=false;
  function releasePuddle(){
    if(!puddle)return;
    puddle.mesh.removeFromParent();
    puddle.mesh.geometry.dispose();puddle.mesh.material.dispose();
    puddle=null;
  }
  function update(frame,state,time,power){
    const {position,dt,daylight,wetness,places}=frame;
    const nearby=Math.abs(position.z-plan.z)<440&&Math.abs(position.x-plan.x)<440;
    const current=nearby&&world.authoredSiteInstances?.get(plan.id);
    if(resident!==current){
      drive?.dispose();drive=null;
      resident=current;
      if(current)drive=movableDome(current.group);
    }
    if(!state.variants.amber){age=-1;seen=false;}
    lit=false;
    if(!current){
      age=-1;seen=false;
      if(world.mobile)releasePuddle();
      else if(puddle)puddle.mesh.visible=false;
      return;
    }
    // At most half a degree per second, easing to a stop on each bearing.
    if(power>0)angle=Math.sin((state.elapsed??time)*.021)*.43;
    drive?.update(angle,power);
    const distance=Math.hypot(position.x-plan.x,position.z-plan.z);
    const wet=Math.min(1,Math.max(0,((wetness??0)-.32)/.41))*Math.min(1,Math.max(0,(185-distance)/50));
    if(wet>0&&!puddle){puddle=createCourtReflection(plan);scene.add(puddle.mesh);}
    if(!puddle)return;
    if(distance>145)seen=false;
    if(drive&&places.dome&&!seen&&!state.evidence?.sawAmber&&state.variants.amber&&power>.6&&wet>.01&&
       !frame.hazard&&!frame.transitioning&&!frame.unsafe&&!state.sequence&&!state.ride&&
       !(state.elapsed<state.quietUntil)){
      seen=true;age=0;
    }
    if(age>=0){
      if(age<4.9&&age+dt>=4.9&&wet>0&&places.dome)sound?.foley?.('drop',.48);
      age+=dt;
      if(!wet||age>6.1||power<.6||!drive)age=-1;
    }
    lit=age>=0;
    puddle.update(wet,daylight??.5,time,age);
  }
  return {update,
    get amberSurface(){return lit&&age>.45&&age<5.65?puddle.mesh:null;},
    get state(){return {moving:!!drive,angle,puddle:!!puddle?.mesh.visible,amber:lit};},
    dispose(){
      drive?.dispose();releasePuddle();
    }};
}
