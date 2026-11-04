import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createHeadlamps,HEADLAMP_PROFILE,HEADLAMP_PHOTOMETRIC_TAG,headlampAngularResponse,installHeadlampPhotometry} from '../src/headlamps.js';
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
  assert.equal(light.distance,HEADLAMP_PROFILE.range);assert.equal(light.angle,HEADLAMP_PROFILE.coneAngle,'shared volume collector keeps the concentrated core');assert.equal(light.decay,HEADLAMP_PHOTOMETRIC_TAG);
}
const lens=cabin.getObjectByName('Fitted headlamp lenses'),lensCount=lens.geometry.attributes.position.count;
assert(lensCount<100,'reuse a small fitted portion of the source geometry');
for(const [position,euler] of [[[10,4,-30],[.2,1.7,-.1]],[[-12,20,400],[-.3,-.8,.25]]]){
  cabin.position.fromArray(position);cabin.rotation.set(...euler);rig.updateWorld();
  for(let i=0;i<2;i++){
    const world=rig.lights[i].position.clone().applyMatrix4(cabin.matrixWorld);
    assert(rig.beams[i].origin.distanceTo(world)<1e-8,'fog and dust origin must be the physical light source after turning');
    const direction=new THREE.Vector3(0,-HEADLAMP_PROFILE.aimDrop,-1).normalize().applyQuaternion(cabin.quaternion);
    assert(rig.beams[i].direction.distanceTo(direction)<1e-8,'beam aim must follow pitch, roll and yaw');
  }
}
const count=cabin.children.length;
for(let i=0;i<100;i++){rig.setLevel(i%2);rig.updateWorld();}
assert.equal(cabin.children.length,count);assert.equal(lens.geometry.attributes.position.count,lensCount);
rig.setLevel(1);assert(rig.lights.every(l=>l.intensity===HEADLAMP_PROFILE.peakIntensity));assert(lens.material.emissiveIntensity>1);
rig.setLevel(0);assert(rig.lights.every(l=>l.intensity===0&&l.visible));assert.equal(lens.material.emissiveIntensity,0);
// Preserve core power while providing weak, continuous side spill without an
// extra light. A wider bright cone would fail this off-axis energy bound.
assert.equal(headlampAngularResponse(1),1);
const at=degrees=>headlampAngularResponse(Math.cos(degrees*Math.PI/180));
assert(at(35)>.02&&at(35)<.05,'old cone boundary has a weak skirt, not a bright broadened main beam');
assert(at(50)>0&&at(50)<.02);assert.equal(at(80),0);assert.equal(at(180),0);
let previous=1;for(let degrees=0;degrees<90;degrees+=.1){const value=at(degrees);assert(value<=previous+1e-10);previous=value;}
const edge=HEADLAMP_PROFILE.spillAngle;assert(headlampAngularResponse(Math.cos(edge-.001))<1e-6,'outer skirt reaches zero smoothly');
const patched=THREE.ShaderChunk.lights_pars_begin;installHeadlampPhotometry();assert.equal(THREE.ShaderChunk.lights_pars_begin,patched,'installation is idempotent');
const scene=new THREE.Scene(),practicals=createNightLighting(scene,{chunks:new Map()});
assert(scene.children.filter(l=>l.isSpotLight).every(l=>l.decay!==HEADLAMP_PHOTOMETRIC_TAG),'street, bounce and beacon sources never receive the headlamp tag');
assert(THREE.ShaderChunk.lights_fragment_begin.includes('practicalBounceSpecular'),'diffuse-only bounce patch coexists');
assert(THREE.ShaderChunk.lights_fragment_begin.includes('directLight.visible'),'bounded local-light work guard coexists');
assert(THREE.ShaderChunk.lights_pars_begin.includes('fittedHeadlampPhotometry ? 2.0 : spotLight.decay'),'distance attenuation decodes the tag and preserves ordinary lights');
practicals.dispose();
rig.dispose();assert.equal(cabin.children.length,0);geometry.dispose();texture.dispose();body.material.dispose();
console.log({passed:true,centers:centers.map(p=>p.toArray()),lensTriangles:lensCount/3,lights:2,extraShadowMaps:0});
