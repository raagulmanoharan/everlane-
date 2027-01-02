import * as THREE from 'three';
import {easing} from 'maath';
import {createBoreClip} from './west-reach-camera.js';

// Look through the windscreen toward the next crest, while keeping the wheel
// in the lower frame. Mouse look still reveals the seated body and pedal box.
export const COCKPIT_VIEW=Object.freeze({fov:76,pitch:-.248});

// Swept near plane against a box in its local axes. Return a fraction of
// the boom, including room for the camera at wide aspect ratios.
function clipBoom(a,b,box,end){
  const {x,y,z,c,s,h}=box;
  const dx=a.x-x,dz=a.z-z,vx=b.x-a.x,vz=b.z-a.z;
  let start=0,stop=end;
  for(let axis=0;axis<3;axis++){
    const origin=axis===0?c*dx-s*dz:axis===1?a.y-y:s*dx+c*dz;
    const delta=axis===0?c*vx-s*vz:axis===1?b.y-a.y:s*vx+c*vz;
    const extent=h[axis]+.3;
    if(Math.abs(delta)<1e-7){
      if(Math.abs(origin)>extent)return end;
    }else{
      const lo=(-extent-origin)/delta,hi=(extent-origin)/delta;
      start=Math.max(start,Math.min(lo,hi));stop=Math.min(stop,Math.max(lo,hi));
      if(stop<start)return end;
    }
  }
  return Math.max(0,start-.005);
}

/** First-person eye and stable, terrain-aware third-person chase camera. */
export function createDrivingCameras(camera,world,cockpit,reducedMotion=null){
  let mode='cockpit',snap=true,initialized=false,transition=null,viewMode='cockpit';
  // Desktop compatibility mode can share the phone's render budget.
  const phone=world.mobile&&globalThis.document?.documentElement?.dataset.device!=='desktop';
  const eye=cockpit.driverEye||new THREE.Vector3(-.2,1.1,.05);
  const clipBore=createBoreClip(world.county);
  const offset=new THREE.Vector3(),desired=new THREE.Vector3(),target=new THREE.Vector3(),heading=new THREE.Vector3(),point=new THREE.Vector3();
  const followHeading=new THREE.Vector3(0,0,-1);
  let mountY=0,boom=1,followGrade=0,tracking;
  const lookEuler=new THREE.Euler(0,0,0,'YXZ'),lookRotation=new THREE.Quaternion();
  const lastPosition=new THREE.Vector3(),lastRotation=new THREE.Quaternion(),inverseRotation=new THREE.Quaternion();
  const startPosition=new THREE.Vector3(),startRotation=new THREE.Quaternion(),destinationRotation=new THREE.Quaternion();
  let pace=0,lead=0;
  const bodyAngles=new THREE.Euler(0,0,0,'YXZ'),eyeAngles=new THREE.Euler(0,0,0,'YXZ');
  // Keep an extra cell of reach so lateral movement within a cached cell
  // cannot lose a facade, tree trunk or sign near the end of the boom.
  let solidCache={key:null,boxes:[]};
  function nearbySolids(position){
    const key=Math.floor(position.x/5)+','+Math.floor(position.z/5)+':'+(world.streamRevision||0);
    if(solidCache.key===key)return solidCache.boxes;
    const boxes=[];
    function add(x,y,z,h,angle=0){
      if(!h)return;
      const c=Math.cos(angle),s=Math.sin(angle);
      if(Math.abs(x-position.x)>15+Math.abs(c)*h[0]+Math.abs(s)*h[2]||
         Math.abs(z-position.z)>15+Math.abs(s)*h[0]+Math.abs(c)*h[2])return;
      boxes.push({x,y,z,h,c,s});
    }
    const {x,z}=position;
    const source=world.cameraCollidersNear?.(position,16)||world.placeCollidersNear?.(z,20)||[];
    for(const b of source)add(b.x,b.y,b.z,b.halfExtents,b.rotationY);
    const district=world.county?.districts;
    for(const b of district?.barriersNear?.(x,z,20)||[])add(b.x,b.y,b.z,b.halfExtents,b.rotationY);
    const lots=world.nearbyLotsAt?.(z)||world.buildingLotsNear?.(z,32,x)||[];
    // nearbyLotsAt intentionally excludes the county. Query its 2D index too.
    for(const list of [lots,district?.within?.(x,z,25)||[]])for(const lot of list){
      const angle=lot.angle||0,c=Math.cos(angle),s=Math.sin(angle);
      for(const box of lot.colliders||[]){
        const [u,v,w]=box.center;
        add(lot.x+c*u+s*w,lot.y+v,lot.z-s*u+c*w,box.halfExtents,angle+(box.rotationY||0));
      }
    }
    for(const t of world.vegetation?.trees||[]){
      if(Math.abs(t.wx-x)>16||Math.abs(t.wz-z)>16)continue;
      const r=THREE.MathUtils.clamp((t.scale||1)*.22,.12,.5);
      add(t.wx,t.y+2.5,t.wz,[r,2.5,r]);
    }
    solidCache={key,boxes};return boxes;
  }
  function setViewMode(next){if(next!==viewMode){viewMode=next;cockpit.setViewMode?.(next);}}
  function setMode(next,{immediate=false}={}){
    next=next==='third-person'?'third-person':'cockpit';
    if(next===mode&&!immediate)return mode;
    // Capture the displayed pose, including a partially completed switch. Keep
    // it relative to the vehicle so driving never leaves the camera behind.
    inverseRotation.copy(lastRotation).invert();
    transition=initialized&&!immediate?{
      elapsed:0,offset:camera.position.clone().sub(lastPosition).applyQuaternion(inverseRotation),
      rotation:inverseRotation.clone().multiply(camera.quaternion),fov:camera.fov
    }:null;
    mode=next;snap=true;
    // Mirrors only render at the driver's eye, never during the flight through
    // the cabin. Re-enable them once the cockpit camera has arrived.
    setViewMode(transition?'third-person':mode);
    return mode;
  }
  function update(dt,car,position,yaw,pitch,speed=0,wheelAngle=0,motion=null,loads=null){
    dt=Number.isFinite(dt)?Math.max(0,Math.min(dt,.1)):0;
    const {smoothstep,damp,clamp}=THREE.MathUtils;
    const velocity=Math.abs(speed);
    if(snap){
      pace=smoothstep(velocity,4,37);lead=0;
      // Each cut gets fresh springs, including a reset during a spin.
      tracking={yaw:0,orbit:yaw,fore:0,side:0};
    }
    else if(dt>0){
      pace=damp(pace,smoothstep(velocity,4,37),3.1,dt);
      if(velocity<=4&&pace<.002)pace=0;
      const lateral=clamp(wheelAngle*velocity*velocity/2.8,-8,8);
      // Ease from axle preview into the actual travel vector during a drift.
      // Countersteer must not pull the camera away from the slide.
      const q=car.quaternion,side=motion?motion.x*(1-2*(q.y*q.y+q.z*q.z))+motion.z*2*(q.x*q.z-q.w*q.y):0;
      const slip=smoothstep(Math.abs(side),.9,4.2)*smoothstep(velocity,4,10);
      lead=damp(lead,lateral*.022*(1-slip)-clamp(side*.06,-.3,.3)*slip,3.8,dt);
    }
    if(mode==='cockpit'){
      // Seated travel is driven by acceleration measured at the Jolt fixed
      // step. A parked steering wheel, free fall or a cut generates no kick.
      const planted=loads?.groundedWheels>=2 && velocity>.25;
      if(!snap && dt>0){
        easing.damp(tracking,'fore',planted?loads.forwardG:0,.145,dt);
        easing.damp(tracking,'side',planted?loads.rightG:0,.16,dt);
      }
      const fore=tracking.fore,side=tracking.side;
      offset.copy(eye);
      // Lean over the collar on a deliberate downward look, following the
      // gaze toward either shoulder. Keep the normal driving eye and FOV.
      const glance=smoothstep(Math.abs(yaw),.35,1.5),down=smoothstep(-pitch,.28,1.08);
      const lateral=Math.sin(yaw),lean=.145+.055*lateral*lateral;
      const shoulder=Math.sign(yaw)*glance*(.072+.065*smoothstep(-pitch,.21,.69));
      offset.x-=side*.018+THREE.MathUtils.lerp(shoulder,lean*lateral,down);
      offset.z-=THREE.MathUtils.lerp(.092*glance,Math.max(.092*glance,lean*Math.cos(yaw)),down);
      offset.z+=fore*(fore<0?.035:.027);
      offset.applyQuaternion(car.quaternion);
      camera.position.copy(position).add(offset);
      // The eye stays seated. Only high-frequency body pitch and roll are
      // isolated from the view. Heading and deliberate head motion are direct.
      bodyAngles.setFromQuaternion(car.quaternion,'YXZ');
      if(snap)eyeAngles.copy(bodyAngles);
      else{
        eyeAngles.x=damp(eyeAngles.x,bodyAngles.x,5,dt);
        eyeAngles.z=damp(eyeAngles.z,bodyAngles.z,3.8,dt);
        eyeAngles.y=bodyAngles.y;
      }
      lookEuler.set(pitch+fore*(fore<0?.021:.014),yaw,side*.012);lookRotation.setFromEuler(lookEuler);
      camera.quaternion.setFromEuler(eyeAngles).multiply(lookRotation);
    }else{
      heading.set(0,0,-1).applyQuaternion(car.quaternion);
      const grade=THREE.MathUtils.clamp(Math.atan2(heading.y,Math.hypot(heading.x,heading.z)),-.16,.16);
      heading.y=0;heading.normalize();
      // Follow the velocity through a slide without orbiting to the front
      // when reversing. A single angular spring preserves the orbit radius
      // through a spin, including a 180 degree heading change.
      const bearing=Math.atan2(-heading.x,-heading.z);
      if(snap){tracking.yaw=bearing;mountY=position.y;followGrade=grade;}
      else if(dt>0){
        const forward=motion?motion.x*heading.x+motion.z*heading.z:0;
        const side=motion?motion.z*heading.x-motion.x*heading.z:0;
        const drift=clamp(Math.atan2(side,Math.max(4,forward)),-.72,.72)*smoothstep(forward,2,9);
        easing.dampAngle(tracking,'yaw',bearing-.52*drift,.18+.045*pace,dt,4.5,undefined,.00001);
        easing.dampAngle(tracking,'orbit',yaw,.082,dt,Infinity,undefined,.00001);
        mountY=damp(mountY,position.y,5,dt);
        followGrade=damp(followGrade,grade,2.5,dt);
      }
      followHeading.set(-Math.sin(tracking.yaw),0,-Math.cos(tracking.yaw));
      const direction=tracking.yaw+tracking.orbit;
      // Clear the roof on small screens. Ease back slightly to preserve
      // the sedan's size, and release the lift on a deliberate orbit.
      const lift=phone ? 1-smoothstep(Math.abs(tracking.orbit),.08,.9) : 0;
      // Pull the boom in as the field widens. Keep the car large while
      // bringing the shoulder and fast-moving foreground into view.
      const distance=6.00-(reducedMotion?.matches ? .10 : .10+.30*pace)*pace+.14*lift;
      const height=clamp(1.94-pitch*4+.22*lift,1.52,5.4);
      // Follow the road's vertical attitude, not suspension chatter. The
      // bounded, damped chassis pitch also works on elevated roads and jumps;
      // no expensive terrain probes or route-specific camera overrides.
      const slope=Math.tan(followGrade)*Math.cos(tracking.orbit);
      offset.set(Math.sin(direction)*distance,height-slope*distance,Math.cos(direction)*distance);
      desired.copy(position).add(offset);
      target.copy(position).addScaledVector(followHeading,1.5);target.y=mountY+1.36+.28*lift+Math.tan(followGrade)*1.5;
      // Preview the turn at speed and respect a deliberate orbit.
      const look=lead*(1-smoothstep(Math.abs(yaw),.08,.9));
      target.x+=followHeading.z*look;target.z-=followHeading.x*look;
      desired.y+=mountY-position.y;
      const floor=world.heightAt(desired.x,desired.z);
      desired.y=Math.max(desired.y,floor+1.1);
      // Resolve against the *displayed* orbit. Testing before damping lets
      // the interpolated boom pass through a wall even when both ends are clear.
      let safe=1;
      // The aim point sits ahead of the roof. Protect the view to the
      // centre of the car as well during a sideways orbit.
      point.set(position.x,target.y,position.z);
      for(const box of nearbySolids(position)){
        safe=clipBoom(target,desired,box,safe);
        safe=clipBoom(point,desired,box,safe);
      }
      if(clipBore){
        safe=clipBore(target,desired,safe);
        safe=clipBore(point,desired,safe);
      }
      for(let i=1;i<=20&&i/20<=safe;i++){
        point.lerpVectors(target,desired,i/20);
        if((i<20&&point.y<world.heightAt(point.x,point.z)+.45)||world.cameraStructureObstructed?.(point,.3)){
          safe=(i-1)/20;break;
        }
      }
      boom=snap||safe<boom?safe:damp(boom,safe,3,dt);
      camera.position.lerpVectors(target,desired,Math.max(.001,boom));
      // At full extension the endpoint already has 1.1 m of clearance.
      if(boom<1)camera.position.y=Math.max(camera.position.y,world.heightAt(camera.position.x,camera.position.z)+.6);
      camera.up.set(0,1,0);camera.lookAt(target);
    }
    const destinationFov=mode==='cockpit'?COCKPIT_VIEW.fov:58+pace*(reducedMotion?.matches?1.25:6);
    let fov=destinationFov;
    if(transition){
      transition.elapsed+=dt;
      const t=Math.min(1,transition.elapsed/.55),blend=t*t*(3-2*t);
      startPosition.copy(transition.offset).applyQuaternion(car.quaternion).add(position);
      startRotation.copy(car.quaternion).multiply(transition.rotation);
      destinationRotation.copy(camera.quaternion);
      camera.position.lerpVectors(startPosition,camera.position,blend);
      camera.quaternion.slerpQuaternions(startRotation,destinationRotation,blend);
      fov=THREE.MathUtils.lerp(transition.fov,destinationFov,blend);
      if(t>=1){transition=null;setViewMode(mode);}
    }
    // 32-bit forward depth: moving the chase near clip out by 6x keeps
    // coplanar-looking road details distinct on approaches. Inside a tight
    // obstruction or during a camera cut, preserve near cabin geometry.
    const near=transition ? .045 : mode==='cockpit' ? .095 : boom<.45 ? .075 : .28;
    const nearChanged=near!==camera.near;camera.near=near;
    if(nearChanged||camera.fov!==fov&&(transition||snap||Math.abs(camera.fov-fov)>.01||fov===58||fov===COCKPIT_VIEW.fov)){camera.fov=fov;camera.updateProjectionMatrix();}
    lastPosition.copy(position);lastRotation.copy(car.quaternion);initialized=true;
    snap=false;camera.updateMatrixWorld(true);
  }
  return {setMode,update,reset:()=>{snap=true;transition=null;solidCache.key=null;setViewMode(mode);},get mode(){return mode;},get transitioning(){return transition!==null;},get state(){return{mode,transitioning:transition!==null,position:camera.position.toArray(),fov:camera.fov};}};
}
