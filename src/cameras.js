import * as THREE from 'three';

/** First-person eye and stable, terrain-aware third-person chase camera. */
export function createDrivingCameras(camera,world,cockpit){
  let mode='cockpit',snap=true;
  const eye=cockpit.driverEye||new THREE.Vector3(-.2,1.1,.05);
  const offset=new THREE.Vector3(),desired=new THREE.Vector3(),target=new THREE.Vector3(),heading=new THREE.Vector3(),point=new THREE.Vector3();
  const followOffset=new THREE.Vector3(),followHeading=new THREE.Vector3(0,0,-1);let mountY=0,boom=1;
  const lookEuler=new THREE.Euler(0,0,0,'YXZ'),lookRotation=new THREE.Quaternion();
  function setMode(next){
    mode=next==='third-person'?'third-person':'cockpit';snap=true;
    camera.fov=mode==='cockpit'?70:58;camera.updateProjectionMatrix();
    cockpit.setViewMode?.(mode);
    return mode;
  }
  function update(dt,car,position,yaw,pitch){
    if(mode==='cockpit'){
      offset.copy(eye).applyQuaternion(car.quaternion);camera.position.copy(position).add(offset);
      lookEuler.set(pitch,yaw,0);lookRotation.setFromEuler(lookEuler);camera.quaternion.copy(car.quaternion).multiply(lookRotation);
    }else{
      heading.set(0,0,-1).applyQuaternion(car.quaternion);heading.y=0;heading.normalize();
      if(snap||dt<=0){followHeading.copy(heading);mountY=position.y;}else{followHeading.lerp(heading,1-Math.exp(-dt*6)).normalize();mountY=THREE.MathUtils.damp(mountY,position.y,5,dt);}
      const direction=Math.atan2(-followHeading.x,-followHeading.z)+yaw;
      const distance=6.6, height=THREE.MathUtils.clamp(2.8-pitch*4,1.7,5.4);
      offset.set(Math.sin(direction)*distance,height,Math.cos(direction)*distance);
      desired.copy(position).add(offset);
      target.copy(position).addScaledVector(followHeading,1.5);target.y=mountY+1.0;
      desired.y+=mountY-position.y;
      desired.y=Math.max(desired.y,world.heightAt(desired.x,desired.z)+1.1);
      const lots=world.nearbyLotsAt?.(position.z)||world.buildingLotsNear?.(position.z,32)||[];
      function obstructed(p){
        if(p.y<world.heightAt(p.x,p.z)+.45)return true;
        for(const lot of lots){
          const c=Math.cos(lot.angle),s=Math.sin(lot.angle),dx=p.x-lot.x,dz=p.z-lot.z;
          const x=c*dx-s*dz,z=s*dx+c*dz,y=p.y-lot.y;
          for(const box of lot.colliders){const h=box.halfExtents,b=box.center;if(Math.abs(x-b[0])<h[0]+.3&&Math.abs(y-b[1])<h[1]+.3&&Math.abs(z-b[2])<h[2]+.3)return true;}
        }
        return false;
      }
      // Pull forward rather than letting an orbiting camera pass through scenery.
      let safeBoom=1;
      for(let i=1;i<=10;i++){
        const t=i/10;point.lerpVectors(target,desired,t);
        if(obstructed(point)){safeBoom=Math.max(.20,(i-1)/10);break;}
      }
      boom=snap||dt<=0?safeBoom:safeBoom<boom?safeBoom:THREE.MathUtils.damp(boom,safeBoom,3,dt);
      desired.lerpVectors(target,desired,boom);
      offset.copy(desired).sub(position);
      if(snap||dt<=0)followOffset.copy(offset);else followOffset.lerp(offset,1-Math.exp(-dt*9));
      // Follow translation immediately; smooth only the mount/orbit relative to the car.
      camera.position.copy(position).add(followOffset);
      camera.position.y=desired.y; // Suspension bounce must not feed back through the relative offset filter.
      if(safeBoom<.99){camera.position.copy(desired);followOffset.copy(desired).sub(position);}
      camera.position.y=Math.max(camera.position.y,world.heightAt(camera.position.x,camera.position.z)+.6);
      camera.up.set(0,1,0);camera.lookAt(target);
    }
    snap=false;camera.updateMatrixWorld(true);
  }
  return {setMode,update,reset:()=>{snap=true;},get mode(){return mode;},get state(){return{mode,position:camera.position.toArray(),fov:camera.fov};}};
}
