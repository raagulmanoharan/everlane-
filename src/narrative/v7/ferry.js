import {MathUtils} from 'three';
import {makeFerry} from '../../keeper-landing.js';

// The sampler has already checked 56 metres to either side of this
// midpoint. The 54 m hull travels another 54 m over the half minute.
// Retain only the clock and world course when resuming or looking away.
export function createCrossing({scene}){
  let ferry;
  function dispose(){
    if(!ferry)return;
    const materials=new Set();
    ferry.root.removeFromParent();
    ferry.root.traverse(mesh=>{
      if(!mesh.isMesh)return;
      if(mesh.isInstancedMesh)mesh.dispose();
      mesh.geometry.dispose();
      materials.add(mesh.material);
    });
    for(const material of materials)material.dispose();
    ferry=null;
  }
  function update(state,frame){
    const path=state.effects.ferry;
    if(!path)return dispose();
    const t=state.elapsed-path.at;
    if(!(t>=0&&t<30)||![path.x,path.z,path.yaw].every(Number.isFinite))return dispose();
    if(!ferry){
      ferry=makeFerry({crossing:true});
      scene.add(ferry.root);
    }
    const {x,z,yaw}=path;
    const along=(t-15)*1.8;
    const visibility=MathUtils.smoothstep(t,0,4)*(1-MathUtils.smoothstep(t,23,30));
    ferry.move({x:x+along*Math.sin(yaw),z:z+along*Math.cos(yaw),yaw,visibility,speed:.84},
      t*.68,0,frame.climate);
  }
  return {update,dispose};
}
