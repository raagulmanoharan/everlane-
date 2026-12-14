import * as THREE from 'three';
import {crosstownStreet} from '../src/crosstown-street.js';
import {readDrivingFrame} from './driving-readback.js';

// This file is injected only by the Vite test harness. Approach the existing
// tree across the carriageway, with a known speed and lateral offset.
export function installCrashTest({world,physics,car,camera,renderer,post,poses,cameras,render,toggleCamera}){
  const tree=crosstownStreet(world.county).solids.find(p=>p.id==='old-hill:tree:1');
  const step=()=>poses.step(1/60,new Set());
  const body=physics.body;
  const hits=[];
  return async name=>{
    if(name==='impact'){
      body.setTranslation({x:tree.x+.68,y:tree.y-tree.halfExtents[1]+1.3,z:tree.z+8});
      body.setRotation({x:0,y:0,z:0,w:1});
      body.setLinvel({x:0,y:0,z:0});body.setAngvel({x:0,y:0,z:0});physics.resetDrivetrain();
      poses.reset();
      for(let i=0;i<110;i++)step();
      if(physics.damage.revision)throw Error('Damage while stationary');
      body.setLinvel({x:0,y:0,z:-19});
      for(let i=0;i<55;i++){
        step();
        hits.push(...physics.audioState().impacts);
      }
      if(!physics.damage.panels.length)throw Error('No body strike at street tree '+JSON.stringify({tree,position:body.translation(),hits}));
      console.log('OPENING Crash '+JSON.stringify(physics.damage));
      toggleCamera('third-person');
    }else toggleCamera('cockpit');
    cameras.reset();post.resetMotion();
    // Move the inspection lens before all passes including the scene's
    // depth prepass. A cut after render can read back the last chase frame.
    const follow=cameras.update;
    if(name==='impact')cameras.update=(...args)=>{
      follow(...args);
      camera.position.copy(car.localToWorld(new THREE.Vector3(-4.02,2.19,-3.71)));
      camera.lookAt(car.localToWorld(new THREE.Vector3(0,.68,-.6)));
      camera.fov=45;camera.updateProjectionMatrix();camera.updateMatrixWorld();
    };
    try{render(0);}finally{cameras.update=follow;}
    const eye=car.worldToLocal(camera.position.clone()).toArray();
    console.log('OPENING Camera '+JSON.stringify(eye));
    return {hits,eye,damage:physics.damage,particles:physics.debris.pieces.length,
      image:await readDrivingFrame(renderer,post)};
  };
}
