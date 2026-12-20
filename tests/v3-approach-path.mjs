import {roadStation} from '../src/narrative/turnouts.js';

// Continuous samples of the real lane at a constant speed. Include the
// last station, so a stopped or reversed approach can continue from there.
export function* onRoad(county,id,from,to,speed,left=1.7){
  const dir=Math.sign(to-from);
  let a=roadStation(county,id,from,dir,left);
  for(let i=from+dir;i!==to+dir;i+=dir){
    const b=roadStation(county,id,i,dir,left);
    const seconds=Math.hypot(b.x-a.x,b.z-a.z)/speed;
    const n=Math.ceil(seconds/.1);
    for(let j=1;j<=n;j++){
      const at=key=>a[key]+(b[key]-a[key])*j/n;
      yield {position:{x:at('x'),y:at('y'),z:at('z')},heading:Math.atan2(a.x-b.x,a.z-b.z),
        speed,dt:seconds/n};
    }
    a=b;
  }
}
