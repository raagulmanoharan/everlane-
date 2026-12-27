// Optional recorded body poses for offline rendering. Never feed these
// back to the test driver, which only operates the controls.
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
const traceDir=process.env.ARRIVAL_TRACES;
export function traceDrive(id,direction,{seconds=60}={}){
  if(!traceDir || direction!==1)return;
  mkdirSync(traceDir,{recursive:true});
  const frames=[];
  return {
    step(car,i){
      if(i%4!==0||i>60*seconds)return;
      const p=car.body.translation(),q=car.body.rotation();
      frames.push({t:i/60,position:[p.x,p.y,p.z],quaternion:[q.x,q.y,q.z,q.w],speed:Math.abs(car.speed())});
    },
    write(){
      writeFileSync(join(traceDir,id+'.json'),JSON.stringify([{id,frames}]));
    }
  };
}
