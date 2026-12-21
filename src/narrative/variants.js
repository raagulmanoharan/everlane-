import {AdditiveBlending,MathUtils,Mesh,PlaneGeometry,Vector3} from 'three';
import {MeshBasicNodeMaterial} from 'three/webgpu';
import {float,length,positionWorld,smoothstep,texture,uniform,uv,vec2} from 'three/tsl';
import {coastDistance,coastX} from '../county-coast.js';
import {sitePoint} from '../authored-sites.js';
import {restoration,courtWindows} from './restorations.js';
import {screening,summer} from './recollections.js';
import {meridian} from './meridian.js';
import {sourceStage} from './director.js';
import {createPresentation} from './presentation.js';

const {smoothstep:ease}=MathUtils;
const distance=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);

// Longitudinal offset relative to the recorded direction, then distance
// offshore. Tested against the different cuts and bluff heights along the
// approach. Some westward views only clear the headland at the bay itself.
const seaPatches={
  greywater:[105,162],soundings:[-40,250],'west-point':[55,65],afterglow:[-180,280],
  'upper-reach':[55,65],gannet:[0,65],'stone-cut':[-85,145],'long-shore':[-40,145],
  'south-bluff':[-215,202],'salt-marsh':[90,65],cairn:[130,105],narrows:[90,65],
  'sound-return':[-85,145],
};

// A short break in the clouds on the way back. The shared water normal
// field picks out wavelets. No light source, second sky, readback or pass.
function makeLight(world,site){
  const sea=coastDistance(site.x,site.z)<360;
  const [along,offshore]=seaPatches[site.id]??[68,116];
  const geometry=new PlaneGeometry(sea?Math.min(186,offshore*1.62):3.2,sea?116:16,2,14).rotateX(-Math.PI/2);
  const p=geometry.attributes.position;
  const z=site.z-(sea?site.direction*along:0),x=sea?coastX(z)-offshore:site.x;
  const c=Math.cos(site.heading),s=Math.sin(site.heading);
  for(let i=0;i<p.count;i++){
    const u=p.getX(i),v=p.getZ(i);
    if(sea)p.setX(i,u+coastX(z+v)-coastX(z));
    else{
      const a=x+(u+1.8)*c+v*s,b=z-(u+1.8)*s+v*c;
      p.setXYZ(i,a-x,world.groundHeightAt(a,b)+.045,b-z);
    }
  }
  const material=new MeshBasicNodeMaterial({color:0xfff2d8,transparent:true,depthWrite:false,blending:AdditiveBlending});
  const age=uniform(0),amount=uniform(0);
  const rim=float(1).sub(smoothstep(.05,.5,length(uv().sub(.5))));
  const ripple=world.waterUniforms?.waterRipple?.value;
  const slope=ripple?texture(ripple,positionWorld.xz.mul(.035).add(vec2(age.mul(.014),0))).r:float(.57);
  material.opacityNode=amount.mul(rim).mul(smoothstep(.44,.68,slope).mul(.86).add(.14));
  const mesh=new Mesh(geometry,material);
  mesh.name='Greywater · light between showers';
  mesh.position.set(x,sea?.035:0,z);
  return {mesh,update(time,strength){age.value=time;amount.value=strength;mesh.visible=strength>.001;},
    dispose(){mesh.removeFromParent();geometry.dispose();material.dispose();}};
}

// Only hand-painted names. Route signs, numbers and safety markings have
// separate materials and never participate. Restore the exact prior state.
function signWriting(world){
  const originals=new Map();
  let last=0;
  return amount=>{
    if(amount===last)return;
    last=amount;
    if(amount>0&&!originals.size){
      const kit=world.buildingKit;
      if(!kit)return;
      for(const m of [kit.villageSign,kit.hallSign,kit.townCivic,...kit.townSigns||[]]){
        if(!m)continue;
        originals.set(m,{transparent:m.transparent,opacity:m.opacity});
        m.transparent=true;m.needsUpdate=true;
      }
    }
    for(const [m,base] of originals){
      m.opacity=base.opacity*(1-amount);
      if(!amount){m.transparent=base.transparent;m.needsUpdate=true;}
    }
    if(!amount)originals.clear();
  };
}

// A single bounded instance of each restored building. Never dim materials
// in the shared county kit. The temporary copies are local to this lot.
function lot({world,scene,camera,qa},point,shop){
  const look=new Vector3();
  let item=null,wait=false;
  const copies=new Map();
  function fade(strength){
    if(strength<1&&strength>0&&!copies.size){
      for(const part of item.mesh.children){
        copies.set(part,part.material);
        part.material=part.material.clone();
        part.material.transparent=true;
      }
    }
    if(strength===0||strength===1){
      for(const [part,material] of copies){
        part.material.dispose();part.material=material;
      }
      copies.clear();
    }else for(const part of copies.keys())part.material.opacity=strength;
  }
  function release(){
    if(item){fade(1);item.dispose();item=null;}
  }
  return {
    update(position,present,strength){
      if(!point)return;
      const range=Math.max(Math.abs(position.x-point.x),Math.abs(position.z-point.z));
      const near=present&&range<470;
      // The first change is armed beyond the lot. Orbiting back toward
      // a receding building must not reveal the instant of restoration.
      if(!present)wait=true;
      if(present&&wait){
        if(near&&!qa&&camera?.getWorldDirection){
          camera.getWorldDirection(look);
          const dx=point.x-position.x,dz=point.z-position.z;
          if(dx*look.x+dz*look.z>-.18*Math.hypot(dx,dz))return;
        }
        wait=false;
      }
      if(!near){
        // Keep a margin outside each visible area so turning around on its
        // edge doesn't continually rebuild the same scene. Story flags live
        // in the save, never on a resident mesh.
        if(world.mobile&&(!present||range>590))release();
        else if(item){item.mesh.visible=false;if(copies.size)fade(1);}
        return;
      }
      if(!item){item=restoration(world,point,shop);scene.add(item.mesh);}
      item.mesh.visible=strength>.001;
      fade(strength);
    },
    get visible(){return !!item?.mesh.visible;},
    // The fascia and red timber are the recognisable parts of the lots.
    get facade(){return !item?.mesh.visible?null:shop?item.mesh.children.at(-1):
      item.mesh.children.find(m=>m.material.vertexColors);},
    dispose:release,
  };
}

export function createVariants(options){
  const {world,scene,places,sound,flags={},knowledge}=options;
  const presentation=createPresentation(options.camera);
  const planner=world.authored(),screen=planner.plan('orchard_screen');
  const baths=planner.plan('blue_hour_lido'),court=planner.plan('departure_court');
  const summit=meridian(options,planner.plan('north_observatory'));
  const bakery=lot(options,{...sitePoint(screen,-46,-94),yaw:screen.angle},true);
  const house=lot(options,places.house,false),writing=signWriting(world);
  let time=0,turnout=null,light=null,left=false,disabled=false,since=null;
  let furnishing=null,curtain=null,projector=null,reflection=null,crackled=false,flashed=false,swam=false;
  let film=-1,pool=-1,latestRoad=null,tryFilmAt=0;

  function photo(position,daylight,remembered,brightness){
    if(turnout!==remembered){
      light?.dispose();light=null;
      turnout=remembered;since=null;
      left=!!turnout&&(time===0||distance(position,turnout)>340);
    }
    if(!turnout)return;
    const range=distance(position,turnout);
    if(range>340){left=true;since=null;}
    if(world.mobile&&light&&range>400){light.dispose();light=null;}
    if(left&&range<265){
      if(!light){light=makeLight(world,turnout);scene.add(light.mesh);}
      if(range<165)since??=time;
      light.update(time,(1-ease(range,60,240))*(1-ease(time-(since??time),35,55))*daylight*.39*brightness);
    }else if(light)light.mesh.visible=false;
  }

  function echo(frame,state,power,stage,witness){
    const {places:here,dt}=frame,v=state.variants;
    if(here.road&&here.road!==latestRoad&&world.county.roads.has(here.road))latestRoad=here.road;
    if(!v.pool){swam=false;pool=-1;}
    if(!v.projection){flashed=false;film=-1;}
    if(!here.cinema){crackled=false;flashed=false;}
    const fromBaths=distance(frame.position,baths);
    if(fromBaths>170)swam=false;
    if(!here.cinema||power<.01)film=-1;
    if(pool>=0&&(power<.01||fromBaths>145))pool=-1;
    if(world.mobile&&reflection&&fromBaths>220){reflection.dispose();reflection=null;}
    if(frame.hazard||frame.transitioning||frame.unsafe||state.sequence||state.ride) {
      if(film>=0)film=-1;
      if(pool>=0)pool=-1;
    }else if(stage&&power>.7&&!(state.elapsed<state.quietUntil)){
      if(stage===2&&here.screenFacing&&v.projection&&!state.evidence?.sawFilm&&!flashed&&time>=tryFilmAt){
        // A retired road or unavailable canvas is retryable, not a screening.
        tryFilmAt=time+2;
        const roads=state.memories?.roads||[],latest=roads.find(r=>r.road===latestRoad);
        projector=screening(world.county,screen,latest?[...roads,latest]:roads);
        if(projector){scene.add(projector.mesh);film=0;flashed=true;}
      }
      if(here.screenFacing&&!crackled&&!state.evidence?.heardScreen&&state.evidence?.leftCinema){
        crackled=true;
        if(sound?.foley?.('crackle',.38))witness?.('heardScreen');
      }
      if(here.baths&&v.pool&&!state.evidence?.sawPool&&!swam){
        if(!reflection){reflection=summer(baths);scene.add(reflection.mesh);}
        if(!state.evidence?.heardStroke&&sound?.foley?.('stroke',.54))witness?.('heardStroke');
        pool=0;swam=true;
      }
    }
    if(pool>=0){
      pool+=dt;
      const amount=ease(pool,0,.86)*(1-ease(pool,3.4,4.65));
      reflection.update(pool,amount*.69*power);
      if(pool>=4.65)pool=-1;
    }else if(reflection)reflection.mesh.visible=false;
    if(film>=0){
      film+=dt;
      const amount=ease(film,.62,1.55)*(1-ease(film,4.8,5.9));
      projector.update(film,amount*.75*power);
      if(film>=5.9)film=-1;
    }
    if(film<0&&projector){projector.dispose();projector=null;}
  }

  function update(frame,state,witness){
    if(disabled||flags.narrative===false||flags.variants===false)return;
    const {position,dt,places:here}=frame,v=state.variants;
    const decline=flags.ending===false?0:state.decline??0;
    const silent=state.reversed||state.phase==='disconnection';
    const power=silent?0:1-ease(decline,.94,1);
    const stage=knowledge?sourceStage(state):2;
    const reception=stage===2?power:stage===1?power*.48:0;
    const detail=1-ease(decline,.33,.67);
    sound?.setSignal?.(reception*(here.signal??0));
    writing(ease(decline,0,.36));
    photo(position,frame.daylight??.65,places.site(v.turnout),detail);
    house.update(position,v.house,detail);
    bakery.update(position,v.bakery,detail);
    const fromCourt=Math.max(Math.abs(position.x-court.x),Math.abs(position.z-court.z));
    if(fromCourt<620){
      if(!curtain){
        furnishing??=courtWindows(world,court);
        const batch=furnishing.next();
        if(batch.done){
          furnishing=null;
          curtain=batch.value;
          if(curtain)scene.add(curtain.mesh);
        }
      }
      if(curtain){
        const thinning=state.evidence?.inconsistent?ease(state.elapsed,31*60,88*60):0;
        curtain.mesh.material.opacity=.72*detail*(state.reversed?1:1-thinning);
        curtain.mesh.visible=curtain.mesh.material.opacity>.001;
      }
    }else if(world.mobile&&fromCourt>760){
      furnishing?.return();furnishing=null;
      curtain?.dispose();curtain=null;
    }else if(curtain)curtain.mesh.visible=false;
    summit.update(frame,state,time,reception);
    echo(frame,state,power,stage,witness);
    const e=state.evidence;
    let subject,change;
    if(stage&&e&&!frame.hazard&&!frame.unsafe&&!frame.transitioning&&!state.sequence&&!state.ride&&
       !(state.elapsed<state.quietUntil)&&!silent&&state.phase!=='deterioration'){
      if(!e.sawPool&&pool>.35&&pool<4.25&&here.baths){
        subject=reflection.mesh;change='sawPool';
      }else if(!e.sawFilm&&film>1&&film<5.45&&here.screenFacing&&projector?.mesh.material.map){
        subject=projector.mesh;change='sawFilm';
      }else if(!e.sawAmber&&here.dome){
        subject=summit.amberSurface;change='sawAmber';
      }else if(!e.foundBakery&&here.bakeryFacing){
        subject=bakery.facade;change='foundBakery';
      }else if(!e.foundHouse&&here.houseFacing){
        subject=house.facade;change='foundHouse';
      }
    }
    presentation.observe(subject,change,dt,witness);
    time+=dt;
  }
  return {update,interrupt:presentation.interrupt,get state(){
    return {turnout:turnout?.id,light:!!light?.mesh.visible,
      bakery:bakery.visible,house:house.visible,court:curtain?.mesh.visible?curtain.mesh.material.opacity:0,
      pool,film,route:projector?.road,...summit.state};
  },dispose(){
    if(disabled)return;
    disabled=true;presentation.interrupt();writing(0);furnishing?.return();sound?.setSignal?.(0);
    for(const obj of [light,house,bakery,curtain,summit,projector,reflection])obj?.dispose();
  }};
}
