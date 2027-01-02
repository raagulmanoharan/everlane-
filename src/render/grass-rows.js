import {streetVisibility} from './street-occlusion.js';
import {Box3,Frustum,Matrix4,Vector3} from 'three';

// Terrain builds emit rows in increasing local Z. A grazing patch can
// contain hundreds of plants behind the eye or beyond the last blade.
// Trim only the unused tail of each draw. Keep the CPU slots in order
// for the cooperative close-blade generator, with zero buffer writes.
export function installGrassRows(mesh,count,viewer,end){
  const rows=Array.from({length:count},()=>({box:new Box3(),end:0}));
  const clip=new Matrix4(),frustum=new Frustum(),point=new Vector3(),padded=new Box3();
  let total=0;
  mesh.onBeforeRender=(_renderer,_scene,camera)=>{
    total=mesh.count;
    if(camera.isArrayCamera)return;
    const m=mesh.matrixWorld,occluded=streetVisibility(camera);
    clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(m);
    frustum.setFromProjectionMatrix(clip,camera.coordinateSystem,camera.reversedDepth);
    const x=viewer.value.x-m.elements[12],z=viewer.value.z-m.elements[14];
    for(let i=count-1;i>=0;i--){
      const row=rows[i];if(!row.end)continue;
      const {min,max}=row.box;
      const dx=Math.max(min.x-x,0,x-max.x),dz=Math.max(min.z-z,0,z-max.z);
      if(dx*dx+dz*dz>(end+.05)**2)continue;
      if(frustum.intersectsBox(padded.copy(row.box).expandByScalar(6))&&!occluded?.(padded,m.elements)){
        mesh.count=row.end;return;
      }
    }
    mesh.count=0;
  };
  mesh.onAfterRender=()=>{mesh.count=total;};
  return {
    reset(){for(const row of rows){row.box.makeEmpty();row.end=0;}},
    include(index,slot,x,y,z){
      const row=rows[index];
      row.box.expandByPoint(point.set(x,y,z));row.end=slot+1;
    }
  };
}
