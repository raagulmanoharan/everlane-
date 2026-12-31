import * as THREE from 'three';
import {MeshBasicNodeMaterial} from 'three/webgpu';
import {Fn,vec2,vec4,float,uv,abs,length,max,min,smoothstep,exp,dot,reference} from 'three/tsl';
import {live} from './render/surface-nodes.js';

/** One soft contact draw fitted to actual tyre contacts, including bridge decks. */
export function createContactShadow(scene,world){
  // The mobile renderer omits the sun shadow map. Carry the soft footprint
  // under the full rear overhang (the lenses sit at z=2.40 m), with enough
  // room for the falloff to reach zero before the edge of the plane.
  const mobile=world.mobile,width=mobile?2.8:2.4,depth=mobile?5.8:5.2;
  const geometry=new THREE.PlaneGeometry(width,depth,4,8);geometry.rotateX(-Math.PI/2);
  const original=geometry.attributes.position.array.slice();
  const uniforms={strength:{value:.61},tyres:{value:Array.from({length:4},()=>new THREE.Vector3(0,0,0))}};
  const material=new MeshBasicNodeMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
  material.uniforms=uniforms;
  material.colorNode=Fn(()=>{
    const local=uv().sub(.5).mul(vec2(width,-depth));
    const edge=abs(local).sub(mobile?vec2(.86,2.34):vec2(.80,2.19));
    const bodyDistance=length(max(edge,0)).add(min(max(edge.x,edge.y),0));
    const alpha=float(1).sub(smoothstep(-.09,mobile ? .50 : .36,bodyDistance))
      .mul(live(uniforms.strength)).mul(mobile?1.46:1.27).toVar();
    const patch=mobile?vec2(.225,.38):vec2(.264,.46);
    for(let i=0;i<4;i++){
      const tyre=reference('value.'+i,'vec3',uniforms.tyres),d=local.sub(tyre.xy).div(patch);
      alpha.addAssign(exp(dot(d,d).mul(-2)).mul(.76).mul(tyre.z));
    }
    return vec4(0,0,0,min(.94,alpha));
  })();
  const mesh=new THREE.Mesh(geometry,material);mesh.name='Vehicle ground contact';mesh.frustumCulled=false;mesh.visible=false;scene.add(mesh);
  const forward=new THREE.Vector3(),contacts=Array.from({length:4},()=>new THREE.Vector3());let contactCount=0;
  return {mesh,get state(){return {contactCount,drawCalls:mesh.visible?1:0};},update(position,rotation,visible,vehicle){
    mesh.visible=visible;if(!visible)return;
    forward.set(0,0,1).applyQuaternion(rotation);const yaw=Math.atan2(forward.x,forward.z),c=Math.cos(yaw),s=Math.sin(yaw),p=geometry.attributes.position;
    let cx=0,cy=0,cz=0;contactCount=0;
    for(let i=0;i<4;i++){
      const u=material.uniforms.tyres.value[i];u.z=0;
      if(!vehicle?.wheelIsInContact(i))continue;
      const q=vehicle.wheelContactPoint(i),point=contacts[contactCount++];point.set(q.x,q.y,q.z);cx+=q.x;cy+=q.y;cz+=q.z;
      const dx=q.x-position.x,dz=q.z-position.z;u.set(c*dx-s*dz,s*dx+c*dz,1);
    }
    if(vehicle&&!contactCount){mesh.visible=false;return;}
    if(contactCount){cx/=contactCount;cy/=contactCount;cz/=contactCount;}
    else{cx=position.x;cz=position.z;cy=world.driveSurfaceAt?.(cx,cz,position.y+1)?.surfaceY??world.groundHeightAt?.(cx,cz)??world.heightAt(cx,cz);}
    let xx=0,xz=0,zz=0,xy=0,zy=0;
    for(let i=0;i<contactCount;i++){const q=contacts[i],x=q.x-cx,z=q.z-cz,y=q.y-cy;xx+=x*x;xz+=x*z;zz+=z*z;xy+=x*y;zy+=z*y;}
    const det=xx*zz-xz*xz,slopeX=det>1.e-6?(xy*zz-zy*xz)/det:0,slopeZ=det>1.e-6?(zy*xx-xy*xz)/det:0;
    // Ordinary asphalt is a thin visual ribbon above terrain collision. Project
    // onto that ribbon once, without sampling terrain below elevated decks.
    const centerY=cy+slopeX*(position.x-cx)+slopeZ*(position.z-cz);
    const road=contactCount?world.driveSurfaceAt?.(position.x,position.z,centerY+.35):null;
    const lift=road&&Math.abs(road.surfaceY-centerY)<.14?Math.max(0,road.surfaceY-centerY):0;
    material.uniforms.strength.value=.61*(vehicle?Math.min(1,contactCount/3):1);
    for(let i=0;i<p.count;i++){const x=original[i*3],z=original[i*3+2],wx=position.x+c*x+s*z,wz=position.z-s*x+c*z;p.setXYZ(i,wx,cy+slopeX*(wx-cx)+slopeZ*(wz-cz)+lift+.012,wz);}
    p.needsUpdate=true;
  },dispose(){scene.remove(mesh);geometry.dispose();material.dispose();}};
}
