import {MathUtils,MeshBasicNodeMaterial,Vector3} from 'three/webgpu';
import {mix,normalViewGeometry,positionView,smoothstep,uniform,vec3} from 'three/tsl';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import glassUrl from './turn-glass.glb?url&inline';

// A single rounded mesh, lit in the same HDR pass as the road. Vary the
// opacity with the view so that the silhouette dissolves into the weather.
export async function createTurnGlass(scene){
  const {scene:model}=await new GLTFLoader().loadAsync(glassUrl);
  const mesh=model.children[0];
  const opacity=uniform(0),light=uniform(1);
  const normal=normalViewGeometry.normalize();
  const facing=normal.dot(positionView.negate().normalize()).clamp();
  const sky=smoothstep(-.55,.8,normal.y);
  const rim=facing.oneMinus().pow(2);
  const material=new MeshBasicNodeMaterial({transparent:true,depthWrite:false,fog:false});
  material.colorNode=mix(vec3(.13,.17,.21),vec3(1.48,1.37,1.18),sky).add(rim.mul(1.6)).mul(light);
  material.opacityNode=smoothstep(.02,.5,facing).mul(rim.mul(.65).add(.59)).mul(opacity);
  mesh.material.dispose();
  mesh.material=material;
  mesh.name='Turn glass';
  mesh.frustumCulled=false; // Include the material in opening shader compilation.
  scene.add(mesh);

  const direction=new Vector3(),toFork=new Vector3();
  let active=null,grade=0;
  function update(dt,car,turn,hidden,daylight){
    const entering=!active;
    if(hidden){active=null;opacity.value=0;}
    else if(turn)active=turn;
    if(!active){mesh.visible=false;return;}
    opacity.value=MathUtils.damp(opacity.value,turn?1:0,11,dt);
    if(!turn&&opacity.value<.01){active=null;mesh.visible=false;return;}
    mesh.visible=true;
    light.value=.48+.52*daylight;
    const {at,side}=active,sign=side==='right'?1:-1;
    const p=car.position;
    toFork.set(at.x-p.x,0,at.z-p.z);
    const distance=toFork.length(),far=MathUtils.smoothstep(distance,13,38);
    // Aim along the approach, then follow the nose through the junction
    // so that the marker cannot swing back towards a turn just passed.
    direction.set(0,0,-1).applyQuaternion(car.quaternion);
    // Retain the hill grade while filtering out the car's suspension pitch.
    grade=entering?direction.y:MathUtils.damp(grade,direction.y,5,dt);
    direction.y=0;
    direction.lerp(toFork.normalize(),far).normalize();
    const lead=12+5*far;
    mesh.position.copy(p).addScaledVector(direction,lead);
    mesh.position.x-=sign*direction.z*1.9;
    mesh.position.z+=sign*direction.x*1.9;
    mesh.position.y+=2.86+grade*lead;
    const yaw=Math.atan2(-direction.x,-direction.z);
    mesh.rotation.set(.56,yaw+sign*(.08+.08*far),0,'YXZ');
    mesh.scale.x=sign;
  }
  return {update};
}
