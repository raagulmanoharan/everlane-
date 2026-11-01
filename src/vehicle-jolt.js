import initJolt from 'jolt-physics';
import {readVehicleInput} from './vehicle-input.js';
let modulePromise;
// Plain descriptors keep streamed collision planning independent of WASM lifetime.
function descriptor(kind,data){return {kind,data,position:{x:0,y:0,z:0},rotation:{x:0,y:0,z:0,w:1},friction:.85,setTranslation(x,y,z){this.position={x,y,z};return this;},setRotation(q){this.rotation=q;return this;},setFriction(f){this.friction=f;return this;}};}
export const ColliderDesc={cuboid:(...v)=>descriptor('box',v),ball:r=>descriptor('sphere',r),trimesh:(v,i)=>descriptor('mesh',{v,i})};
export async function createJoltVehicle(config,x,y,z){
 const J=await(modulePromise??=initJolt()),owned=[];
 const own=o=>(owned.push(o),o),vec=(x=0,y=0,z=0)=>own(new J.Vec3(x,y,z));
 const settings=own(new J.JoltSettings()),pairs=new J.ObjectLayerPairFilterTable(2);pairs.EnableCollision(0,1);pairs.EnableCollision(1,1);
 const broad=new J.BroadPhaseLayerInterfaceTable(2,2);broad.MapObjectToBroadPhaseLayer(0,own(new J.BroadPhaseLayer(0)));broad.MapObjectToBroadPhaseLayer(1,own(new J.BroadPhaseLayer(1)));
 settings.mObjectLayerPairFilter=pairs;settings.mBroadPhaseLayerInterface=broad;settings.mObjectVsBroadPhaseLayerFilter=new J.ObjectVsBroadPhaseLayerFilterTable(broad,2,pairs,2);
 const world=new J.JoltInterface(settings),system=world.GetPhysicsSystem(),bi=system.GetBodyInterface();
 const p=own(new J.RVec3()),v=vec(),q=own(new J.Quat());
 const setP=a=>(p.Set(a.x,a.y,a.z),p),setV=a=>(v.Set(a.x,a.y,a.z),v),setQ=a=>(q.Set(a.x,a.y,a.z,a.w),q);
 const read=a=>({x:a.GetX(),y:a.GetY(),z:a.GetZ()}),readQ=a=>({...read(a),w:a.GetW()});
 const half=config.chassisHalfExtents||[.85,.35,1.7];
 const box=own(new J.BoxShapeSettings(vec(...half)));box.AddRef();const offset=own(new J.OffsetCenterOfMassShapeSettings(vec(0,-.24,0),box));
 const shapeResult=own(offset.Create()),creation=own(new J.BodyCreationSettings(shapeResult.Get(),setP({x,y,z}),setQ({x:0,y:0,z:0,w:1}),J.EMotionType_Dynamic,1));
 creation.mOverrideMassProperties=J.EOverrideMassProperties_CalculateInertia;creation.mMassPropertiesOverride.mMass=config.mass||700;creation.mAllowSleeping=false;creation.mMotionQuality=J.EMotionQuality_LinearCast;creation.mLinearDamping=.03;creation.mAngularDamping=.15;
 const raw=bi.CreateBody(creation),id=raw.GetID();bi.AddBody(id,J.EActivation_Activate);
 const body={translation:()=>read(raw.GetPosition()),rotation:()=>readQ(raw.GetRotation()),linvel:()=>read(raw.GetLinearVelocity()),angvel:()=>read(raw.GetAngularVelocity()),setTranslation:a=>bi.SetPosition(id,setP(a),J.EActivation_Activate),setRotation:a=>bi.SetRotation(id,setQ(a),J.EActivation_Activate),setLinvel:a=>bi.SetLinearVelocity(id,setV(a)),setAngvel:a=>bi.SetAngularVelocity(id,setV(a)),wakeUp:()=>bi.ActivateBody(id)};
 const wheelDefinitions=config.wheels||[-1.25,1.25].flatMap(z=>[-.85,.85].map(x=>({x,z,radius:.38})));
 const vs=own(new J.VehicleConstraintSettings());vs.mForward=vec(0,0,-1);vs.mMaxPitchRollAngle=Math.PI;
 for(let i=0;i<4;i++){const d=wheelDefinitions[i],w=new J.WheelSettingsWV();w.mPosition=vec(d.x,config.connectionY??-.2,d.z);w.mWheelForward=vec(0,0,-1);w.mWheelUp=vec(0,1,0);w.mRadius=d.radius;w.mWidth=.19;w.mSuspensionMinLength=.20;w.mSuspensionMaxLength=config.suspensionRest??.5;w.mSuspensionSpring.mFrequency=1.7;w.mSuspensionSpring.mDamping=.7;w.mMaxSteerAngle=i<2?.58:0;w.mMaxBrakeTorque=i<2?700:450;w.mMaxHandBrakeTorque=i<2?0:1100;vs.mWheels.push_back(w);}
 const cs=new J.WheeledVehicleControllerSettings();cs.mEngine.mMaxTorque=140*(config.mass||700)/750;cs.mEngine.mMinRPM=850;cs.mEngine.mMaxRPM=5500;cs.mTransmission.mShiftUpRPM=4200;cs.mTransmission.mShiftDownRPM=1500;cs.mTransmission.mClutchStrength=5;cs.mTransmission.mGearRatios.clear();for(const r of [3.45,2.12,1.43,1.05,.82])cs.mTransmission.mGearRatios.push_back(r);
 cs.mDifferentials.clear();const diff=own(new J.VehicleDifferentialSettings());diff.mLeftWheel=2;diff.mRightWheel=3;diff.mDifferentialRatio=3.72;diff.mLimitedSlipRatio=1.4;cs.mDifferentials.push_back(diff);vs.mController=cs;
 for(const [left,right] of [[0,1],[2,3]]){const bar=own(new J.VehicleAntiRollBar());bar.mLeftWheel=left;bar.mRightWheel=right;bar.mStiffness=5000;vs.mAntiRollBars.push_back(bar);}
 const vehicle=new J.VehicleConstraint(raw,vs);vehicle.AddRef();vehicle.SetVehicleCollisionTester(new J.VehicleCollisionTesterCastCylinder(1,.05));system.AddConstraint(vehicle);const listener=new J.VehicleConstraintStepListener(vehicle);system.AddStepListener(listener);
 const controller=J.castObject(vehicle.GetController(),J.WheeledVehicleController),engine=controller.GetEngine(),transmission=controller.GetTransmission();
 const state={backend:'Jolt Physics',gear:1,displayGear:'D1',rpm:850,throttle:0,clutch:1,load:0,shifting:false,shiftProgress:1,shiftId:0,directionBrake:false};let steer=0;
 function reset(){controller.SetDriverInput(0,0,1,0);transmission.Set(1,1);engine.SetCurrentRPM(850);steer=0;state.throttle=0;state.directionBrake=false;for(let i=0;i<4;i++){vehicle.GetWheel(i).SetAngularVelocity(0);vehicle.GetWheel(i).SetRotationAngle(0);}updateState();}
 function updateState(){const gear=transmission.GetCurrentGear();if(gear!==state.gear)state.shiftId++;Object.assign(state,{gear,displayGear:gear===0?'N':gear<0?'R':`D${gear}`,rpm:engine.GetCurrentRPM(),clutch:transmission.GetClutchFriction(),shifting:transmission.IsSwitchingGear(),shiftProgress:transmission.IsSwitchingGear()?.5:1,load:Math.abs(controller.GetForwardInput())});}
 function input(dt,speed,keys){const axes=readVehicleInput(keys);let throttle=axes.gas||-axes.reverse;const hand=axes.handbrake,brake=axes.brake;state.directionBrake=throttle*speed<-.25;if(hand||brake||state.directionBrake)throttle=0;
 // Input shaping only: Jolt owns torque, shifting, tyre friction and forces.
 const limit=Math.min(1,Math.atan(2.91*6.8/Math.max(1,speed*speed))/.58);steer+=(axes.steering*limit-steer)*(1-Math.exp(-dt*8));
 throttle*=Math.max(0,Math.min(1,((throttle<0?7:24)-Math.abs(speed))/(throttle<0?1:2)));
 // Ackermann geometry supplies each native wheel's steering limit.
 const wheelbase=Math.abs(wheelDefinitions[0].z-wheelDefinitions[2].z),track=Math.abs(wheelDefinitions[1].x-wheelDefinitions[0].x),angle=Math.abs(steer)*.58;
 for(let i=0;i<2;i++){const settings=J.castObject(vehicle.GetWheel(i).GetSettings(),J.WheelSettingsWV);const inner=(steer<0&&i===0)||(steer>0&&i===1);settings.mMaxSteerAngle=angle>.0001?Math.atan(wheelbase/(wheelbase/Math.tan(angle)+(inner?-track/2:track/2)))/Math.abs(steer):.58;}
 state.throttle=throttle;controller.SetDriverInput(throttle,steer,state.directionBrake?1:brake||(!throttle&&Math.abs(speed)<.15?.3:0),hand);body.wakeUp();}
 const telemetry={wheels:wheelDefinitions.map(d=>({radius:d.radius,connection:{x:d.x,y:config.connectionY??-.2,z:d.z}}))};
 function wheelState(){for(let i=0;i<4;i++){const w=vehicle.GetWheel(i);Object.assign(telemetry.wheels[i],{steering:w.GetSteerAngle(),rotation:-w.GetRotationAngle(),suspensionLength:w.GetSuspensionLength(),contact:w.HasContact()});}return telemetry;}
 const statics=new Set(),staged=new Set();
 // Creating a collision mesh crosses the JS/WASM boundary thousands of
 // times. Prepare it incrementally without adding its body to the simulation.
 function* prepareCollider(d){
  const temps=[],keep=o=>(temps.push(o),o);let shape;
  try{
   if(d.kind==='box')shape=keep(new J.BoxShapeSettings(keep(new J.Vec3(...d.data)),.01));
   else if(d.kind==='sphere')shape=keep(new J.SphereShapeSettings(d.data));
   else{
    shape=keep(new J.MeshShapeSettings());const {v:verts,i:indices}=d.data;
    shape.mTriangleVertices.resize(verts.length/3);
    for(let i=0;i<verts.length;i+=3){const a=shape.mTriangleVertices.at(i/3);a.x=verts[i];a.y=verts[i+1];a.z=verts[i+2];if(i%384===381)yield;}
    shape.mIndexedTriangles.resize(indices.length/3);
    for(let i=0;i<indices.length;i+=3){const t=shape.mIndexedTriangles.at(i/3);for(let j=0;j<3;j++)t.set_mIdx(j,indices[i+j]);if(i%384===381)yield;}
    shape.Sanitize();yield;
   }
   const result=keep(shape.Create());if(result.HasError())throw Error(result.GetError().c_str());
   if(d.kind==='mesh')yield;
   const bc=keep(new J.BodyCreationSettings(result.Get(),setP(d.position),setQ(d.rotation),J.EMotionType_Static,0));bc.mFriction=d.friction;
   const b=bi.CreateBody(bc);staged.add(b);return b;
  }finally{for(const t of temps.reverse())J.destroy(t);}
 }
 function activateCollider(b){if(!staged.has(b))throw Error('Collision body was not prepared');bi.AddBody(b.GetID(),J.EActivation_DontActivate);staged.delete(b);statics.add(b);return b;}
 function discardCollider(b){if(staged.delete(b))bi.DestroyBody(b.GetID());}
 function createCollider(d){const task=prepareCollider(d);let result;do{result=task.next();}while(!result.done);return activateCollider(result.value);}
 function removeCollider(b){bi.RemoveBody(b.GetID());bi.DestroyBody(b.GetID());statics.delete(b);}
 const sim={createCollider,prepareCollider,activateCollider,discardCollider,removeCollider,timestep:1/60,step(){world.Step(this.timestep,2);updateState();},free(){system.RemoveStepListener(listener);system.RemoveConstraint(vehicle);J.destroy(listener);vehicle.Release();for(const b of [...statics])removeCollider(b);for(const b of [...staged])discardCollider(b);bi.RemoveBody(id);bi.DestroyBody(id);for(const o of owned.reverse()){if(o===box)o.Release();else J.destroy(o);}J.destroy(world);}};
 return {sim,body,vehicle:{wheelIsInContact:i=>vehicle.GetWheel(i).HasContact(),wheelContactPoint:i=>read(vehicle.GetWheel(i).GetContactPosition())},wheelDefinitions,wheelState,drivetrain:{state,reset},input};
}
