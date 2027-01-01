import {Matrix4,WebGLCoordinateSystem} from 'three';

// Both backends store [0,1] in the depth texture. Only GL uses [-1,1]
// clip Z. Fold that conversion into the inverse once, outside the shaders.
const signed=new Matrix4().set(1,0,0,0, 0,1,0,0, 0,0,2,-1, 0,0,0,1);
export function remapInverse(out,camera){
 if(camera.coordinateSystem===WebGLCoordinateSystem)out.multiply(signed);
 return out;
}
export function inverseDepth(out,camera){
 return remapInverse(out.copy(camera.projectionMatrixInverse),camera);
}
