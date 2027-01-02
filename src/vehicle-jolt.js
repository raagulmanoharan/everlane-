import {Vector3, Quaternion} from 'three';
import {createCrashDebris} from './crash-debris.js';
import {createCrashDamage} from './crash-damage.js';
import {retention} from './street-drainage.js';
import initJolt from './jolt-runtime.js';
import {uploadJoltMesh} from './jolt-mesh-upload.js';
import {readVehicleInput} from './vehicle-input.js';
import {TOURING_REAR,HANDLING,handlingFor,TYRE_CURVES,createHandlingInput,surfaceResponse,tyreLoadFactor} from './vehicle-handling.js';
import {CONTACT_MATERIALS,createVehicleContacts} from './vehicle-contacts.js';
import {createVehicleAssists} from './vehicle-assists.js';
let modulePromise;
export const preloadVehiclePhysics=()=>modulePromise??=initJolt();
// Plain descriptors keep streamed collision planning independent of WASM lifetime.
function descriptor(kind,data){return {kind,data,position:{x:0,y:0,z:0},rotation:{x:0,y:0,z:0,w:1},friction:.85,material:'concrete',setTranslation(x,y,z){this.position={x,y,z};return this;},setRotation(q){this.rotation=q;return this;},setFriction(f){this.friction=f;return this;},setMaterial(name){this.material=name;return this;}};}
export const ColliderDesc={cuboid:(...v)=>descriptor('box',v),ball:r=>descriptor('sphere',r),trimesh:(v,i,tags)=>descriptor('mesh',{v,i,tags}).setMaterial('terrain')};
export async function createJoltVehicle(config,x,y,z,{surfaceAt,wetness=()=>.8,snow=()=>0}={}){
 const tune=handlingFor(config),touring=!!tune.touring;
 const J=await preloadVehiclePhysics(),owned=[];
 const own=o=>(owned.push(o),o),vec=(x=0,y=0,z=0)=>own(new J.Vec3(x,y,z));
 const settings=own(new J.JoltSettings()),pairs=new J.ObjectLayerPairFilterTable(3);pairs.EnableCollision(0,2);pairs.EnableCollision(0,1);pairs.EnableCollision(1,1);
 const broad=new J.BroadPhaseLayerInterfaceTable(3,2);broad.MapObjectToBroadPhaseLayer(2,own(new J.BroadPhaseLayer(1)));broad.MapObjectToBroadPhaseLayer(0,own(new J.BroadPhaseLayer(0)));broad.MapObjectToBroadPhaseLayer(1,own(new J.BroadPhaseLayer(1)));
 settings.mObjectLayerPairFilter=pairs;settings.mBroadPhaseLayerInterface=broad;settings.mObjectVsBroadPhaseLayerFilter=new J.ObjectVsBroadPhaseLayerFilterTable(broad,2,pairs,3);
 const world=new J.JoltInterface(settings),system=world.GetPhysicsSystem(),bi=system.GetBodyInterface();
 const p=own(new J.RVec3()),v=vec(),q=own(new J.Quat());
 const setP=a=>(p.Set(a.x,a.y,a.z),p),setV=a=>(v.Set(a.x,a.y,a.z),v),setQ=a=>(q.Set(a.x,a.y,a.z,a.w),q);
 const read=a=>({x:a.GetX(),y:a.GetY(),z:a.GetZ()}),readQ=a=>({...read(a),w:a.GetW()});
 const mass=config.mass||1100,half=config.chassisHalfExtents||[.85,.35,1.7];
 const curve=(target,points)=>{target.Clear();for(const [x,y]of points)target.AddPoint(x,y);};
 let seatLoad=0;
 let simulationTime=0,lastBodyGroundContact=-Infinity;
 const box=own(new J.BoxShapeSettings(vec(...half)));box.AddRef();const offset=own(new J.OffsetCenterOfMassShapeSettings(vec(0,-tune.centreOfMassDrop,0),box));
 const shapeResult=own(offset.Create()),creation=own(new J.BodyCreationSettings(shapeResult.Get(),setP({x,y,z}),setQ({x:0,y:0,z:0,w:1}),J.EMotionType_Dynamic,1));
 creation.mOverrideMassProperties=J.EOverrideMassProperties_CalculateInertia;creation.mMassPropertiesOverride.mMass=mass;creation.mAllowSleeping=false;creation.mMotionQuality=J.EMotionQuality_LinearCast;creation.mLinearDamping=.005;creation.mAngularDamping=.10;
 const raw=bi.CreateBody(creation),id=raw.GetID();bi.AddBody(id,J.EActivation_Activate);
 const contacts=createVehicleContacts(),colliderMaterials=new Map();
 const debris=createCrashDebris(J,bi);
 const damage=createCrashDamage(mass,half),condition=damage.state;
 const localPoint=new Vector3(),localNormal=new Vector3(),inverse=new Quaternion();
 let strongest=null;
 const contactListener=new J.ContactListenerJS();
 contactListener.OnContactValidate=()=>J.ValidateResult_AcceptAllContactsForThisBodyPair;
 contactListener.OnContactRemoved=()=>{};
 contactListener.OnContactAdded=contactListener.OnContactPersisted=(p1,p2,pm)=>{
  const b1=J.wrapPointer(p1,J.Body),b2=J.wrapPointer(p2,J.Body),first=b1.GetID().GetIndexAndSequenceNumber()===id.GetIndexAndSequenceNumber();
  if(!first&&b2.GetID().GetIndexAndSequenceNumber()!==id.GetIndexAndSequenceNumber())return;
  const other=first?b2:b1,m=J.wrapPointer(pm,J.ContactManifold);
  const entry=colliderMaterials.get(other.GetID().GetIndexAndSequenceNumber());
  let material=entry?.mesh?CONTACT_MATERIALS[entry.mesh.GetTriangleUserData(first?m.mSubShapeID2:m.mSubShapeID1)]||'terrain':entry?.material||'concrete';
  if(Math.abs(m.mWorldSpaceNormal.GetY())>.35)lastBodyGroundContact=simulationTime;
  const n=m.mWorldSpaceNormal,sign=first?1:-1,velocity=raw.GetLinearVelocity(),spin=raw.GetAngularVelocity(),com=raw.GetCenterOfMassPosition();
  const points=first?m.mRelativeContactPointsOn1:m.mRelativeContactPointsOn2,count=points.size();if(!count)return;
  let px=0,py=0,pz=0;for(let i=0;i<count;i++){const p=points.at(i);px+=p.GetX();py+=p.GetY();pz+=p.GetZ();}
  const base=m.mBaseOffset,dx=base.GetX()+px/count-com.GetX(),dy=base.GetY()+py/count-com.GetY(),dz=base.GetZ()+pz/count-com.GetZ();
  if(material==='terrain')material=surfaceAt?.({x:base.GetX()+px/count,y:base.GetY()+py/count,z:base.GetZ()+pz/count},Math.abs(n.GetY()))||'dirt';
  const vx=velocity.GetX()+spin.GetY()*dz-spin.GetZ()*dy,vy=velocity.GetY()+spin.GetZ()*dx-spin.GetX()*dz,vz=velocity.GetZ()+spin.GetX()*dy-spin.GetY()*dx;
  const normalSpeed=sign*(vx*n.GetX()+vy*n.GetY()+vz*n.GetZ()),q=raw.GetRotation();
  // Convert the manifold to chassis coordinates while Jolt owns it. Its
  // world normal points from body 1 to body 2, regardless of which is us.
  inverse.set(q.GetX(),q.GetY(),q.GetZ(),q.GetW()).invert();
  localPoint.set(dx,dy,dz).applyQuaternion(inverse);
  localPoint.y-=tune.centreOfMassDrop;
  const tangentSpeed=Math.sqrt(Math.max(0,vx*vx+vy*vy+vz*vz-normalSpeed*normalSpeed));
  const pan=Math.max(-.85,Math.min(.85,localPoint.x/half[0]));
  contacts.observe({material,normalSpeed,tangentSpeed,normalY:n.GetY(),pan});
  if(contacts.suppressed || normalSpeed<0 || (normalSpeed<.85 && tangentSpeed<=3))return;
  if(strongest && strongest.normalSpeed>=normalSpeed)return;
  localNormal.set(n.GetX(),n.GetY(),n.GetZ()).multiplyScalar(sign).applyQuaternion(inverse);
  strongest={material,normalSpeed,speed:tangentSpeed,time:simulationTime,pan,
    x:localPoint.x,y:localPoint.y,z:localPoint.z,nx:localNormal.x,ny:localNormal.y,nz:localNormal.z};
 };
 system.SetContactListener(contactListener);
 const body={translation:()=>read(raw.GetPosition()),rotation:()=>readQ(raw.GetRotation()),linvel:()=>read(raw.GetLinearVelocity()),angvel:()=>read(raw.GetAngularVelocity()),setTranslation:a=>{debris.clear();contacts.reset();bi.SetPosition(id,setP(a),J.EActivation_Activate);},setRotation:a=>bi.SetRotation(id,setQ(a),J.EActivation_Activate),setLinvel:a=>bi.SetLinearVelocity(id,setV(a)),setAngvel:a=>bi.SetAngularVelocity(id,setV(a)),wakeUp:()=>bi.ActivateBody(id)};
 const wheelDefinitions=config.wheels||[-1.25,1.25].flatMap(z=>[-.85,.85].map(x=>({x,z,radius:.38})));
 const tiltLimit=18*Math.PI/180;
 let tiltGuard=touring;
 const vs=own(new J.VehicleConstraintSettings());vs.mForward=vec(0,0,-1);vs.mMaxPitchRollAngle=touring?tiltLimit:Math.PI;
 for(let i=0;i<4;i++){
  const d=wheelDefinitions[i],front=i<2,w=new J.WheelSettingsWV();
  w.mPosition=vec(d.x,config.connectionY??-.2,d.z);w.mWheelForward=vec(0,0,-1);w.mWheelUp=vec(0,1,0);w.mRadius=d.radius;w.mWidth=.205;
  // I = k m r² for the mounted tyre, rim and hub. The light Jolt default
  // caused driven-wheel speed to surge several m/s on alternating substeps.
  if(tune.wheelMass)w.mInertia=tune.rollingMassFraction*tune.wheelMass*d.radius*d.radius;
  w.mSuspensionMinLength=.16;w.mSuspensionMaxLength=Math.max(.38,(config.suspensionRest??.5)+.05);
  w.mSuspensionSpring.mFrequency=front?tune.frontFrequency:tune.rearFrequency;w.mSuspensionSpring.mDamping=front?tune.frontDamping:tune.rearDamping;
  w.mMaxSteerAngle=front?HANDLING.maxSteer:0;
  const service=tune.sport?(front?1500:880):tune.progressiveSteering?(front?1350:800):(front?1150:740);
  w.mMaxBrakeTorque=service*mass/1100;
  w.mMaxHandBrakeTorque=front?0:1900*mass/1100;
  curve(w.mLongitudinalFriction,tune.compound??TYRE_CURVES.longitudinal);
  const rear=tune.rearLateral??(touring?TOURING_REAR:TYRE_CURVES.rearLateral);
  curve(w.mLateralFriction,front?TYRE_CURVES.frontLateral:rear);
  vs.mWheels.push_back(w);
 }
 const cs=new J.WheeledVehicleControllerSettings();cs.mEngine.mMaxTorque=config.drivingTune==='crest-test'?tune.torquePer1100kg*mass/1100:tune.torquePer1100kg;cs.mEngine.mMinRPM=850;cs.mEngine.mMaxRPM=5800;curve(cs.mEngine.mNormalizedTorque,tune.torque??TYRE_CURVES.torque);
 cs.mTransmission.mShiftUpRPM=4700;cs.mTransmission.mShiftDownRPM=1750;cs.mTransmission.mSwitchTime=tune.sport ? .13 : touring ? .19 : .24;cs.mTransmission.mClutchReleaseTime=tune.sport ? .12 : touring ? .16 : .20;cs.mTransmission.mClutchStrength=6;
 const ratios=tune.ratios??[3.45,2.12,1.43,1.05,.82];
 cs.mTransmission.mGearRatios.clear();for(const r of ratios)cs.mTransmission.mGearRatios.push_back(r);
 cs.mDifferentials.clear();const diff=own(new J.VehicleDifferentialSettings());diff.mLeftWheel=2;diff.mRightWheel=3;diff.mDifferentialRatio=tune.finalDrive;diff.mLimitedSlipRatio=tune.sport?1.85:tune.progressiveSteering?1.9:1.65;cs.mDifferentials.push_back(diff);vs.mController=cs;
 for(const [left,right] of [[0,1],[2,3]]){const bar=own(new J.VehicleAntiRollBar());bar.mLeftWheel=left;bar.mRightWheel=right;bar.mStiffness=(left===0?tune.frontAntiRoll:tune.rearAntiRoll)*mass/1100;vs.mAntiRollBars.push_back(bar);}
 const vehicle=new J.VehicleConstraint(raw,vs);vehicle.AddRef();vehicle.SetVehicleCollisionTester(new J.VehicleCollisionTesterCastCylinder(1,.05));system.AddConstraint(vehicle);const listener=new J.VehicleConstraintStepListener(vehicle);system.AddStepListener(listener);
 const controller=J.castObject(vehicle.GetController(),J.WheeledVehicleController),engine=controller.GetEngine(),transmission=controller.GetTransmission();
 const nominalClutchStrength=cs.mTransmission.mClutchStrength;
 const damping=engine.mAngularDamping,upshift=transmission.mShiftUpRPM,downshift=transmission.mShiftDownRPM
 const gearRPM=[0,...ratios].map(r=>r*tune.finalDrive*60/(Math.PI*2*wheelDefinitions[2].radius))
 let coupling=1,shiftHold=0,unload=0
 function resetCoupling(){
  coupling=1;shiftHold=unload=0
  transmission.mShiftUpRPM=upshift;transmission.mShiftDownRPM=downshift
  engine.mAngularDamping=damping
  if(touring)engine.mMaxTorque=tune.torquePer1100kg
 }
 const wheels=Array.from({length:4},(_,i)=>J.castObject(vehicle.GetWheel(i),J.WheelWV));
 const wheelbase=Math.abs(wheelDefinitions[0].z-wheelDefinitions[2].z),track=Math.abs(wheelDefinitions[1].x-wheelDefinitions[0].x),controls=createHandlingInput(wheelbase,tune),force=vec();
 const surfaces=wheelDefinitions.map(()=>({material:'terrain',body:-1,shape:-1,until:0,point:{x:0,y:0,z:0},response:{grip:.9,rolling:.012},grip:.9,rolling:.012}));
 const assists=createVehicleAssists({touring,sport:tune.sport,enabled:config.drivingAssists!==false}),assistWheels=wheelDefinitions.map(()=>({contact:false,rolling:0,spin:0,grip:1}));
 const brakeTorques=wheels.map(w=>w.GetSettings().mMaxBrakeTorque);
 const handling={forwardG:0,rightG:0,groundedWheels:0,airborneSeconds:0,slipAngle:0,surfaceQueries:0,steer:0,handbrake:0,surfaces:surfaces.map(()=> 'asphalt'),grip:[.9,.9,.9,.9],loads:[1,1,1,1],assists:assists.state};
 const state={tune:config.drivingTune||'road',damage:condition,backend:'Jolt Physics',gear:1,displayGear:'D1',rpm:850,throttle:0,clutch:1,load:0,shifting:false,shiftProgress:1,shiftId:0,directionBrake:false,handling};
 // A short, per-wheel memory of actual drive/brake demand. The default
 // solver exposes separate friction limits, so Touring budgets remaining
 // lateral grip from measured longitudinal usage. Stock stays independent.
 const tyres=wheelDefinitions.map(()=>({use:0,capacity:0,alpha:1}))
 const tyreContacts=new J.VehicleConstraintCallbacksJS();
 tyreContacts.OnPreStepCallback=tyreContacts.OnPostCollideCallback=tyreContacts.OnPostStepCallback=()=>{};
 tyreContacts.GetCombinedFriction=(i,direction,tire,bodyPointer,subShapePointer)=>{
  const cache=surfaces[i],other=J.wrapPointer(bodyPointer,J.Body),bodyID=other.GetID().GetIndexAndSequenceNumber();
  const entry=colliderMaterials.get(bodyID),subShape=entry?.mesh?J.wrapPointer(subShapePointer,J.SubShapeID):null;
  const shape=subShape?subShape.GetValue():-1;
  if(cache.body!==bodyID||cache.shape!==shape||simulationTime>=cache.until){
   const point=wheels[i].GetContactPosition();cache.point.x=point.GetX();cache.point.y=point.GetY();cache.point.z=point.GetZ();
   let material=entry?.mesh?CONTACT_MATERIALS[entry.mesh.GetTriangleUserData(subShape)]||'terrain':entry?.material||'terrain';
   if(material==='terrain')material=surfaceAt?.(cache.point,wheels[i].GetContactNormal().GetY())||'dirt';
   cache.retention=material==='asphalt'?retention(cache.point.x,cache.point.z):0;
   cache.material=material;cache.body=bodyID;cache.shape=shape;cache.until=simulationTime+.05;handling.surfaceQueries++;handling.surfaces[i]=material;
  }
  if(touring&&direction===J.ETireFrictionDirection_Lateral){
   const t=tyres[i]
   // A force envelope takes distance to build, but cannot push through
   // a reversal. The native contact solver still determines force sign.
   t.capacity+=(tire-t.capacity)*t.alpha
   // During brake lock, the contact first slides almost lengthwise.
   // As the slip angle grows, the friction vector turns sideways too.
   // Leave the sign and the actual impulse to Jolt on each substep.
   const w=wheels[i]
   const lock=w.mBrakeImpulse>0?Math.min(1,Math.max(0,(w.mLongitudinalSlip-.45)/.55)):0
   const scrub=lock ? .35*t.use*lock/(1+(w.mLateralSlip/.06)**2) : 0
   const available=Math.sqrt(Math.max(.16,1-t.use*t.use))*(1-scrub)
   return Math.min(tire,t.capacity+.035)*cache.grip*available
  }
  return tire*cache.grip;
 };
 tyreContacts.SetVehicleConstraint(vehicle);
 function reset(){for(const t of tyres){t.capacity=t.use=0;t.alpha=1}resetCoupling();contacts.reset();controls.reset();assists.reset();for(let i=0;i<4;i++)wheels[i].GetSettings().mMaxBrakeTorque=brakeTorques[i];lastBodyGroundContact=-Infinity;controller.SetDriverInput(0,0,1,0);transmission.mClutchStrength=nominalClutchStrength;transmission.Set(1,1);engine.SetCurrentRPM(850);state.throttle=0;state.directionBrake=false;handling.forwardG=handling.rightG=0;handling.airborneSeconds=0;handling.slipAngle=0;handling.handbrake=0;handling.groundedWheels=0;for(let i=0;i<4;i++){wheels[i].SetAngularVelocity(0);wheels[i].SetRotationAngle(0);surfaces[i].until=0;surfaces[i].body=-1;surfaces[i].shape=-1;surfaces[i].material='terrain';handling.loads[i]=1;surfaces[i].grip=.9;surfaces[i].retention=0;}updateState();}
 function updateState(){const gear=transmission.GetCurrentGear();if(gear!==state.gear)state.shiftId++;Object.assign(state,{gear,displayGear:gear===0?'N':gear<0?'R':`D${gear}`,rpm:engine.GetCurrentRPM(),clutch:transmission.GetClutchFriction()*transmission.mClutchStrength/nominalClutchStrength,shifting:transmission.IsSwitchingGear(),shiftProgress:transmission.IsSwitchingGear()?.5:1,load:Math.abs(controller.GetForwardInput())});}
 function input(dt,speed,keys){
  const velocity=raw.GetLinearVelocity(),orientation=raw.GetRotation(),qx=orientation.GetX(),qy=orientation.GetY(),qz=orientation.GetZ(),qw=orientation.GetW();
  const vx=velocity.GetX(),vy=velocity.GetY(),vz=velocity.GetZ(),lateral=vx*(1-2*(qy*qy+qz*qz))+vy*2*(qx*qy+qw*qz)+vz*2*(qx*qz-qw*qy);
  // Limit normal cornering roll. A car already upside down after a fall
  // must be allowed to land so the world's grounded recovery can run.
  if(touring){
   const upright=1-2*(qx*qx+qz*qz),guard=upright>(tiltGuard?.42:.80);
   if(guard!==tiltGuard){tiltGuard=guard;vehicle.SetMaxPitchRollAngle(guard?tiltLimit:Math.PI);}
  }
  handling.slipAngle=Math.atan2(lateral,Math.max(2,Math.abs(speed)));
  const axes=readVehicleInput(keys),input=controls.update(dt,axes,speed,handling.slipAngle);
  // Actual motor torque is limited through the Jolt controller. A bent
  // steering rack only pulls while rolling and can still be countersteered.
  input.throttle*=condition.wrecked?0:1-.72*condition.engine;
  const bias=condition.pull*Math.min(1,Math.abs(speed)/5);
  const steer=Math.max(-1,Math.min(1,input.steering+bias)),angle=Math.abs(steer)*HANDLING.maxSteer;
  for(let i=0;i<2;i++){const settings=wheels[i].GetSettings(),inner=(steer<0&&i===0)||(steer>0&&i===1);settings.mMaxSteerAngle=angle>.0001?Math.atan(wheelbase/(wheelbase/Math.tan(angle)+(inner?-track/2:track/2)))/Math.abs(steer):HANDLING.maxSteer;}
  let rolling=0;const wet=wetness(),cover=snow(),blend=1-Math.exp(-dt*12),horizontalSpeed=Math.hypot(vx,vz);
  for(let i=0;i<4;i++){const cache=surfaces[i],surface=surfaceResponse(cache.material,wet,cover,cache.response);
   // A loaded tyre sheds water in the gutter and recovers progressively on
   // the crown. Limit the change on ice, at low speed and on dry asphalt.
   const water=(cache.retention||0)*wet*wet*(1-cover)*Math.min(1,Math.abs(speed)/18);
   // Impulses are from the last Jolt substep (two per tick). Smooth
   // road seams for 65 ms. The native solver still releases airborne tyres.
   const load=dt>0&&wheels[i].HasContact()?wheels[i].GetSuspensionLambda()*8/(mass*9.81*dt):1;
   handling.loads[i]+=(Math.min(load,3)-handling.loads[i])*(1-Math.exp(-dt/.065));
   const normal=tune.progressiveSteering?tyreLoadFactor(handling.loads[i]):1;
   const standing=cache.material==='asphalt'?wet*wet*(1-cover)*Math.min(1,horizontalSpeed/26)**2:0;
   const friction=surface.grip*normal*(1-.10*water-.058*standing);
   if(touring){
    const w=wheels[i],t=tyres[i],ground=w.HasContact()
    const used=ground?Math.abs(w.GetLongitudinalLambda())/Math.max(3,w.GetSuspensionLambda()*cache.grip*1.12):0
    // Retain some lateral authority under sustained drive torque on the
    // wider compound. Brake lock still uses the full friction budget.
    const limit=tune.sport&&!w.mBrakeImpulse ? .68 : .9
    const use=Math.min(limit,used)*Math.max(0,Math.min(1,(horizontalSpeed-2)*.25))
    t.use+=(use-t.use)*(1-Math.exp(-dt*(use>t.use?26:13)))
    const distance=.36/(1+4*Math.abs(w.mLateralSlip))
    t.alpha=1-Math.exp(-Math.max(5,horizontalSpeed)*dt*.5/distance)
    if(!ground)t.capacity=0
   }
   cache.grip+=(friction-cache.grip)*blend;
   // Displacing a film of water costs energy even without a loss of grip.
   cache.rolling=surface.rolling+(cache.material==='asphalt'?.006*wet*(1-cover):0)+Math.max(water,0)*.006;handling.grip[i]=cache.grip;if(wheels[i].HasContact())rolling+=cache.rolling*.25;}
  const horizontal=horizontalSpeed,magnitude=Math.hypot(vx,vy,vz);
  if(magnitude>.05){const air=HANDLING.airDrag*magnitude,ground=horizontal>.05?mass*9.81*rolling/horizontal:0;force.Set(-vx*(air+ground),-vy*air,-vz*(air+ground));raw.AddForce(force);}
  state.throttle=input.throttle;state.directionBrake=input.directionBrake;handling.steer=steer;handling.handbrake=input.handbrake;
  const angular=raw.GetAngularVelocity(),com=raw.GetCenterOfMassPosition();
  // An occupied left seat loads the suspension at its measured lateral offset.
  // Apply weight and the matching moment, leaving the original tune untouched.
  if(seatLoad){
    const weight=seatLoad*9.81;
    force.Set(0,-weight,0);raw.AddForce(force);
    force.Set(-.4*weight*2*(qx*qz-qw*qy),0,.4*weight*(1-2*(qy*qy+qz*qz)));
    raw.AddTorque(force);
  }
  for(let i=0;i<4;i++){
   const w=wheels[i],sample=assistWheels[i];sample.contact=w.HasContact();sample.grip=surfaces[i].grip;sample.spin=w.GetAngularVelocity()*wheelDefinitions[i].radius;sample.rolling=0;
   if(sample.contact){
    const point=w.GetContactPosition(),axis=w.GetContactLongitudinal(),dx=point.GetX()-com.GetX(),dy=point.GetY()-com.GetY(),dz=point.GetZ()-com.GetZ();
    sample.rolling=(vx+angular.GetY()*dz-angular.GetZ()*dy)*axis.GetX()+(vy+angular.GetZ()*dx-angular.GetX()*dz)*axis.GetY()+(vz+angular.GetX()*dy-angular.GetY()*dx)*axis.GetZ();
   }
  }
  const assisted=assists.update(dt,input,assistWheels);
  for(let i=0;i<4;i++)wheels[i].GetSettings().mMaxBrakeTorque=brakeTorques[i]*assisted.brakeScales[i];
  if(touring){
   applyTouringDrive(dt,axes,input,assisted,steer,speed,horizontalSpeed,wet,cover);
   return;
  }
  // Disengage the clutch progressively while the rear parking brake is held.
  // Otherwise the automatic idle governor drives through the differential
  // against a locked wheel, keeping the car rolling even at zero throttle.
  // Jolt still solves all wheel braking, tyre slip and chassis impulses.
  transmission.mClutchStrength=condition.wrecked?0:nominalClutchStrength*(1-input.handbrake)**2;
  controller.SetDriverInput(input.throttle*(1-assisted.tractionCut),steer,input.brake,input.handbrake);body.wakeUp();
 }
 function applyTouringDrive(dt,axes,input,assisted,steer,speed,horizontalSpeed,wet,cover){
  // Open the clutch before locking the rear wheels. Ignore free engine
  // speed for upshifts until the driveline carries load again.
  const pull=axes.handbrake>.045
  shiftHold=pull?.44:Math.max(0,shiftHold-dt)
  const releasing=shiftHold>0&&!pull
  const targetClutch=pull?0:Math.max(0,1-1.3*input.handbrake)
  coupling=targetClutch<coupling?targetClutch:Math.min(targetClutch,coupling+dt*(releasing?4.5:8))
  // Ordinary automatic in Touring. On a light pedal, shift before the
  // engine winds out. Leave enough headroom after each ratio change to
  // avoid downshifting again when easing into the throttle.
  const demand=Math.min(1,Math.abs(input.throttle))
  // Reserve kickdown and extra torque for deliberate forward acceleration.
  // At full pedal even the widest ratio change lands above the downshift RPM.
  const kick=Math.max(0,(input.throttle-.6)/.4)
  const shiftUp=2300+1640*demand*demand+(tune.sport?1460:660)*kick
  let gear=transmission.GetCurrentGear()
  // Ease into passing kickdown from 58 to 68 km/h. At lower speeds a
  // second downshift under load can break rear grip leaving a wet hairpin.
  const passing=kick*Math.max(0,Math.min(1,(horizontalSpeed-16)/3))
  const shiftDown=1100+400*demand*demand+(tune.sport?1750:gear>=4?1500:850)*passing
  transmission.mShiftUpRPM=shiftHold>0?5799:shiftUp
  transmission.mShiftDownRPM=shiftHold>0&&horizontalSpeed>1?650:shiftDown
  // Choose a lower gear while unloaded, without overriding a shift in progress.
  if(shiftHold>0&&coupling<.2&&gear>1&&speed>=0&&!transmission.IsSwitchingGear()){
   let lower=gear
   while(lower>1&&horizontalSpeed*gearRPM[lower]<(lower===2?1920:2900)&&horizontalSpeed*gearRPM[lower-1]<4150)lower--
   if(lower!==gear){transmission.Set(lower,1);gear=lower}
  }
  const revs=engine.GetCurrentRPM(),roadRPM=horizontalSpeed*(gearRPM[Math.abs(gear)]||gearRPM[1])
  const freeTarget=Math.max(2550,Math.min(5020,roadRPM+980))
  // The engine runs under its own inertia. Taper the unloaded throttle
  // near a road-speed-dependent ceiling instead of bouncing off redline.
  const limit=Math.min(1,Math.max(0,(freeTarget-revs)/580))
  // The automatic waits for the driven wheels to hook up. A short
  // torque reduction lets Jolt change ratios without forcing a gear.
  const lifting=gear>0&&gear<5&&speed>0&&shiftHold===0&&coupling>.98&&
    handling.groundedWheels===4&&Math.abs(handling.slipAngle)<.075&&
    revs>shiftUp&&roadRPM>shiftUp*.95&&!transmission.IsSwitchingGear()
  unload+=((lifting?1:0)-unload)*(1-Math.exp(-dt*(lifting?30:14)))
  // Avoid the extra torque while the driven wheels are digging into mud.
  const mud=surfaces[2].material==='mud'&&surfaces[3].material==='mud';
  // Limit first-gear wheelspin on standing water. Blend back into
  // the full rated curve once the launch is traction-independent.
  const launch=tune.sport?Math.min(1,Math.max(wet,cover))*Math.max(0,Math.min(1,(19-horizontalSpeed)/6)):0
  engine.mMaxTorque=tune.torquePer1100kg*(1+(mud||tune.sport?0:.065*kick*coupling)-launch*(72/552))
  const pedal=input.throttle*(1-assisted.tractionCut*(mud?1.6:1))*(1-.79*unload)
  const matching=releasing&&speed>1&&!input.brake&&pedal>=0&&gear>0
    ?Math.min(.74,Math.max(0,(roadRPM-revs-90)/900))*(1-coupling):0
  const engineInput=condition.wrecked?0:matching>0?Math.max(matching,pedal):pedal*(coupling+(1-coupling)*limit)
  const overrun=speed>3&&gear>0&&!shiftHold?Math.max(0,1-Math.abs(pedal)*6)*Math.min(1,(speed-3)/4):0
  // Ease engine drag in top gear when lifting to cruise. Keep the
  // shorter ratios useful for holding the car back on a descent.
  const drag=gear===1?.19:gear===2?.13:gear===3?.04:-Math.min(.08,damping);
  engine.mAngularDamping=damping+overrun*drag+(1-coupling)*(.19+Math.min(.75,Math.max(0,(revs-freeTarget)/1500)))
  transmission.mClutchStrength=condition.wrecked?0:nominalClutchStrength*coupling*coupling
  controller.SetDriverInput(engineInput,steer,input.brake,input.handbrake);body.wakeUp();
 }
 const wheelRight=vec(1,0,0),wheelUp=vec(0,1,0);
 const telemetry={wheels:wheelDefinitions.map(d=>({radius:d.radius,connection:{x:d.x,y:config.connectionY??-.2,z:d.z},axle:{x:0,y:0,z:0},orientation:{x:0,y:0,z:0,w:1}}))};
 function wheelState(){
  for(let i=0;i<4;i++){
   const w=wheels[i],out=telemetry.wheels[i],m=vehicle.GetWheelLocalTransform(i,wheelRight,wheelUp);
   const axle=m.GetTranslation(),orientation=m.GetQuaternion();
   out.axle.x=axle.GetX();out.axle.y=axle.GetY();out.axle.z=axle.GetZ();
   out.orientation.x=orientation.GetX();out.orientation.y=orientation.GetY();out.orientation.z=orientation.GetZ();out.orientation.w=orientation.GetW();
   out.steering=w.GetSteerAngle();out.rotation=-w.GetRotationAngle();out.suspensionLength=w.GetSuspensionLength();out.contact=w.HasContact();
  }
  return telemetry;
 }
 const soundWheels=wheelDefinitions.map(()=>({contact:false,suspensionLength:0,point:{x:0,y:0,z:0},normalY:1,slip:0,spin:0,roll:0,sideSlip:0,scrub:0,slipPower:0,loadShare:0,material:'terrain'}));
 function wheelAudio(){
  const speed=raw.GetLinearVelocity(),angular=raw.GetAngularVelocity(),com=raw.GetCenterOfMassPosition();
  const vx=speed.GetX(),vy=speed.GetY(),vz=speed.GetZ(),wx=angular.GetX(),wy=angular.GetY(),wz=angular.GetZ(),cx=com.GetX(),cy=com.GetY(),cz=com.GetZ();
  for(let i=0;i<4;i++){
   const w=wheels[i],s=soundWheels[i];
   s.contact=w.HasContact();s.suspensionLength=w.GetSuspensionLength();s.slip=s.roll=s.sideSlip=s.scrub=s.loadShare=s.slipPower=0;
   const rim=w.GetAngularVelocity()*wheelDefinitions[i].radius;s.spin=Math.abs(rim);
   if(!s.contact){s.material='terrain';continue;}
   const p=w.GetContactPosition(),floor=w.GetContactPointVelocity(),forward=w.GetContactLongitudinal(),right=w.GetContactLateral();
   s.point.x=p.GetX();s.point.y=p.GetY();s.point.z=p.GetZ();s.normalY=w.GetContactNormal().GetY();
   const dx=s.point.x-cx,dy=s.point.y-cy,dz=s.point.z-cz;
   const x=vx+wy*dz-wz*dy-floor.GetX(),y=vy+wz*dx-wx*dz-floor.GetY(),z=vz+wx*dy-wy*dx-floor.GetZ();
   const run=x*forward.GetX()+y*forward.GetY()+z*forward.GetZ(),cross=x*right.GetX()+y*right.GetY()+z*right.GetZ();
   s.roll=Math.hypot(run,cross);s.sideSlip=Math.abs(cross);s.scrub=Math.hypot(run-rim,cross);
   s.loadShare=Math.max(0,Math.min(1,w.GetSuspensionLambda()/(mass*9.81*sim.timestep*.5)));
   // Tangential energy dissipated per second at this patch (watts).
   // Jolt reports impulses over the last of two collision substeps.
   s.slipPower=(Math.abs(w.GetLongitudinalLambda()*(run-rim))+Math.abs(w.GetLateralLambda()*cross))*2/sim.timestep;
   s.slip=Math.min(1,Math.max(0,(Math.abs(w.mLongitudinalSlip)-.14)*1.7,(Math.abs(w.mLateralSlip)-.12)*2));s.material=surfaces[i].material;
  }
  return soundWheels;
 }
 const statics=new Set(),staged=new Set();
 // Creating a collision mesh crosses the JS/WASM boundary thousands of
 // times. Prepare it incrementally without adding its body to the simulation.
 function* prepareCollider(d){
  const temps=[],keep=o=>(temps.push(o),o);let shape;
  try{
   if(d.kind==='box')shape=keep(new J.BoxShapeSettings(keep(new J.Vec3(...d.data)),.01));
   else if(d.kind==='sphere')shape=keep(new J.SphereShapeSettings(d.data));
   else{
    shape=keep(new J.MeshShapeSettings());const {v:verts,i:indices,tags}=d.data;shape.mPerTriangleUserData=!!tags;
    yield* uploadJoltMesh(J,shape,verts,indices,tags);
    shape.Sanitize();yield;
   }
   const result=keep(shape.Create());if(result.HasError())throw Error(result.GetError().c_str());
   if(d.kind==='mesh')yield;
   const bc=keep(new J.BodyCreationSettings(result.Get(),setP(d.position),setQ(d.rotation),J.EMotionType_Static,0));bc.mFriction=d.friction;
   const b=bi.CreateBody(bc);colliderMaterials.set(b.GetID().GetIndexAndSequenceNumber(),{material:d.material,mesh:d.kind==='mesh'&&d.data.tags?J.castObject(b.GetShape(),J.MeshShape):null});staged.add(b);return b;
  }finally{for(const t of temps.reverse())J.destroy(t);}
 }
 function activateCollider(b){if(!staged.has(b))throw Error('Collision body was not prepared');bi.AddBody(b.GetID(),J.EActivation_DontActivate);staged.delete(b);statics.add(b);return b;}
 function discardCollider(b){if(staged.delete(b)){colliderMaterials.delete(b.GetID().GetIndexAndSequenceNumber());bi.DestroyBody(b.GetID());}}
 function createCollider(d){const task=prepareCollider(d);let result;do{result=task.next();}while(!result.done);return activateCollider(result.value);}
 function removeCollider(b){colliderMaterials.delete(b.GetID().GetIndexAndSequenceNumber());bi.RemoveBody(b.GetID());bi.DestroyBody(b.GetID());statics.delete(b);}
 const acceleration=new Vector3();
 function wheelImpacts(before,dt){
  const after=raw.GetLinearVelocity(),change=Math.hypot(after.GetX()-before.x,after.GetY()-before.y,after.GetZ()-before.z);
  // Convert delta-v in world space before projecting it onto the car.
  // Differencing local forward speeds alone loses sustained cornering.
  const q=raw.GetRotation();
  inverse.set(q.GetX(),q.GetY(),q.GetZ(),q.GetW()).invert();
  acceleration.set(after.GetX()-before.x,after.GetY()-before.y,after.GetZ()-before.z)
   .applyQuaternion(inverse).multiplyScalar(1/(dt*9.81)).clampScalar(-1,1);
  handling.forwardG=-acceleration.z;handling.rightG=acceleration.x;
  if(change<.85)return;
  for(let i=0;i<4;i++){
   const w=vehicle.GetWheel(i);if(!w.HasContact())continue;
   let material=colliderMaterials.get(w.GetContactBodyID().GetIndexAndSequenceNumber())?.material||'terrain';
   if(material==='terrain')material=surfaceAt?.(read(w.GetContactPosition()),w.GetContactNormal().GetY());
   if(!['metal','rock','concrete','wood'].includes(material))continue;
   contacts.observe({material,kind:'tyre',normalSpeed:Math.min(change,Math.hypot(before.x,before.y,before.z)),tangentSpeed:0,normalY:1,pan:Math.sign(wheelDefinitions[i].x)*.6});
  }
 }
 const sim={createCollider,prepareCollider,activateCollider,discardCollider,removeCollider,timestep:1/60,step(){const before=read(raw.GetLinearVelocity());contacts.beginStep(this.timestep);simulationTime+=this.timestep;strongest=null;world.Step(this.timestep,2);
   // Both substeps can report multiple adjacent triangles for one strike.
   debris.tick(simulationTime);
   if(strongest){
     const revision=condition.revision;
     damage.apply(strongest);
     if(condition.revision!==revision)debris.emit(condition.last,raw,simulationTime,condition.revision);
   }
   handling.groundedWheels=0;for(const w of wheels)if(w.HasContact())handling.groundedWheels++;handling.airborneSeconds=handling.groundedWheels?0:handling.airborneSeconds+this.timestep;wheelImpacts(before,this.timestep);updateState();},free(){debris.clear();system.SetContactListener(0);J.destroy(contactListener);system.RemoveStepListener(listener);system.RemoveConstraint(vehicle);J.destroy(listener);vehicle.Release();J.destroy(tyreContacts);for(const b of statics)removeCollider(b);for(const b of staged)discardCollider(b);bi.RemoveBody(id);bi.DestroyBody(id);for(const o of owned.reverse()){if(o===box)o.Release();else J.destroy(o);}J.destroy(world);}};
 return {sim,body,contacts,damage,debris,wheelAudio,vehicle:{setPassengerLoad:kg=>{seatLoad=Math.min(95,Math.max(0,kg));},hasGroundContact:()=>handling.groundedWheels>0||simulationTime-lastBodyGroundContact<.15,wheelIsInContact:i=>vehicle.GetWheel(i).HasContact(),wheelContactPoint:i=>read(vehicle.GetWheel(i).GetContactPosition())},wheelDefinitions,wheelState,drivetrain:{state,reset},input};
}
