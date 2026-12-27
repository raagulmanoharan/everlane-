import {MathUtils} from 'three';
import {makeFerry} from '../../keeper-landing.js';

// The sampler has already checked 56 metres to either side of this
// midpoint. The 67 m hull moves 40 m in half a minute. Its farthest point
// remains 12.4 × 2.85 + 15 × 1.34 = 55.44 m from that midpoint.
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
    const along=(t-15)*1.34;
    const visibility=MathUtils.smoothstep(t,0,4)*(1-MathUtils.smoothstep(t,23,30));
    const range=frame.position?Math.hypot(x-frame.position.x,z-frame.position.z):180;
    ferry.move({x:x+along*Math.sin(yaw),z:z+along*Math.cos(yaw),yaw,visibility,speed:.84,range},
      t*.68,0,frame.climate);
  }
  return {update,dispose};
}
