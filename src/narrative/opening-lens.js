import {Euler,MathUtils,Quaternion,Vector3} from 'three';

// Independent marks in sedan coordinates. Cut between marks, never dolly
// through the glass, roof, driver or headrests. The live camera owns shot 6.
// Start, end, x, y, z, pitch, yaw, vertical FOV, drift (metres).
const drops = [10.45,13.78,-.17,1.185,-.26, -4, 6, 39, -.058];
const sedan = [13.78,23.42,-2.74,1.63,7.85, -5,-16, 38, -.56];
const pane  = [23.42,30.21,.17,1.16,.105, -10,88, 58, -.07];
const road  = [30.21,40.87,-.26,1.67,-2.41, -3, 0, 43, -1.16];
const {DEG2RAD,smootherstep,clamp}=MathUtils;

export function createOpeningLens(){
  const eye=new Vector3(),rotation=new Quaternion(),angles=new Euler(0,0,0,'YXZ');
  return (camera,car,t,replay)=>{
    if(t<drops[0]||t>=road[1])return;
    const mark=t<sedan[0]?drops:t<pane[0]?sedan:t<road[0]?pane:road;
    // Keep a replay in the collision-tested camera at unknown parking places.
    if(replay&&(mark===sedan||mark===road))return;
    const [from,to,x,y,z,pitch,yaw,fov,drift]=mark;
    const u=smootherstep(t,from,to);
    eye.set(x,y,z+drift*u).applyQuaternion(car.quaternion).add(car.position);
    rotation.setFromEuler(angles.set((pitch-(mark===pane?4*u:0))*DEG2RAD,(yaw+(mark===pane?9*u:0))*DEG2RAD,0));
    rotation.premultiply(car.quaternion);
    camera.position.copy(eye);
    camera.quaternion.copy(rotation);
    camera.near=.027;
    camera.fov=(fov-(mark===road?3.8*u:0))*clamp(1.45/camera.aspect,1,1.37);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
  };
}
