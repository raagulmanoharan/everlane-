import {Vector3} from 'three';
import {homecomingClock,homecomingStory} from './homecoming.js';

// Far from the road the only work is the accumulated driving clock and
// two bounds checks. The approach, tunnel and character have separate lives.
export function installReach({route,storage,preview,canMeet,scene,world,cockpit,physics,audio,camera,params,onStop}){
  // Older atlas snapshots can still be opened by the road authoring tools.
  if(!route)return {ready(){},update(){},cover:()=>0,suspend(){},resume(){},cancel(){},boarding:false,riding:false};
  const timer=homecomingClock(storage,preview);
  let scenery=null,sceneryLoad=null,verge=null,bore=null,actor=null,loading=null;
  let glass=null,disposed=false,missedSide=false,error=null,remnant=null,lit=0;
  const {stop,man,east,west}=route,local=new Vector3(),forward=new Vector3();
  function failure(e){error=e.message;console.warn('West Reach:',e.message);}
  function prepareWorld(){
    return sceneryLoad??=Promise.all([import('./west-reach-scenery.js'),import('./homecoming-door.js')])
      .then(([kit,doors])=>{if(!disposed)scenery={...kit,...doors};}).catch(failure);
  }
  function prepareMan(){
    if(actor||!canMeet||!timer.eligible||error)return;
    return loading??=import('./homecoming-player.js').then(m=>m.castMan({scene,world,cockpit,route,audio,
      subtitlesOnly:params.get('speech')==='off'})).then(a=>{
        if(disposed)a.dispose();else actor=a;
      }).catch(failure).finally(()=>{loading=null;});
  }
  function release(){actor?.dispose();actor=null;physics.vehicle.setPassengerLoad(0);}
  function emit(e){
    if(e.type==='approach'){cockpit.caretaker.stowLog();onStop();}
    if(e.type==='weight')physics.vehicle.setPassengerLoad(70);
    if(e.type==='missed'||e.type==='gone'){
      if(e.type==='gone'&&actor?.loaded&&(preview||Math.random()<.32))remnant=actor.leave();
      release();return;
    }
    actor?.cue(e);
  }
  const story=homecomingStory(timer,emit);
  const near=(p,o,r)=>Math.abs(p.x-o.x)<r&&Math.abs(p.z-o.z)<r;
  function sites(position,outside){
    const layby=near(position,stop,verge?540:450);
    const mountain=near(position,west,bore?800:710)||near(position,east,bore?800:710);
    if(!scenery){
      if(layby||mountain)void prepareWorld();
      return;
    }
    if(layby&&!verge){verge=scenery.layby(world,route);scene.add(verge);}
    if(!layby&&verge){scenery.releaseReach(verge);verge=null;}
    if(mountain&&!bore){
      bore=scenery.westBore(world,route);scene.add(bore);
      glass=scenery.shadowGlass(cockpit.cabin);
    }
    if(!mountain&&bore){
      scenery.releaseReach(bore);bore=null;glass.dispose();glass=null;
    }
    if(glass)glass.update(lit,outside);
  }
  async function ready(p){
    if(!near(p,stop,450)&&!near(p,east,750)&&!near(p,west,750))return;
    await Promise.all([prepareWorld(),near(p,stop,450)?prepareMan():null]);
    sites(p,false);
    // Pre-warm the review pose under the existing loading screen.
    if(preview&&actor&&story.phase==='alone'&&near(p,stop,90)){
      story.tick(0,{enabled:true,grounded:false,ready:true,approach:true});
      actor.update(0,story,Math.hypot(p.x-man.x,p.z-man.z),physics.drivetrain.handling);
    }
  }
  function update(dt,p,speed,outside,enabled){
    sites(p,outside);
    if(!canMeet||!enabled||disposed||story.phase==='gone')return;
    const free=story.phase==='alone',grounded=physics.vehicle.hasGroundContact();
    if(free){
      if(!timer.eligible||!near(p,stop,425)){
        if(grounded)timer.drive(dt,speed);
        missedSide=false;
        if(actor)release();
        return;
      }
      if(!actor){void prepareMan();return;}
    }
    const waiting=story.phase==='waiting',ride=story.phase==='riding';
    const dx=man.x-p.x,dz=man.z-p.z,distance=Math.hypot(dx,dz);
    const ahead=dx*stop.tx+dz*stop.tz;
    const along=dx*stop.tz-dz*stop.tx;
    const cabin=cockpit.cabin;
    cabin.updateWorldMatrix(true,false);
    forward.set(0,0,-1).applyQuaternion(cabin.quaternion);
    const heading=forward.x*stop.tx+forward.z*stop.tz;
    const approach=distance<180&&heading>.52&&ahead>0&&Math.abs(p.y-stop.y)<20;
    // If a very slow download finishes within the player's sightline,
    // hold off this pass instead of materializing a figure in the headlights.
    if(free&&distance<90&&!preview)missedSide=true;
    local.set(man.x,p.y,man.z);cabin.worldToLocal(local);
    const beside=waiting&&heading>.90&&Math.abs(local.z)<6.2&&local.x< -1.79&&
      local.x> -4.63&&along>=1.77&&along<4.82&&Math.abs(p.y-stop.y)<1.35;
    const walk=beside&&Math.abs(speed)<.42?actor.prepareWalk():0;
    const hidden=ride&&(outside?lit>.94:!actor.inView(camera));
    story.tick(dt,{enabled,ready:!!actor,grounded,speed,approach:preview?distance<170:approach&&!missedSide,
      beside,walk,distance,passed:ahead< -58&&distance>66,cover:lit,hidden,
      speaking:actor?.sound.speaking,bending:Math.abs(physics.drivetrain.handling?.steer||0)>.06});
    actor?.update(dt,story,distance,physics.drivetrain.handling);
  }
  function close(){
    disposed=true;timer.save();release();
    scenery?.releaseReach(verge);scenery?.releaseReach(bore);glass?.dispose();
    if(remnant){remnant.removeFromParent();remnant.geometry.dispose();remnant.material.map.dispose();remnant.material.dispose();}
  }
  window.addEventListener('pagehide',e=>{if(!e.persisted)close();else timer.save();});
  return {ready,update,
    cover(p){lit=route.coverage(p);return lit;},
    get boarding(){return story.boarding;},
    get riding(){return story.phase==='riding';},
    suspend(){timer.save();actor?.sound.hide(true);},
    resume(){actor?.sound.hide(false);},
    cancel(){story.cancel();},
    get state(){return {...story.state,figure:actor?.state,cover:lit,layby:!!verge,tunnel:!!bore,evidence:!!remnant,error};}
  };
}
