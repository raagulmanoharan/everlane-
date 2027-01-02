import assert from 'node:assert/strict';
import * as T from 'three';
import {Environment} from '../src/environment.js';
import {VolumetricFogPass} from '../src/volumetric-fog.js';
import {createMirrorShadowReuse} from '../src/render/mirror-shadow-reuse.js';

const scene=new T.Scene(),eye=new T.Vector3(30,25,55),camera=new T.PerspectiveCamera();
const env=new Environment(scene,'sun-cycle'),sun=env.sun,shadow=sun.shadow;
const depth=new T.DepthTexture(4,4),pass=new VolumetricFogPass(camera,{sun,depthTexture:depth});
const reuse=createMirrorShadowReuse(scene);
pass.quad.render=()=>{};
sun.castShadow=true;
function frame(t){
  env.setState({solarElapsed:t});
  env.update(0,eye);
  const request=shadow.autoUpdate;
  reuse.begin();
  if(shadow.needsUpdate){
    shadow.map??={depthTexture:depth};
    shadow.needsUpdate=false;
  }
  reuse.afterRender(camera);
  reuse.end();
  assert.equal(shadow.autoUpdate,request);
  pass.render({setRenderTarget(){}},null,{depthTexture:depth});
  return [request,pass.material.uniforms.shadowEnabled.value];
}
try {
  assert.deepEqual(frame(0),[true,0]);
  assert.deepEqual(frame(210),[false,0]);
  assert.deepEqual(frame(449),[false,0]);
  const dawn=frame(451);
  assert(dawn[0]&&dawn[1]>0&&dawn[1]<1);
  assert.deepEqual(frame(900),[true,1]);
  assert.deepEqual(frame(1351),[false,0]);
  assert.deepEqual(frame(900),[true,1]);
  assert.equal(sun.castShadow,true);
  console.log('Ready at dusk, dormant overnight, refreshed at dawn and on time jumps');
} finally {shadow.map=null;pass.dispose();depth.dispose();env.dispose();}
