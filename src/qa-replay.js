import * as THREE from 'three';
import {authoredSurfaceCandidates} from './authored-road-surfaces.js';

const finiteArray=(value,length,name)=>{
  if(!Array.isArray(value)||value.length!==length||!value.every(Number.isFinite))throw new Error(`Invalid replay ${name}`);
  return value;
};

/** QA-only fixed-pose replay. No artistic overrides: it restores recorded input
 * state and reports every coordinate correction. Normal gameplay never uses it. */
export function createReplayController({world,environment,renderer,camera,car,cockpit,physics,render,setView,resetPose,refreshClouds,post}) {
  let input=null,metadata=null;
  const modelPosition=new THREE.Vector3(),bodyPosition=new THREE.Vector3(),rotation=new THREE.Quaternion();
  const eye=new THREE.Vector3(),eyeRotation=new THREE.Quaternion(),contacts=[];
  const contactVehicle={wheelIsInContact:i=>!!contacts[i],wheelContactPoint:i=>contacts[i]};

  function candidateSurface(s) {
    const [x,y,z]=s.vehicle.position;
    if(s.address?.type==='trunk'){
      if(!world.highwayActive(z))throw new Error('Recorded trunk surface is no longer active: '+s.id);
      return {y:world.highwaySurfaceAt(x,z),source:'highway',id:'trunk'};
    }
    if(s.address?.type==='site'){
      const sites=authoredSurfaceCandidates(world,x,z).filter(q=>q.siteId===s.address.siteId&&(!s.address.edge||q.edge===s.address.edge));
      if(sites.length){sites.sort((a,b)=>a.distance-b.distance);return {y:sites[0].surfaceY,source:'authored',id:sites[0].id,siteId:sites[0].siteId,edge:sites[0].edge,distance:sites[0].distance};}
      throw new Error('Recorded authored road surface is missing: '+s.address.siteId+'/'+s.address.edge);
    }
    const candidates=world.county?.surfacesNear?.(x,z,64)||[];
    const id=s.address?.roadId;
    const matches=(q,key)=>q.road?.id===key||q.id===key||q.edge===key||q.roadId===key;
    const same=id?candidates.filter(q=>matches(q,id)||q.road?.parent===id):[];
    if(same.length){
      // A recorded address can name a parent road whose driveable deck was
      // split into children by the atlas. Preserve the original named child
      // before considering another part of that same road; never choose a
      // horizontally closer, unrelated level at a crossing.
      const recorded=s.baselineSurfaceDerivation?.selected?.id;
      same.sort((a,b)=>(recorded?Number(matches(b,recorded))-Number(matches(a,recorded)):0)||a.distance-b.distance);
      const selected=same[0];
      return {y:selected.surfaceY??selected.y+.055,source:'county',id:selected.road?.id??selected.id??id,addressId:id,parent:selected.road?.parent??null,distance:selected.distance,structure:selected.structure};
    }
    if(id)throw new Error('Recorded county road surface is missing: '+id);
    const surface=world.driveSurfaceAt?.(x,z,y+2);
    return {y:surface?.surfaceY??world.groundHeightAt(x,z)+.055,source:surface?'unnamed-driving-surface':'ground-fallback',id:null};
  }
  function restoreWeather() {
    const w=input.weather;
    environment.update(0,modelPosition);
    environment.setState(input.weatherMode==='native'?{...w,snowBlend:null}:w);
    // The destination's native snow state is retained for native-weather shots.
    // Matched shots restore the baseline snow/precipitation inputs explicitly.
    if(input.weatherMode!=='native'){
      for(const [key,property] of [['snowBlend','_snowBlend'],['rainIntensity','_rainIntensity'],['snowIntensity','_snowIntensity'],['townFog','_townFog']])
        if(Number.isFinite(w[key]))environment[property]=w[key];
      environment._precipitation=(w.rainIntensity||0)+(w.snowIntensity||0);
      environment._applyFogImmediately=false;
    }
  }
  function apply() {
    if(!input)return null;
    car.position.copy(modelPosition);car.quaternion.copy(rotation);
    camera.position.copy(eye);camera.quaternion.copy(eyeRotation);
    camera.fov=input.camera.fov||58;
    camera.projectionMatrix.fromArray(input.camera.projection);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();camera.updateMatrixWorld(true);
    return {speed:(input.vehicle.speed||0)/3.6,wheels:{wheels:input.vehicle.wheels||[],drivetrain:physics.drivetrain}};
  }
  async function prepare(s) {
    finiteArray(s.vehicle?.position,3,'vehicle position');finiteArray(s.vehicle?.quaternion,4,'vehicle quaternion');
    finiteArray(s.camera?.position,3,'camera position');finiteArray(s.camera?.quaternion,4,'camera quaternion');finiteArray(s.camera?.projection,16,'projection');
    if(!s.weather||!Number.isFinite(s.weather.elapsed))throw new Error('Replay requires recorded weather/time');
    const selectedSurface=candidateSurface(s),currentY=selectedSurface.y,baselineY=s.baselineSurfaceY;
    if(s.elevationMode==='road-relative'&&(!Number.isFinite(baselineY)||!Number.isFinite(currentY)))throw new Error('Road-relative replay requires finite recorded and candidate surface heights: '+s.id);
    renderer.setAnimationLoop(null);input=null;setView('third-person');input=structuredClone(s);
    const deltaY=s.elevationMode==='road-relative'&&Number.isFinite(baselineY)&&Number.isFinite(currentY)?currentY-baselineY:0;
    modelPosition.fromArray(s.vehicle.position);modelPosition.y+=deltaY;rotation.fromArray(s.vehicle.quaternion).normalize();
    eye.fromArray(s.camera.position);eye.y+=deltaY;eyeRotation.fromArray(s.camera.quaternion).normalize();
    bodyPosition.set(0,cockpit.bodyToModelY,0).applyQuaternion(rotation).multiplyScalar(-1).add(modelPosition);
    physics.body.setTranslation(bodyPosition,true);physics.body.setRotation(rotation,true);physics.body.setLinvel({x:0,y:0,z:0},true);physics.body.setAngvel({x:0,y:0,z:0},true);physics.resetDrivetrain();resetPose();
    contacts.length=0;
    for(const w of s.vehicle.wheels||[]){
      if(!w.contact){contacts.push(null);continue;}
      const q=new THREE.Vector3(w.connection.x,w.connection.y-w.suspensionLength-w.radius,w.connection.z).applyQuaternion(rotation).add(bodyPosition);
      contacts.push(q);
    }
    apply();restoreWeather();world.preload(modelPosition,{viewer:eye});refreshClouds?.();render(0);
    if(s.settle!==false){await world.vegetation.settled();await world.countySilhouettes?.settled?.();await post.settleReflections?.();}
    apply();restoreWeather();post.resetMotion();render(0);
    metadata={id:s.id,elevationMode:s.elevationMode||'absolute',baselineSurfaceY:Number.isFinite(baselineY)?baselineY:null,candidateSurfaceY:currentY,selectedSurface,deltaY,weatherMode:s.weatherMode||'matched',settled:s.settle!==false,vehicle:{position:car.position.toArray(),quaternion:car.quaternion.toArray()},camera:{position:camera.position.toArray(),quaternion:camera.quaternion.toArray(),projection:camera.projectionMatrix.toArray()},weather:environment.state,contactSource:'recorded suspension and wheel mounts transformed by restored model pose'};
    return metadata;
  }
  function clear(){if(!input)return;input=null;metadata=null;environment.setState({snowBlend:null});resetPose();post.resetMotion();}
  return {prepare,apply,clear,get active(){return !!input;},get vehicle(){return input?contactVehicle:null;},get state(){return metadata;}};
}
