import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {FloatType,Matrix4,PerspectiveCamera,Vector3,WebGLCoordinateSystem,WebGPUCoordinateSystem} from 'three';
import fit from '../src/render/sky-irradiance.json' with {type:'json'};
import {captureLimits} from '../src/render/runtime.js';
import {createSkyAccess} from '../src/render/sky-access.js';
import {inverseDepth} from '../src/render/recorded-depth.js';

const file=readFileSync(new URL('../public/assets/road-pbr/overcast.hdr',import.meta.url));
const {data,width,height}=new HDRLoader().setDataType(FloatType).parse(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength));
let worst=0;
for(const v of [[0,1,0],[0,-1,0],[1,0,0],[-1,0,0],[0,0,1],[0,0,-1],[1,1,1],[-2,1,1]]){
 const {x,y,z}=new Vector3(...v).normalize();
 const b=[1,x,y,z,x*y,y*z,x*z,x*x-z*z,3*y*y-1];
 const sum=[0,0,0];
 let total=0;
 // Independent hemispherical quadrature, without spherical harmonics.
 for(let i=0;i<height;i++){
  const theta=Math.PI*(i+.5)/height,r=Math.sin(theta);
  for(let j=0;j<width;j++){
   const a=2*Math.PI*((j+.5)/width-.5);
   const weight=r*Math.max(0,r*(x*Math.cos(a)+z*Math.sin(a))+y*Math.cos(theta));
   total+=weight;
   for(let c=0;c<3;c++)sum[c]+=weight*data[4*(i*width+j)+c];
  }
 }
 for(let c=0;c<3;c++)worst=Math.max(worst,Math.abs(sum[c]/total-fit.reduce((s,t,i)=>s+b[i]*t[c],0)));
}
console.log('Maximum absolute radiance error',worst);
assert(worst<.04);
for(const system of [WebGLCoordinateSystem,WebGPUCoordinateSystem]){
 const camera=new PerspectiveCamera(65,1.4,.045,48000);
 camera.coordinateSystem=system;camera.updateProjectionMatrix();
 for(const z of [-.05,-4,-40,-1200]){
  const p=new Vector3(.1*z,.2*z,z),clip=p.clone().applyMatrix4(camera.projectionMatrix);
  if(system===WebGLCoordinateSystem)clip.z=clip.z*.5+.5;
  assert(clip.applyMatrix4(inverseDepth(new Matrix4(),camera)).distanceTo(p)<1e-7);
 }
}

const light=createSkyAccess(),point={x:0,y:80,z:0};
const wall={x:0,z:0,y:80,width:26,depth:4,height:8,angle:Math.PI/2};
const tree=(x,y)=>({wx:x,wz:0,y,height:11});
const group={position:point,userData:{trees:[tree(34,80),tree(34,81),tree(56,16)]}};
const world={streamRevision:0,chunks:new Map([[0,{group}]]),county:{districts:{within:()=>[wall]}}};
const at=(x,z,c)=>light.map.image.data[((96+z)*192+96+x)*4+c];
assert(light.update(world,point));
assert(at(12,0,0)===0&&at(0,12,0)>100);
assert(at(34,0,1)>100&&at(56,0,1)===0);
assert(!light.update(world,{...point,x:3}));
world.streamRevision++;
world.chunks.set(1,{group:{position:{x:300,z:300}}});
assert(!light.update(world,point));
const first=light.map.image.data.slice();
world.streamRevision++;
world.chunks.set(0,{group:{position:point,userData:{trees:group.userData.trees.slice().reverse()}}});
assert(light.update(world,point));
assert.deepEqual(first,light.map.image.data);
assert(light.update(world,{...point,x:16}));
assert.equal(at(18,0,1),first[4*(192*96+96+34)+1]);
world.chunks.clear();world.streamRevision++;
assert(light.update(world,point));assert.equal(at(34,0,1),0);
light.map.dispose();
console.log('PASS sky integral, depth reconstruction, wall rotation, tree overlap, residency, removal and alignment');

const gl={MAX_TEXTURE_SIZE:1,MAX_RENDERBUFFER_SIZE:2,getParameter:key=>key===1?8192:4096};
assert.deepEqual(captureLimits({backend:{gl}}),{texture:8192,renderbuffer:4096});
assert.deepEqual(captureLimits({backend:{gl},userData:{runtime:{mobile:true}}}),{texture:1440,renderbuffer:1440});
assert.deepEqual(captureLimits({backend:{device:{limits:{maxTextureDimension2D:8192}}}}),{texture:8192,renderbuffer:8192});
