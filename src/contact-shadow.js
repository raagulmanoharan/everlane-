import * as THREE from 'three';

/** A small ground contact cue for the mobile path without dynamic shadow maps. */
export function createContactShadow(scene,world){
  const geometry=new THREE.PlaneGeometry(2.4,5.2,4,8);geometry.rotateX(-Math.PI/2);
  const original=geometry.attributes.position.array.slice();
  const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,
    uniforms:{strength:{value:.24}},
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 vUv;uniform float strength;void main(){vec2 p=(vUv-.5)*2.;float a=pow(max(0.,1.-dot(p,p)),1.5)*strength;gl_FragColor=vec4(0.,0.,0.,a);}'
  });
  const mesh=new THREE.Mesh(geometry,material);mesh.name='Vehicle ground contact';mesh.frustumCulled=false;mesh.visible=false;scene.add(mesh);
  const forward=new THREE.Vector3();
  return {update(position,rotation,visible){
    mesh.visible=visible;if(!visible)return;
    forward.set(0,0,1).applyQuaternion(rotation);const yaw=Math.atan2(forward.x,forward.z),c=Math.cos(yaw),s=Math.sin(yaw),p=geometry.attributes.position;
    material.uniforms.strength.value=.24*Math.max(0,1-Math.max(0,position.y-world.heightAt(position.x,position.z)-.15)*.8);
    for(let i=0;i<p.count;i++){const x=original[i*3],z=original[i*3+2],wx=position.x+c*x+s*z,wz=position.z-s*x+c*z;p.setXYZ(i,wx,world.heightAt(wx,wz)+.11,wz);}
    p.needsUpdate=true;
  },dispose(){scene.remove(mesh);geometry.dispose();material.dispose();}};
}
