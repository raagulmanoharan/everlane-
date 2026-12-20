import {Vector3} from 'three';
import {terrainGrassSample} from './grass-cover.js';

// A rock fissure shelters several sizes of bracken and a few fallen shards.
// Stay inside the parent fern's 2.5 m road clearance. Sample the actual tile
// triangles and never append decoration to the cached collision descriptors.
const spacing=[0,.58,-.86,1.05,-.52];
export function* coastalVerge(terrain,ox,oz,ferns,shards){
  const ground={normal:new Vector3()},plants=[];
  for(const root of ferns){
    yield;
    const {x,z,rotation,radius}=root;
    const angle=rotation+.93+Math.sin(x*.71+z*.52)*.73;
    const across=Math.cos(angle),along=Math.sin(angle);
    for(let i=0;i<5;i++){
      const phase=x*.823-z*1.63+i*2.63;
      const size=.5+.5*Math.sin(phase);
      const d=spacing[i]*(.64+.51*size);
      const side=i===0?0:.54*Math.cos(phase*2.64);
      const X=x+across*d-along*side,Z=z+along*d+across*side;
      if(Math.max(Math.abs(X-ox),Math.abs(Z-oz))>32){
        if(!i)plants.push(root);
        continue;
      }
      terrainGrassSample(terrain,64,X-ox,Z-oz,ground);
      if(ground.normal.y<.68)continue;
      const stone=i>=3;
      if(stone&&i===4&&size<.49)continue;
      const r=stone?.09+.29*size:radius*(i===0?1.12:.44+.39*size);
      const y=ground.y-(stone?.19*r:.046);
      (stone?shards:plants).push({x:X,y,z:Z,radius:r,rotation:rotation+i*2.4+size*.6});
    }
  }
  return plants;
}
