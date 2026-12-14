import * as THREE from 'three';
import {MeshBasicNodeMaterial} from 'three/webgpu';
import {uv,smoothstep,float,vec2,uniform} from 'three/tsl';
import Alea from 'alea';
import {noise2} from './render/surface-nodes.js';
import {MAX_FRAGMENTS} from './crash-debris.js';
import {createCrumple} from './vehicle-crumple.js';

// Trace each crack on the imported curved glass, in the cabin's own space.
// This stays on the windscreen in both cameras and in photo mode.
export function fracture(glass,side) {
  // The wheel and the driver's eye are on the right. Keep each strike
  // above the scuttle, outside the sight line straight down the road.
  const r=Alea('laminate',side),points=[],colours=[];
  const origin=side<0?new THREE.Vector2(-.083,1.11):new THREE.Vector2(.596,1.176);
  const probe=new THREE.Mesh(glass,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));
  const ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,0,1),0,.79);
  function project(p){
    ray.ray.origin.set(p.x,p.y,-1.03);
    return ray.intersectObject(probe,false)[0]?.point;
  }
  const polar=(a,l)=>new THREE.Vector2(Math.cos(a)*l,Math.sin(a)*l*.64);
  function line(a,b,light){
    const start=project(a),end=project(b);
    if(!start||!end)return;
    points.push(start,end);
    const tint=light*(.65+r()*.35);
    colours.push(tint,tint,tint*1.02,tint*.68,tint*.74,tint*.78);
  }
  for(let i=0;i<14;i++){
    const angle=i*2*Math.PI/14+r()*.27;
    let at=origin;
    const steps=3+Math.floor(9*r());
    for(let j=0;j<steps;j++){
      const tip=at.clone().add(polar(angle+(r()-.5)*.74,.013+r()*.022));
      line(at,tip,.87-j*.057);
      if(j&&r()<.4)line(at,at.clone().add(polar(angle+.67+r(),.02+.028*r())),.32);
      at=tip;
    }
  }
  for(let i=1;i<=4;i++){
    let a=origin.clone().add(polar(0,i*.013));
    for(let j=1;j<=17;j++){
      const b=origin.clone().add(polar(2*Math.PI*j/17,i*.013*(.83+r()*.34)));
      if(r()>.14*i)line(a,b,.64-i*.05);
      a=b;
    }
  }
  probe.material.dispose();
  const geo=new THREE.BufferGeometry().setFromPoints(points);
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colours,3));
  const mesh=new THREE.LineSegments(geo,new THREE.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.61,depthWrite:false}));
  mesh.name='Fractured laminate';mesh.renderOrder=25;
  return mesh;
}

function radiator(cabin){
  const material=new MeshBasicNodeMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,color:0xb6b5af});
  material.forceSinglePass=true;
  const clock=uniform(0),opacity=uniform(0);
  const q=uv().sub(.5),flow=noise2(q.mul(vec2(5,3)).sub(vec2(clock.mul(.18),clock.mul(.6))));
  material.opacityNode=float(1).sub(smoothstep(.015,.24,q.dot(q))).mul(flow).mul(opacity);
  const mesh=new THREE.InstancedMesh(new THREE.PlaneGeometry(),material,8);
  mesh.name='Coolant vapour';mesh.visible=false;mesh.frustumCulled=false;cabin.add(mesh);
  const transform=new THREE.Object3D();
  return function update(dt,damage,camera,speed){
    mesh.visible=damage.engine>.42;
    if(!mesh.visible)return;
    clock.value+=dt;
    opacity.value=.083*Math.min(1,(damage.engine-.42)*4)/(1+speed*.16);
    transform.quaternion.copy(cabin.quaternion).invert().multiply(camera.quaternion);
    const side=damage.pull<0?-1:1;
    for(let i=0;i<mesh.count;i++){
      const age=(clock.value*.52+i/mesh.count)%1;
      const span=(.24+.96*age)*Math.sin(Math.PI*age);
      transform.position.set(side*.37+Math.sin(i*3+age*3)*age*.15, .94+age*1.22,-1.88+age*(.25+Math.min(1,speed*.07)));
      transform.scale.set(span*.7,span,1);
      transform.updateMatrix();mesh.setMatrixAt(i,transform.matrix);
    }
    mesh.instanceMatrix.needsUpdate=true;
  };
}

export function createCrashVisuals(scene,cockpit){
  const {cabin,headlamps}=cockpit;
  const deform=createCrumple(cabin,headlamps);
  const glass=cabin.getObjectByName('Weather_Glass').geometry;
  const cracks=[],steam=radiator(cabin);
  // Torn corners and a curled lip on each piece of trim. Keep a single
  // instance batch, with small boxes as the physics proxies.
  const fragment=new THREE.BoxGeometry(),v=fragment.attributes.position;
  for(let i=0;i<v.count;i++){
    const x=v.getX(i),y=v.getY(i),z=v.getZ(i);
    v.setXYZ(i,x*(z>0?.59:1)+z*.26,y+x*z*2.4,z*(x<0?.52:1));
  }
  fragment.computeVertexNormals();
  const shards=new THREE.InstancedMesh(fragment,new THREE.MeshStandardMaterial({metalness:.36,roughness:.39}),MAX_FRAGMENTS);
  const matrix=new THREE.Matrix4(),scale=new THREE.Vector3(),pos=new THREE.Vector3(),rot=new THREE.Quaternion(),color=new THREE.Color();
  shards.name='Broken trim and glass';shards.visible=false;shards.frustumCulled=false;scene.add(shards);
  let mask=0,version=-1;
  return function update(dt,physics,camera,speed){
    const {damage,debris}=physics;
    deform(damage);
    if(mask!==damage.glass){
      mask=damage.glass;
      for(let i=0;i<2;i++){
        const broken=!!(mask&(1<<i));
        if(broken&&!cracks[i]){
          cracks[i]=fracture(glass,i?1:-1);
          cabin.add(cracks[i]);
        }
        if(cracks[i])cracks[i].visible=broken;
      }
    }
    steam(dt,damage,camera,speed);
    shards.count=debris.pieces.length;
    shards.visible=shards.count>0;
    if(!shards.visible)return;
    let changed=false;
    for(let i=0;i<shards.count;i++){
      const {body,w,h,d,colour}=debris.pieces[i];
      if(version!==debris.version)shards.setColorAt(i,color.setHex(colour));
      else if(!body.IsActive())continue;
      const p=body.GetPosition(),q=body.GetRotation();
      pos.set(p.GetX(),p.GetY(),p.GetZ());
      rot.set(q.GetX(),q.GetY(),q.GetZ(),q.GetW());
      shards.setMatrixAt(i,matrix.compose(pos,rot,scale.set(w,h,d)));changed=true;
    }
    if(version!==debris.version)shards.instanceColor.needsUpdate=true;
    version=debris.version;
    if(changed)shards.instanceMatrix.needsUpdate=true;
  };
}
