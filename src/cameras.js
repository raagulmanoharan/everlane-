import * as THREE from 'three';

// Look through the windscreen toward the next crest, while keeping the wheel
// in the lower frame. Mouse look still reveals the seated body and pedal box.
export const COCKPIT_VIEW=Object.freeze({fov:72,pitch:-.12});

/** First-person eye and stable, terrain-aware third-person chase camera. */
export function createDrivingCameras(camera,world,cockpit){
  let mode='cockpit',snap=true,initialized=false,transition=null,viewMode='cockpit';
  const eye=cockpit.driverEye||new THREE.Vector3(-.2,1.1,.05);
  const offset=new THREE.Vector3(),desired=new THREE.Vector3(),target=new THREE.Vector3(),heading=new THREE.Vector3(),point=new THREE.Vector3();
  const followOffset=new THREE.Vector3(),followHeading=new THREE.Vector3(0,0,-1);let mountY=0,boom=1,followGrade=0;
  const lookEuler=new THREE.Euler(0,0,0,'YXZ'),lookRotation=new THREE.Quaternion();
  const lastPosition=new THREE.Vector3(),lastRotation=new THREE.Quaternion(),inverseRotation=new THREE.Quaternion();
  const startPosition=new THREE.Vector3(),startRotation=new THREE.Quaternion(),destinationRotation=new THREE.Quaternion();
  // Camera springs read the simulated axle and speed. Yaw and grade still
  // come from the interpolated pose, so no steering is applied to the car.
  let pace=0,lead=0,load=0,lastSpeed=0,rest=0;
  let solidCache={key:null,boxes:[]};
  const insideBox=(p,x,y,z,h,angle=0)=>{
    const c=Math.cos(angle),s=Math.sin(angle),dx=p.x-x,dz=p.z-z;
    return Math.abs(c*dx-s*dz)<h[0]+.3&&Math.abs(p.y-y)<h[1]+.3&&Math.abs(s*dx+c*dz)<h[2]+.3;
  };
  function nearbySolids(position){
    const key=`${Math.floor(position.x/4)},${Math.floor(position.z/4)}:${world.streamRevision||0}`;
    if(solidCache.key!==key){
      const source=world.cameraCollidersNear?.(position,16)||world.placeCollidersNear?.(position.z,20)||[];
      const boxes=source.filter(b=>{
        const h=b.halfExtents,c=Math.cos(b.rotationY||0),s=Math.sin(b.rotationY||0);
        return h&&Math.abs(b.x-position.x)<16+Math.abs(c)*h[0]+Math.abs(s)*h[2]&&Math.abs(b.z-position.z)<16+Math.abs(s)*h[0]+Math.abs(c)*h[2];
      });
      solidCache={key,boxes};
    }
    return solidCache.boxes;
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
  function update(dt,car,position,yaw,pitch,speed=0,wheelAngle=0,motion=null){
    dt=Number.isFinite(dt)?Math.max(0,Math.min(dt,.1)):0;
    const {smoothstep,damp,clamp}=THREE.MathUtils;
    const velocity=Math.abs(speed);
    if(snap){pace=smoothstep(velocity,4,37);lead=load=0;lastSpeed=velocity;}
    else if(dt>0){
      const acceleration=clamp((velocity-lastSpeed)/dt,-10,6);
      lastSpeed=velocity;
      pace=damp(pace,smoothstep(velocity,4,37),3.1,dt);
      if(velocity<=4&&pace<.002)pace=0;
      const lateral=clamp(wheelAngle*velocity*velocity/2.8,-8,8);
      // Ease from axle preview into the actual travel vector during a drift.
      // Countersteer must not pull the camera away from the slide.
      const q=car.quaternion,side=motion?motion.x*(1-2*(q.y*q.y+q.z*q.z))+motion.z*2*(q.x*q.z-q.w*q.y):0;
      const slip=smoothstep(Math.abs(side),.9,4.2)*smoothstep(velocity,4,10);
      lead=damp(lead,lateral*.089*(1-slip)-clamp(side*.22,-1.05,1.05)*slip,5.3,dt);
      load=damp(load,acceleration,4.4,dt);
    }
    if(mode==='cockpit'){
      offset.copy(eye).applyQuaternion(car.quaternion);camera.position.copy(position).add(offset);
      lookEuler.set(pitch,yaw,0);lookRotation.setFromEuler(lookEuler);camera.quaternion.copy(car.quaternion).multiply(lookRotation);
    }else{
      heading.set(0,0,-1).applyQuaternion(car.quaternion);
      const grade=THREE.MathUtils.clamp(Math.atan2(heading.y,Math.hypot(heading.x,heading.z)),-.16,.16);
      heading.y=0;heading.normalize();
      if(snap){followHeading.copy(heading);mountY=position.y;followGrade=grade;}
      else if(dt>0){followHeading.lerp(heading,1-Math.exp(-dt*6)).normalize();mountY=THREE.MathUtils.damp(mountY,position.y,5,dt);followGrade=THREE.MathUtils.damp(followGrade,grade,2.5,dt);}
      // Rest just off the centreline, easing behind the axle as the car
      // rolls away. Give a manual orbit the full range of motion.
      const solids=nearbySolids(position);
      const parked=solids.length?0:1-smoothstep(velocity,.5,11);
      rest=snap?parked:damp(rest,parked,4,dt);
      const direction=Math.atan2(-followHeading.x,-followHeading.z)+yaw-.21*rest*(1-smoothstep(Math.abs(yaw),.05,.75));
      const distance=6.6+.82*pace+.023*load;
      const height=clamp(2.18-pitch*4+.23*pace-.015*load,1.7,5.4);
      // Follow the road's vertical attitude, not suspension chatter. The
      // bounded, damped chassis pitch also works on elevated roads and jumps;
      // no expensive terrain probes or route-specific camera overrides.
      const slope=Math.tan(followGrade)*Math.cos(yaw);
      offset.set(Math.sin(direction)*distance,height-slope*distance,Math.cos(direction)*distance);
      desired.copy(position).add(offset);
      target.copy(position).addScaledVector(followHeading,1.5);target.y=mountY+1.44+Math.tan(followGrade)*1.5;
      // Preview the turn at speed and respect a deliberate orbit.
      const look=lead*(1-smoothstep(Math.abs(yaw),.08,.9));
      target.x+=followHeading.z*look;target.z-=followHeading.x*look;
      desired.y+=mountY-position.y;
      desired.y=Math.max(desired.y,world.heightAt(desired.x,desired.z)+1.1);
      const lots=world.nearbyLotsAt?.(position.z)||world.buildingLotsNear?.(position.z,32)||[];
      function obstructed(p){
        if(p.y<world.heightAt(p.x,p.z)+.45)return true;
        if(world.cameraStructureObstructed?.(p,.3))return true;
        for(const b of solids)if(insideBox(p,b.x,b.y,b.z,b.halfExtents,b.rotationY))return true;
        for(const lot of lots){
          const c=Math.cos(lot.angle),s=Math.sin(lot.angle);
          for(const box of lot.colliders){const b=box.center;if(insideBox(p,lot.x+b[0]*c+b[2]*s,lot.y+b[1],lot.z-b[0]*s+b[2]*c,box.halfExtents,lot.angle+(box.rotationY||0)))return true;}
        }
        return false;
      }
      // Pull forward rather than letting an orbiting camera pass through scenery.
      let safeBoom=1;
      for(let i=1;i<=20;i++){
        const t=i/20;point.lerpVectors(target,desired,t);
        if(obstructed(point)){safeBoom=Math.max(.08,(i-1)/20);break;}
      }
      boom=snap||dt<=0?safeBoom:safeBoom<boom?safeBoom:THREE.MathUtils.damp(boom,safeBoom,3,dt);
      desired.lerpVectors(target,desired,boom);
      offset.copy(desired).sub(position);
      if(snap)followOffset.copy(offset);else followOffset.lerp(offset,1-Math.exp(-dt*9));
      // Follow translation immediately; smooth only the mount/orbit relative to the car.
      camera.position.copy(position).add(followOffset);
      camera.position.y=desired.y; // Suspension bounce must not feed back through the relative offset filter.
      if(safeBoom<.99){camera.position.copy(desired);followOffset.copy(desired).sub(position);}
      camera.position.y=Math.max(camera.position.y,world.heightAt(camera.position.x,camera.position.z)+.6);
      camera.up.set(0,1,0);camera.lookAt(target);
    }
    const destinationFov=mode==='cockpit'?COCKPIT_VIEW.fov:58+pace*5;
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
    if(camera.fov!==fov&&(transition||snap||Math.abs(camera.fov-fov)>.01||fov===58||fov===COCKPIT_VIEW.fov)){camera.fov=fov;camera.updateProjectionMatrix();}
    lastPosition.copy(position);lastRotation.copy(car.quaternion);initialized=true;
    snap=false;camera.updateMatrixWorld(true);
  }
  return {setMode,update,reset:()=>{snap=true;transition=null;solidCache.key=null;setViewMode(mode);},get mode(){return mode;},get transitioning(){return transition!==null;},get state(){return{mode,transitioning:transition!==null,position:camera.position.toArray(),fov:camera.fov};}};
}
