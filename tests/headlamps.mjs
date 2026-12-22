import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createHeadlamps,HEADLAMP_PROFILE,headlampAngularResponse,installHeadlampPhotometry} from '../src/headlamps.js';
import {VolumetricFogPass} from '../src/volumetric-fog.js';
import {createNightLighting} from '../src/night-lighting.js';
import {readGLBGeometry} from './helpers/glb-geometry.mjs';

const geometry=await readGLBGeometry(new URL('../public/assets/uploaded-car.glb',import.meta.url),'Vehicle_Body');
const cabin=new THREE.Group(),texture=new THREE.Texture(),rig=createHeadlamps(cabin,geometry,texture);
const body=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));body.updateMatrixWorld(true);
const ray=new THREE.Raycaster(),centers=rig.state.lensCenters.map(p=>new THREE.Vector3().fromArray(p));
assert.equal(rig.lights.length,2);assert(rig.lights.every(l=>!l.castShadow));
for(let i=0;i<2;i++){
  const light=rig.lights[i],center=centers[i];
  assert(Math.abs(center.x)>.65&&center.z< -2.25&&center.y>.62&&center.y<.79,'source must lie in the actual outer headlamp');
  ray.set(light.position,center.clone().sub(light.position).normalize());const hit=ray.intersectObject(body)[0];
  assert(hit&&Math.abs(hit.distance-.008)<.00001,'emitter must sit only 8 mm outside the real lens');
  assert(hit.point.distanceTo(center)<.00001);
  assert.equal(light.distance,HEADLAMP_PROFILE.range);assert.equal(light.angle,HEADLAMP_PROFILE.coneAngle,'shared volume collector keeps the concentrated core');assert.equal(light.decay,2);
}
const lens=cabin.getObjectByName('Fitted headlamp lenses'),lensCount=lens.geometry.attributes.position.count;
{
  const car=new THREE.Group(),shot=createHeadlamps(car,geometry,texture,true);
  const glass=car.getObjectByName('Fitted headlamp lenses');
  assert.equal(glass.geometry.attributes.uv1.count,lensCount);
  assert(!lens.geometry.attributes.uv1,'non-story lenses stay unchanged');
  assert(glass.geometry.attributes.uv1.array.every(x=>Number.isFinite(x)&&Math.abs(x)<1.001));
  assert.deepEqual(shot.state.lensCenters,rig.state.lensCenters);
  shot.setLevel(1);
  assert(shot.lights.every(l=>l.intensity===HEADLAMP_PROFILE.peakIntensity));
  shot.dispose();
}
assert(lensCount<100,'reuse a small fitted portion of the source geometry');
for(const [position,euler] of [[[10,4,-30],[.2,1.7,-.1]],[[-12,20,400],[-.3,-.8,.25]]]){
  cabin.position.fromArray(position);cabin.rotation.set(...euler);rig.updateWorld();
  for(let i=0;i<2;i++){
    const world=rig.lights[i].position.clone().applyMatrix4(cabin.matrixWorld);
    assert(rig.beams[i].origin.distanceTo(world)<1e-8,'fog and dust origin must be the physical light source after turning');
    const direction=new THREE.Vector3(0,-HEADLAMP_PROFILE.aimDrop,-1).normalize().applyQuaternion(cabin.quaternion);
    assert(rig.beams[i].direction.distanceTo(direction)<1e-8,'beam aim must follow pitch, roll and yaw');
    const up=new THREE.Vector3(0,1,-HEADLAMP_PROFILE.aimDrop).normalize().applyQuaternion(cabin.quaternion);
    assert(rig.beams[i].up.distanceTo(up)<1e-8&&Math.abs(up.dot(direction))<1e-8,'cutoff must roll with the lenses');
  }
}
const count=cabin.children.length;
for(let i=0;i<100;i++){rig.setLevel(i%2);rig.updateWorld();}
assert.equal(cabin.children.length,count);assert.equal(lens.geometry.attributes.position.count,lensCount);
rig.setLevel(1);assert(rig.lights.every(l=>l.intensity===HEADLAMP_PROFILE.peakIntensity));assert(lens.material.emissiveIntensity>1);
rig.setLevel(0,true);
assert(rig.parking && lens.material.emissiveIntensity>0);
assert(rig.lights.every(l=>l.intensity===0),'Parking lights illuminate lenses without a road beam');
rig.setBroken(1);
assert(rig.parking&&rig.lights.every(l=>l.intensity===0));
rig.setBroken(0);
rig.setLevel(0);assert(rig.lights.every(l=>l.intensity===0&&l.visible));assert.equal(lens.material.emissiveIntensity,0);
// Keep the previous spill limits in candela. With a brighter centre, a
// percentage of the new peak would increase allowed shoulder glare sixfold.
assert.equal(headlampAngularResponse(1),1);
const {peakIntensity,aimDrop,range}=HEADLAMP_PROFILE;
const at=degrees=>headlampAngularResponse(Math.cos(degrees*Math.PI/180));
const cd=degrees=>at(degrees)*peakIntensity;
assert(cd(35)>35&&cd(35)<87.5,'weak shoulder spill');
assert(cd(50)>0&&cd(50)<35);assert.equal(cd(80),0);assert.equal(cd(180),0);
const tilt=THREE.MathUtils.degToRad(4);
const vertical=sign=>headlampAngularResponse(Math.cos(tilt),sign*Math.sin(tilt))*peakIntensity;
assert(vertical(1)<150&&vertical(-1)>3000,'keep bright light below the soft cutoff');
assert(cd(4)>vertical(-1),'the fan should be wider than it is tall');
const intercept=centers[0].y/aimDrop;
assert(intercept>=50&&intercept<=70,'aim must stay dipped on level asphalt');
// Intensity at a point on the lane centre, including distance, angle of
// incidence and Three's smooth finite-range window. No exposure or fog.
function horizontalLux(distance){
  return centers.reduce((sum,center)=>{
    const q=new THREE.Vector3(-center.x,-center.y,-distance),r=q.length();
    q.normalize();
    const forward=(-q.z-aimDrop*q.y)/Math.hypot(1,aimDrop);
    const up=(q.y-aimDrop*q.z)/Math.hypot(1,aimDrop);
    const window=Math.max(0,1-(r/range)**4)**2;
    return sum+headlampAngularResponse(forward,up)*peakIntensity*window*(-q.y)/(r*r);
  },0);
}
assert(horizontalLux(20)>2.2&&horizontalLux(40)>.28,'illuminate the lane beyond the bonnet');
assert(horizontalLux(3)<70,'retain foreground headroom on wet pavement');
assert.equal(horizontalLux(range),0);
const camera=new THREE.PerspectiveCamera(),depth=new THREE.DepthTexture(1,1);
const pass=new VolumetricFogPass(camera,{depthTexture:depth});
pass.quad.render=()=>{};
const ordinary=new THREE.SpotLight(0xffffff,100000,75,.5,.5);
pass.setLights([...rig.lights,ordinary]);
const sample=()=>{pass.render({setRenderTarget(){}},null,{depthTexture:depth});};
rig.setLevel(1);sample();
const uniforms=pass.material.uniforms;
assert.equal(pass.selected[0],ordinary);
assert(uniforms.lampColor.value[0].w>0,'ordinary spotlight must keep its penumbra');
assert(uniforms.lampColor.value[1].w<0&&uniforms.lampColor.value[2].w<0);
assert(uniforms.beamUp.value.equals(rig.beams[0].up));
rig.setBroken(1);rig.updateWorld();sample();
assert.deepEqual(pass.selected,[ordinary,rig.lights[1]]);
rig.setBroken(3);rig.updateWorld();sample();
assert.deepEqual(pass.selected,[ordinary],'no residual shafts with both lamps broken');
rig.setBroken(0);rig.setLevel(0);sample();
assert.deepEqual(pass.selected,[ordinary],'no residual shafts with ignition off');
pass.dispose();depth.dispose();
let previous=1;for(let degrees=0;degrees<90;degrees+=.1){const value=at(degrees);assert(value<=previous+1e-10);previous=value;}
const edge=HEADLAMP_PROFILE.spillAngle;assert(headlampAngularResponse(Math.cos(edge-.001))<1e-6,'outer skirt reaches zero smoothly');
const patched=THREE.ShaderChunk.lights_pars_begin;installHeadlampPhotometry();assert.equal(THREE.ShaderChunk.lights_pars_begin,patched,'installation is idempotent');
const scene=new THREE.Scene(),practicals=createNightLighting(scene,{chunks:new Map()});
assert(scene.children.filter(l=>l.isSpotLight).every(l=>l.decay>=0),'no shader sentinel is used for a physical light');
assert.equal(THREE.ShaderChunk.lights_pars_begin,patched,'native lighting must not mutate global WebGL chunks');
assert.equal(new Set(rig.lights.map(l=>l.constructor)).size,1,'both lamps use one fitted native light family');
practicals.dispose();
rig.dispose();assert.equal(cabin.children.length,0);geometry.dispose();texture.dispose();body.material.dispose();
console.log({passed:true,intercept,lux:[3,20,40,60].map(horizontalLux),centers:centers.map(p=>p.toArray()),lensTriangles:lensCount/3,lights:2,extraShadowMaps:0});
