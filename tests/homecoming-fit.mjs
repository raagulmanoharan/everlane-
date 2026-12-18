import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {createPerformance,entryAt} from '../src/passenger-performance.js';
import {frontDoor,seatInFrame,shadowGlass} from '../src/homecoming-door.js';
import {ENTRY_SECONDS} from '../src/homecoming.js';

globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
async function asset(name){
  const b=fs.readFileSync('public/assets/'+name+'.glb');
  return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');
}
const {scene:man,animations}=await asset('homecoming/west-reach');
const {scene:car}=await asset('uploaded-car');
const V=(...a)=>new T.Vector3(...a),perf=createPerformance(man);
assert.equal(animations.length,0);
assert.ok(Object.keys(perf.rig.bones).length>=80);
const body=car.getObjectByName('Vehicle_Body'),glass=car.getObjectByName('Weather_Glass');
const mirror=new T.Group(),origin=V(-.96,1,-.52);
mirror.position.copy(origin);car.add(mirror);
car.updateMatrixWorld(true);
const a=body.geometry.index,b=glass.geometry.index;
const door=frontDoor(car,mirror);
const angle=entryAt(2.1).angle;
assert.ok(angle>1&&angle<1.12);
door.set(angle);
assert.equal(body.geometry.index.count+car.getObjectByName('Vehicle_Body · nearside').geometry.index.count,a.count);
assert.equal(b.count-glass.geometry.index.count,12);
assert.ok(mirror.getWorldPosition(V()).distanceTo(origin)>.28);
door.set(0);
assert.equal(body.geometry.index,a);assert.equal(glass.geometry.index,b);
assert.ok(mirror.position.distanceTo(origin)<.00001);
door.set(.8);door.dispose();
assert.equal(body.geometry.index,a);assert.equal(mirror.parent,car);
assert.equal(car.getObjectByName('West Reach · nearside hinge'),undefined);
const shade=shadowGlass(car);
assert.equal(shade.update(.99,true),true);assert.equal(shade.update(.99,false),false);
shade.dispose();

const point=name=>man.getObjectByName('Bip01_'+name).getWorldPosition(V());
const track=['Head','L_Foot','R_Foot','L_Hand','R_Hand','L_Forearm','R_Forearm'];
// Actual swept interior pull, in the closed door's coordinates.
const pull=Array.from({length:106},(_,i)=>{
  const vertices=[0,1,2].map(k=>body.localToWorld(V().fromBufferAttribute(body.geometry.attributes.position,a.getX((12029+i)*3+k))));
  return new T.Triangle(...vertices);
});
const peak={},ray=new T.Raycaster();
body.material.side=T.DoubleSide;
for(const place of [V(-2.75,.045,.16),V(-3.6,-.045,-3),V(-2.45,.043,4.7)]){
  const heading=-2.63,walk=perf.plan(place,heading),last={};
  const soles=[point('L_Foot'),point('R_Foot')];
  let hailHeight=0;
  for(let frame=-120;frame<60*(walk+2.592+ENTRY_SECONDS+8);frame++){
    const time=frame/60,entry=time-walk-2.592,seat=entry-ENTRY_SECONDS;
    const [phase,t]=time<0?['waiting',2+time]:entry<0?['approach',time]:seat<0?['entry',entry]:['riding',seat];
    const angle=perf.update(1/60,phase,t,{origin:{point:place,heading},wave:time<0?1:0});
    assert.ok(angle>=0&&angle<=1.075);
    man.updateMatrixWorld(true);
    if(phase==='waiting'){
      for(const [i,side] of ['L_Foot','R_Foot'].entries()){
        const p=point(side);
        if(frame===-120)soles[i].copy(p);
        assert.ok(p.distanceTo(soles[i])<.003,'sole moves during the greeting '+t);
      }
      hailHeight=Math.max(hailHeight,point('R_Hand').y-place.y);
    }
    if(frame===0)assert.ok(hailHeight>1.37&&hailHeight<1.58,'one shoulder-height signal '+hailHeight);
    if(phase==='entry'&&t>.04&&t<2.07){
      const support=t<1.08?'R_Foot':t<1.58?'L_Foot':t<2.06?'R_Foot':'L_Foot';
      assert.ok(point(support).distanceTo(last[support])<.001,'shoe should stay planted '+support+' '+t);
    }
    for(const name of track){
      const p=point(name);
      const distance=last[name]?p.distanceTo(last[name]):0;
      peak[name]=Math.max(distance,peak[name]||0);
      assert.ok(distance<.081,name+' discontinuity '+phase+' '+t+' '+distance);
      last[name]=p;
    }
    // Measure in the moving panel's space. A wrist near a fixed world
    // coordinate can look plausible in a still and skate away as it opens.
    if(phase==='entry'){
      const hinge=V(-.867,.72,-.806);
      const local=n=>point(n).sub(hinge).applyAxisAngle(V(0,1,0),angle).add(hinge);
      if(t>.46&&t<.69){
        assert.ok(local('R_Finger2').distanceTo(V(-.91,.921,.27))<.021,'lost exterior latch');
        assert.ok(local('R_Finger22').y<.895,'fingers must curl under latch');
      }
      if(t>4.22&&t<5.04){
        const tip=local('L_Finger22');
        const gap=Math.min(...pull.map(tri=>tri.closestPointToPoint(tip,V()).distanceTo(tip)));
        // Last joint, roughly two centimetres behind the actual fingertip.
        assert.ok(gap<.025,'lost interior pull '+t+' '+gap);
        assert.ok(point('R_Hand').y<.83,'free hand should settle on the thigh');
      }
    }
    if(phase==='approach'&&Math.abs(t-walk-1)<.01){
      assert.ok(last.Head.x<-.96&&last.Head.y<1.31,'bend to meet the window');
    }
    if(phase==='entry'&&Math.abs(t-3.35)<.009||phase==='riding'&&frame%30===0){
      const h=last.Head;
      ray.set(V(h.x,1.7,h.z),V(0,-1,0));
      const roof=ray.intersectObject(body).find(hit=>hit.point.y>1.25);
      assert.ok(roof,'roof clearance must be measured under actual sedan');
      const skull=new T.Box3().setFromObject(man.getObjectByName('Mesh_1'),true);
      assert.ok(skull.max.y<roof.point.y,'head penetrated roof at '+t);
    }
    if(phase==='riding'){
      assert.equal(man.rotation.y,0,'must face windscreen regardless of roadside angle');
      for(const f of [last.L_Foot,last.R_Foot]){
        assert.ok(f.y>.403&&f.y<.45&&f.z<-.55,'foot must stay in footwell');
      }
      if(t>=5.06){
        assert.ok(last.L_Hand.distanceTo(last.R_Hand)>.21,'hands back on lap at the end of the line');
      }
      if(t>=1.4&&t<3.56){
        assert.ok(last.L_Hand.distanceTo(last.R_Hand)<.105,t+" "+last.L_Hand.distanceTo(last.R_Hand));
        assert.ok(last.R_Hand.y>.765,t+' '+last.R_Hand.toArray());
      }
    }
  }
}
const camera=new T.PerspectiveCamera(76,16/9,.01,200);
camera.position.set(.4,1.26,.02);
camera.lookAt(-.39,1.19,0);
assert.equal(seatInFrame(car,camera),true);
camera.lookAt(.4,1.26,-30);
assert.equal(seatInFrame(car,camera),false);
assert.equal(seatInFrame(car,camera,{sees:()=>true}),true);
console.log('Fitted door and mirror, left and right approaches, motion continuity, headroom and seat visibility passed.',peak);
