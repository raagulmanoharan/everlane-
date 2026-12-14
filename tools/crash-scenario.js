import {createJoltVehicle,ColliderDesc} from '../src/vehicle-jolt.js';
import {roadSedanConfig} from '../src/vehicle-handling.js';

// One straight road, a choice of walls and an unmodified production sedan.
// Set an approach velocity once. Only the solver produces damage and sound.
export async function crashScenario(config,{speed=18,side=-1,rear=false,material='concrete',yaw=0,glance=false,open=false}={}){
  const vehicle=await createJoltVehicle(roadSedanConfig(config),0,1.2,0,{wetness:()=>0});
  const {body,sim}=vehicle;
  const c=Math.cos(yaw),s=Math.sin(yaw),rotation={x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)};
  body.setRotation(rotation);
  sim.createCollider(ColliderDesc.cuboid(60,.2,60).setTranslation(0,-.2,0).setMaterial('asphalt'));
  const x=glance?side*1.08:side*.78,z=glance?0:rear?6:-6;
  if(!open)sim.createCollider(ColliderDesc.cuboid(glance?.1:side?.23:5,1.3,glance?50:.36)
    .setTranslation(c*x+s*z,1.3,c*z-s*x).setRotation(rotation).setMaterial(material));
  for(let i=0;i<100;i++)sim.step();
  const vx=glance?side*3:0,vz=rear?speed:-speed;
  body.setLinvel({x:c*vx+s*vz,y:0,z:c*vz-s*vx});
  return vehicle;
}
