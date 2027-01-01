import {createJoltVehicle,ColliderDesc} from '../vehicle-jolt.js';
import {roadSedanConfig} from '../vehicle-handling.js';
import {hillGround,DATUM} from '../crosstown.js';

// The same rigid body, wheels and gearbox are retained as county streaming
// replaces this first collision patch. No reconstruction from a speed value.
export function roadMesh(cells){
 const v=[],i=[];
 for(const {p} of cells)for(const face of p){
  const a=v.length/3;
  for(const point of face)v.push(...point);
  i.push(a,a+2,a+1,a,a+1,a+2);
  if(face.length===4)i.push(a+2,a+3,a+1,a+1,a+3,a+2);
 }
 return {vertices:new Float32Array(v),indices:new Uint32Array(i)};
}

export async function startCar(block,metadata,road){
 const {start,solids,lots}=block;
 const surface={wetness:()=>.62,snow:()=>0,surfaceAt:()=>'asphalt'};
 const chassis=await createJoltVehicle(roadSedanConfig(metadata.vehicleConfig),start.x,start.y+1.2,start.z,{
  wetness:()=>surface.wetness(),snow:()=>surface.snow(),surfaceAt:(p,n)=>surface.surfaceAt(p,n)
 });
 const {sim,body}=chassis,staticBodies=[];
 const add=d=>staticBodies.push(sim.createCollider(d));
 try{
  add(ColliderDesc.trimesh(road.vertices,road.indices).setMaterial('asphalt').setFriction(1));
  for(let offset=-232;offset<=920;offset+=8){
   const x=start.x+offset,z=start.z;
   add(ColliderDesc.cuboid(4.01,1,170).setTranslation(x,DATUM+hillGround(x,z)-1.15,z).setMaterial('grass'));
  }
  for(const p of [...solids,...lots]){
   const {x,z,rotationY=p.angle||0}=p;
   const size=p.halfExtents||[p.width/2,p.height/2,p.depth/2];
   add(ColliderDesc.cuboid(...size).setTranslation(x,p.y+(p.halfExtents?0:size[1]),z)
    .setRotation({x:0,y:Math.sin(rotationY/2),z:0,w:Math.cos(rotationY/2)}).setMaterial(p.material||'concrete'));
  }
  const q={x:0,y:Math.sin(start.yaw/2),z:0,w:Math.cos(start.yaw/2)};
  body.setRotation(q);
  const physics={...chassis,speed(){
   const v=body.linvel(),a=body.rotation();
   return -(v.x*2*(a.x*a.z+a.w*a.y)+v.y*2*(a.y*a.z-a.w*a.x)+v.z*(1-2*(a.x*a.x+a.y*a.y)));
  },step(dt,input){
   chassis.input(dt,physics.speed(),input);sim.timestep=dt;sim.step();
  },adopt(callbacks){
   Object.assign(surface,callbacks);
   for(const b of staticBodies)sim.removeCollider(b);
   staticBodies.length=0;
  }};
  for(let i=0;i<90;i++)physics.step(1/60,new Set());
  return physics;
 }catch(e){sim.free();throw e;}
}
