import {MathUtils,Raycaster,Vector3} from 'three';

// Only streamed clones change. The underlying template and tripod remain
// fixed, so returning after a missed sightline cannot reveal an anomaly.
export function createDish({world,camera}){
  world.v7Relay=true;
  const ray=new Raycaster(),v=new Vector3(),ndc=new Vector3();
  let live,owners=[],next=0;
  function clear(){
    for(const part of owners){
      part.position.set(0,0,0);
      part.rotation.y=0;
    }
    owners=[];live=null;
  }
  function update(s,frame,facts){
    const t=s.elapsed;
    if(t<2100||t>=2160){if(live)clear();return;}
    const group=world.authoredSiteInstances?.get('relay_garden')?.group;
    if(live&&live!==group)clear();
    if(!group)return;
    let cue=s.effects.dish;
    if(!cue){
      if(t>2124||!facts.station||frame.transitioning||frame.unsafe||t<next)return;
      next=t+.35;
      group.updateWorldMatrix(true,true);
      camera.updateMatrixWorld();
      let nearest=Infinity;
      for(const part of group.children){
        const center=part.material?.userData?.dishCenter;
        if(!center)continue;
        v.fromArray(center).applyMatrix4(group.matrixWorld);
        v.y+=5;
        const d=v.distanceTo(camera.position);
        if(d>=nearest||d>195)continue;
        ndc.copy(v).project(camera);
        if(Math.abs(ndc.x)>.7||Math.abs(ndc.y)>.69||Math.abs(ndc.z)>=1)continue;
        ray.set(camera.position,v.sub(camera.position).normalize());ray.far=d+10;
        const first=ray.intersectObject(group,true)[0]?.object;
        if(first?.material?.userData?.dishCenter?.[0]!==center[0])continue;
        nearest=d;cue={at:t,center};
      }
      if(!cue)return;
      s.effects.dish=cue;
    }
    if(!Array.isArray(cue.center)||!cue.center.every(Number.isFinite)||cue.center.length!==3||
       !(cue.at>=2100&&cue.at<=2124))return;
    if(!live){
      owners=group.children.filter(m=>m.material?.userData?.dishCenter?.[0]===cue.center[0]);
      live=group;
    }
    const angle=MathUtils.smoothstep(t-cue.at,0,36)*Math.PI*2;
    const [x,,z]=cue.center;
    for(const part of owners){
      part.rotation.y=angle;
      part.position.set(x-x*Math.cos(angle)-z*Math.sin(angle),0,z-z*Math.cos(angle)+x*Math.sin(angle));
    }
  }
  return {update,dispose(){clear();delete world.v7Relay;}};
}
