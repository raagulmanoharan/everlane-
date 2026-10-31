import {createDrivetrain} from './drivetrain.js';
import {recoveryReason} from './world-boundary.js';
import {lakeBridgeCells} from './lake-bridges.js';
import {flyoverCells,flyoverSupports} from './flyover.js';
import RAPIER from '@dimforge/rapier3d-compat';
import { getBarrierCells } from './roadside.js';
import {getPavementCells,pavementQuads} from './paving.js';

export async function createPhysics(terrain, x, z, config={}, {deferRecovery=false}={}) {
  await RAPIER.init();
  const sim = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  const body = sim.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, (terrain.roadSurfaceAt?.(x,z)??terrain.heightAt(x,z))+1.2, z).setLinearDamping(.04).setAngularDamping(1.5).setCanSleep(false).setCcdEnabled(true));
  const half=config.chassisHalfExtents||[.85,.35,1.7],mass=config.mass||700;
  // Keep the same collision hull and mass, with the engine/chassis weight below
  // the wheel hubs. A centred box mass made this sedan balance like a tall van.
  sim.createCollider(RAPIER.ColliderDesc.cuboid(...half).setMassProperties(mass,{x:0,y:-.24,z:0},{x:mass*(half[1]**2+half[2]**2)/3,y:mass*(half[0]**2+half[2]**2)/3,z:mass*(half[0]**2+half[1]**2)/3},{x:0,y:0,z:0,w:1}), body);
  const vehicle = sim.createVehicleController(body);
  vehicle.indexUpAxis = 1; vehicle.setIndexForwardAxis = 2;
  const wheelDefinitions=config.wheels||[-1.25,1.25].flatMap(z=>[-.85,.85].map(x=>({x,z,radius:.38})));
  for(const definition of wheelDefinitions){
    vehicle.addWheel({x:definition.x,y:config.connectionY??-.2,z:definition.z},{x:0,y:-1,z:0},{x:-1,y:0,z:0},config.suspensionRest??.5,definition.radius??.38);
    const i=vehicle.numWheels()-1;vehicle.setWheelSuspensionStiffness(i,35);vehicle.setWheelSuspensionCompression(i,4);vehicle.setWheelSuspensionRelaxation(i,5);vehicle.setWheelFrictionSlip(i,3);
  }
  const telemetry={wheels:wheelDefinitions.map(d=>({steering:0,rotation:0,suspensionLength:config.suspensionRest??.5,radius:d.radius??.38,connection:{x:d.x,y:config.connectionY??-.2,z:d.z},contact:false}))};
  function wheelState(){
    for(let i=0;i<telemetry.wheels.length;i++){
      const w=telemetry.wheels[i];w.steering=vehicle.wheelSteering(i)||0;w.rotation=vehicle.wheelRotation(i)||0;
      w.suspensionLength=vehicle.wheelSuspensionLength(i)??(config.suspensionRest??.5);w.contact=vehicle.wheelIsInContact(i);
    }
    return telemetry;
  }
  let ground,lastX=Infinity,lastZ=Infinity,buildingColliders=[],preparing=null;
  const collisionStreaming={rebuilds:0,emergencyBuilds:0,maxSliceMs:0};
  function* prepareGround(centerX,centerZ){
    const descriptors=[];
    const size=128, steps=32, verts=[], faces=[];
    for(let iz=0;iz<=steps;iz++) for(let ix=0;ix<=steps;ix++){const px=centerX-size/2+ix*size/steps,pz=centerZ-size/2+iz*size/steps;verts.push(px,terrain.heightAt(px,pz),pz);if((iz*(steps+1)+ix)%32===31)yield;}
    for(let iz=0;iz<steps;iz++)for(let ix=0;ix<steps;ix++){const a=iz*(steps+1)+ix,b=a+steps+1;faces.push(a,b,a+1,b,b+1,a+1);}
    // A separate deck permits collision on both levels at the crossing.
    for(let strip=centerZ-size/2;strip<centerZ+size/2;strip+=16){
    if(terrain.branchAt&&terrain.groundHeightAt)for(const cell of flyoverCells(terrain,strip,strip+16)){
      const a=verts.length/3;for(const point of cell.points)verts.push(...point);
      faces.push(a,a+2,a+4,a+2,a+5,a+4,a+4,a+5,a+1,a+5,a+3,a+1,a+4,a+2,a,a+4,a+5,a+2,a+1,a+5,a+4,a+1,a+3,a+5);
    }
    for(const cell of lakeBridgeCells(terrain,strip,strip+16)){const a=verts.length/3;for(const point of cell.points)verts.push(...point);faces.push(a,a+2,a+1,a+2,a+3,a+1,a+1,a+2,a,a+1,a+3,a+2);}
    // Exactly the same 2 m boundary cells are used by the visible wall/rail mesh.
    // Open verges and driveway cells add no barrier; rails collide only at beam height.
    for(const cell of getBarrierCells(terrain,strip,strip+16)){
      const {x0,x1,y0,y1,z0,z1,height,bottom}=cell,a=verts.length/3;
      verts.push(x0,y0+bottom,z0,x0,y0+height,z0,x1,y1+bottom,z1,x1,y1+height,z1);
      faces.push(a,a+2,a+1,a+2,a+3,a+1,a+1,a+2,a,a+1,a+3,a+2);
    }
    // Pavement and curb faces use the exact visual slabs; driveway gaps stay open.
    for(const cell of getPavementCells(terrain,strip,strip+16))for(const quad of pavementQuads(cell)){
      const a=verts.length/3;for(const point of quad)verts.push(...point);
      faces.push(a,a+2,a+1,a,a+3,a+2,a,a+1,a+2,a,a+2,a+3);
    }
    yield;
    }
    if(terrain.branchAt&&terrain.groundHeightAt)for(const pier of flyoverSupports(terrain,centerZ-size/2,centerZ+size/2))if(Math.abs(pier.x-centerX)<96)descriptors.push(RAPIER.ColliderDesc.cuboid(.45,pier.height/2,.45).setTranslation(pier.x,pier.y,pier.z));
    for(const rock of terrain.rocksNear?.(centerZ,80)||[]){if(Math.abs(rock.x-centerX)>80)continue;descriptors.push(RAPIER.ColliderDesc.ball(rock.radius*.64).setTranslation(rock.x,rock.y+rock.radius*.1,rock.z).setFriction(.9));}
    for(const item of terrain.placeCollidersNear?.(centerZ,96)||[]){if(Math.abs(item.x-centerX)>96)continue;const descriptor=RAPIER.ColliderDesc.cuboid(...item.halfExtents).setTranslation(item.x,item.y,item.z).setFriction(.85);if(Number.isFinite(item.rotationY))descriptor.setRotation({x:0,y:Math.sin(item.rotationY/2),z:0,w:Math.cos(item.rotationY/2)});descriptors.push(descriptor);}
    for(const lot of terrain.buildingLotsNear?.(centerZ,96)||[]){
      if(Math.abs(lot.x-centerX)>96+(lot.landmark?.campus?lot.far-lot.near:0))continue;
      const c=Math.cos(lot.angle),s=Math.sin(lot.angle),rotation={x:0,y:Math.sin(lot.angle/2),z:0,w:Math.cos(lot.angle/2)};
      for(const box of lot.colliders){
        const [x,y,z]=box.center;
        if(Math.abs(lot.x+x*c+z*s-centerX)>96||Math.abs(lot.z-x*s+z*c-centerZ)>96)continue;
        const description=RAPIER.ColliderDesc.cuboid(...box.halfExtents)
          .setTranslation(lot.x+x*c+z*s,lot.y+y,lot.z-x*s+z*c)
          .setRotation(rotation).setFriction(.85);
        descriptors.push(description);
        if(descriptors.length%8===0)yield;
      }
    }
    yield;
    return{centerX,centerZ,vertices:new Float32Array(verts),indices:new Uint32Array(faces),descriptors};
  }
  function installGround(data){
    const next=sim.createCollider(RAPIER.ColliderDesc.trimesh(data.vertices,data.indices).setFriction(1));
    const nextBuildings=data.descriptors.map(d=>sim.createCollider(d));
    // Publish between physics steps: never simulate a half-built replacement.
    if(ground)sim.removeCollider(ground,true);
    for(const collider of buildingColliders)sim.removeCollider(collider,true);
    ground=next;buildingColliders=nextBuildings;lastX=data.centerX;lastZ=data.centerZ;collisionStreaming.rebuilds++;
  }
  function updateGround(x,z){
    const distance=Math.max(Math.abs(x-lastX),Math.abs(z-lastZ));
    const nextX=Math.round(x/32)*32,nextZ=Math.round(z/32)*32;
    if(!preparing&&(nextX!==lastX||nextZ!==lastZ))preparing=prepareGround(nextX,nextZ);
    if(!preparing)return;
    const urgent=!ground||distance>48,started=performance.now(),deadline=started+1;
    if(urgent){preparing=prepareGround(nextX,nextZ);collisionStreaming.emergencyBuilds++;}
    do{const result=preparing.next();if(result.done){installGround(result.value);preparing=null;break;}}while(urgent||performance.now()<deadline);
    collisionStreaming.maxSliceMs=Math.max(collisionStreaming.maxSliceMs,performance.now()-started);
  }
  updateGround(x,z);
  // Chassis-axis speed excludes suspension bounce and does not return Rapier's
  // cached pre-step velocity after the rigid body has settled.
  function speed() {
    const v=body.linvel(),q=body.rotation();
    const longitudinal=v.x*2*(q.x*q.z+q.w*q.y)+v.y*2*(q.y*q.z-q.w*q.x)+v.z*(1-2*(q.x*q.x+q.y*q.y));
    return Math.abs(longitudinal)<.025?0:longitudinal;
  }
  const drivetrain=createDrivetrain({mass:config.mass||700,wheelRadius:wheelDefinitions[2].radius||.38});
  let steering=0;
  const recovery={count:0,reason:null,lastSafeZ:z,pending:false,tiltSeconds:0};
  function recover(reason){
    const z=recovery.lastSafeZ,half=terrain.roadHalfWidth?.(z)||8.1,x=terrain.roadCenter(z)-Math.min(1.8,half*.25);
    const y=(terrain.roadSurfaceAt?.(x,z)??terrain.heightAt(x,z))+1.2,yaw=Math.atan((terrain.roadCenter(z+1)-terrain.roadCenter(z-1))/2);
    body.setTranslation({x,y,z},true);body.setRotation({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)},true);body.setLinvel({x:0,y:0,z:0},true);body.setAngvel({x:0,y:0,z:0},true);
    drivetrain.reset();steering=0;
    for(let i=0;i<4;i++){vehicle.setWheelEngineForce(i,0);vehicle.setWheelBrake(i,8);vehicle.setWheelSteering(i,0);}
    recovery.count++;recovery.reason=reason;recovery.pending=false;recovery.tiltSeconds=0;updateGround(x,z);
  }
  function requestRecovery(reason='manual'){
    if(recovery.pending)return;
    if(!deferRecovery){recover(reason);return;}
    recovery.reason=reason;recovery.pending=true;
    body.setLinvel({x:0,y:0,z:0},true);body.setAngvel({x:0,y:0,z:0},true);
  }
  function step(dt, controls) {
    dt=Math.min(Math.max(dt,0),1/30);if(!dt)return;
    if(recovery.pending)return;
    const pos=body.translation(),q=body.rotation(),upY=1-2*(q.x*q.x+q.z*q.z);
    recovery.tiltSeconds=upY<.42?recovery.tiltSeconds+dt:0;
    const invalid=![pos.x,pos.y,pos.z,q.x,q.y,q.z,q.w].every(Number.isFinite);
    const reason=invalid?'invalid-pose':recoveryReason(terrain,pos)|| (recovery.tiltSeconds>.65?'rollover':null) || (pos.y<terrain.heightAt(pos.x,pos.z)-6?'fallen':null);
    if(reason){requestRecovery(reason);return;}
    const d=Math.abs(pos.x-terrain.roadCenter(pos.z));
    if(upY>.85&&d<(terrain.roadHalfWidth?.(pos.z)||8.1)*.8){const clearance=pos.y-(terrain.roadSurfaceAt?.(pos.x,pos.z)??terrain.heightAt(pos.x,pos.z));if(clearance>.3&&clearance<2)recovery.lastSafeZ=pos.z;}
    updateGround(pos.x,pos.z);
    const moving=speed(),braking=controls.has('brake'),handbrake=controls.has('handbrake');
    const gas=controls.has('gas')&&!braking&&!handbrake,reverse=controls.has('reverse')&&!gas&&!braking&&!handbrake;
    const engine=drivetrain.step(dt,-moving,controls),changingDirection=engine.directionBrake;
    const wheelbase=Math.abs(wheelDefinitions[0].z-wheelDefinitions[2].z),track=Math.abs(wheelDefinitions[1].x-wheelDefinitions[0].x);
    // Full parking lock at low speed; progressively limit lateral acceleration.
    const maxSteer=Math.min(.58,Math.atan(wheelbase*6.8/Math.max(1,moving*moving)));
    const target=(Number(controls.has('left'))-Number(controls.has('right')))*maxSteer;
    steering+=(target-steering)*(1-Math.exp(-dt*8));
    for(let i=0;i<4;i++){
      vehicle.setWheelEngineForce(i,i>=2&&!braking&&!handbrake&&!changingDirection?-engine.wheelForce/2:0);
      vehicle.setWheelBrake(i,braking||changingDirection?28:handbrake?(i>=2?45:0):Math.abs(moving)<.2&&!gas&&!reverse?8:0);
      // Ackermann steering: the inner front wheel follows the tighter arc.
      let angle=0;if(i<2&&Math.abs(steering)>.0001){const radius=wheelbase/Math.tan(Math.abs(steering));const inner=(steering>0&&i===0)||(steering<0&&i===1);angle=Math.sign(steering)*Math.atan(wheelbase/Math.max(.1,radius+(inner?-track/2:track/2)));}
      vehicle.setWheelSteering(i,angle);
    }
    body.wakeUp();vehicle.updateVehicle(dt);
    // Bounded anti-roll damping acts only with wheel contact; suspension and
    // pitching over gradients remain physical, and airborne cars are not pinned.
    const contacts=[0,1,2,3].filter(i=>vehicle.wheelIsInContact(i)).length;
    if(contacts>=2&&upY>.1){
      const forward={x:2*(q.x*q.z+q.w*q.y),y:2*(q.y*q.z-q.w*q.x),z:1-2*(q.x*q.x+q.y*q.y)},upX=2*(q.x*q.y-q.w*q.z),upZ=2*(q.y*q.z+q.w*q.x),av=body.angvel();
      const error=-upZ*forward.x+upX*forward.z,rate=av.x*forward.x+av.y*forward.y+av.z*forward.z;
      const impulse=Math.max(-mass*.16,Math.min(mass*.16,(error*mass*6-rate*mass*1.4)*dt));
      body.applyTorqueImpulse({x:forward.x*impulse,y:forward.y*impulse,z:forward.z*impulse},true);
    }
    sim.timestep=dt;sim.step();
  }
  return {body,vehicle,step,speed,wheelState,collisionStreaming,recovery,requestRecovery,completeRecovery:()=>{if(recovery.pending)recover(recovery.reason);},drivetrain:drivetrain.state,resetDrivetrain:drivetrain.reset,dispose:()=>sim.free()};
}
