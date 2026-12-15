import {abs,dot,max,min,smoothstep,vec2,vec4} from 'three/tsl';
import {live} from './surface-nodes.js';

// Local right and longitudinal axes follow the interpolated sedan, independent
// of the camera, streaming grid and road direction. Keep roots on the ground.
export const footprint=Object.freeze({halfWidth:.98,halfLength:2.30,shoulder:.56});
export function setVehicleRight(out,{x,y,z,w}){
  out.set(1-2*(y*y+z*z),2*(x*z-w*y));
  if(out.lengthSq()>.001)out.normalize();
  else out.set(1,0);
}
export function pressPlant(p,frame,root,uniforms){
  if(!uniforms?.vegRight)return;
  const car=live(uniforms.vegVehicle,'vec3'),right=live(uniforms.vegRight,'vec2');
  const distance=point=>{
    const delta=point.xz.sub(car.xz);
    return max(abs(dot(delta,right)).sub(footprint.halfWidth),
      abs(dot(delta,vec2(right.y.negate(),right.x))).sub(footprint.halfLength));
  };
  // Both the pivot and the wind-displaced tip matter for wide shrubs.
  const tip=frame.mul(vec4(p,1)).xyz;
  const edge=min(distance(root),distance(tip));
  const clear=smoothstep(0,footprint.shoulder,edge);
  const reach=smoothstep(1.3,2.4,abs(root.y.sub(car.y)));
  p.y.mulAssign(max(clear,reach));
}
