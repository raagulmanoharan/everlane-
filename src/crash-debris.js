import Alea from 'alea';
import {Quaternion,Vector3} from 'three';

export const MAX_FRAGMENTS=20;

// Layer 2 interacts with stationary scenery only. Shattered glass cannot
// lift the chassis, foul a wheel cast or trigger a fresh body impact.
export function createCrashDebris(J,bi) {
  const pieces=[];
  let version=0;
  function retire(){
    const {body}=pieces.shift(),id=body.GetID();
    bi.RemoveBody(id);bi.DestroyBody(id);
    version++;
  }
  function clear(){while(pieces.length)retire();}
  function emit(hit,car,time,revision){
    if(hit.graze || hit.energy<14)return;
    const r=Alea('fragments',revision,hit.face),lamp=!!hit.brokenLights;
    const count=Math.min(14,2+Math.floor(hit.depth*9)+(lamp?4:0));
    const p=car.GetPosition(),q=car.GetRotation(),velocity=car.GetLinearVelocity();
    const rotation=new Quaternion(q.GetX(),q.GetY(),q.GetZ(),q.GetW());
    const out=new Vector3(hit.nx,hit.ny,hit.nz).applyQuaternion(rotation);
    const tangent=new Vector3(out.z,0,-out.x);
    if(tangent.lengthSq()<.01)tangent.set(1,0,0);
    tangent.normalize();
    const contact=new Vector3(hit.x,hit.y,hit.z).applyQuaternion(rotation);
    contact.add(new Vector3(p.GetX(),p.GetY(),p.GetZ())).addScaledVector(out,-.13);
    for(let i=0;i<count;i++){
      if(pieces.length>=MAX_FRAGMENTS)retire();
      const glass=lamp&&i%3!==0;
      const w=glass?.025+r()*.068:(i===0?.23:.055)+r()*.13;
      const h=glass?.012:.026,d=w*(.24+.44*r());
      const colour=glass?(hit.z>0?0xa1150b:0xb6c8c6):i%2?0x3a3838:0x664031;
      const size=new J.Vec3(w/2,h/2,d/2),box=new J.BoxShapeSettings(size,.003),shape=box.Create();
      const start=contact.clone().addScaledVector(tangent,(r()-.5)*.33);
      const at=new J.RVec3(start.x,start.y+r()*.07,start.z),orientation=new J.Quat(0,0,0,1);
      const settings=new J.BodyCreationSettings(shape.Get(),at,orientation,J.EMotionType_Dynamic,2);
      settings.mFriction=.72;settings.mRestitution=glass?.32:.18;
      settings.mAngularDamping=.45;settings.mMotionQuality=J.EMotionQuality_LinearCast;
      const v=new Vector3(velocity.GetX(),velocity.GetY(),velocity.GetZ()).multiplyScalar(.25);
      v.addScaledVector(out,-(.35+1.4*r())).addScaledVector(tangent,(r()-.5)*(3+hit.depth*8));
      v.y+=.7+r()*(1+hit.depth*2.2);
      const linear=new J.Vec3(v.x,v.y,v.z),angular=new J.Vec3(13*r(),24*r()-12,20*r()-10);
      settings.mLinearVelocity=linear;settings.mAngularVelocity=angular;
      const body=bi.CreateBody(settings);
      bi.AddBody(body.GetID(),J.EActivation_Activate);
      pieces.push({body,colour,w,h,d,expires:time+18});
      for(const obj of [settings,angular,linear,orientation,at,shape,box,size])J.destroy(obj);
      version++;
    }
  }
  function tick(time){while(pieces.length&&pieces[0].expires<=time)retire();}
  return {pieces,emit,tick,clear,get version(){return version;}};
}
