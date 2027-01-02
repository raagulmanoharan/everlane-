import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3,Vector4,Box3,Mesh,BoxGeometry,Group,HalfFloatType} from 'three';
import {glassRegion} from '../src/render/glass-region.js';
import {createWeatherGlass} from '../src/glass.js';

const camera=new PerspectiveCamera(58,16/9,.045,48000);
const size=[1920,1080],frame=[0,0,...size];
const project=glassRegion(),root=new Group(),panes=new Map();
root.position.set(-21887,202,-28519);
for(const dx of [-.7,.7]){
 const mesh=new Mesh(new BoxGeometry(.38,.63,2.25));
 mesh.position.set(dx,1.3,0);
 root.add(mesh);
 panes.set(mesh,{box:new Box3().setFromBufferAttribute(mesh.geometry.attributes.position)});
}
root.updateMatrixWorld(true);
let samples=0;
for(const scale of [1,.75]){
 const v=new Vector4(960*(1-scale),540*(1-scale),1920*scale,1080*scale);
 for(let j=0;j<180;j++){
  const angle=j*Math.PI/90;
  camera.position.copy(root.position).add(new Vector3(6*Math.sin(angle),2.7,6*Math.cos(angle)));
  camera.lookAt(root.position);camera.updateMatrixWorld();
  const r=project(true,panes,camera,{viewport:v},...size);
  assert.ok(r.z*r.w<1920*1080/3);
  assert.ok(r.x>=0&&r.y>=0&&r.x+r.z<=1920&&r.y+r.w<=1080);
  for(const [mesh,{box}]of panes)for(let i=0;i<8;i++){
   const point=new Vector3(...['x','y','z'].map((a,k)=>box[i&(1<<k)?'max':'min'][a]));
   point.applyMatrix4(mesh.matrixWorld).project(camera);
   const x=960+point.x*v.z/2,y=540-point.y*v.w/2;
   assert.ok(x-4>=r.x&&x+4<=r.x+r.z&&y-4>=r.y&&y+4<=r.y+r.w,'refraction tap outside the copy');
   samples++;
  }
 }
}
assert.deepEqual(project(false,panes,camera,{},...size).toArray(),frame);
assert.deepEqual(project(true,panes,camera,{viewport:new Vector4(0,0,1200,600)},...size).toArray(),frame);
camera.position.copy(root.position);camera.updateMatrixWorld();
assert.deepEqual(project(true,panes,camera,{},...size).toArray(),frame);
camera.position.z+=7;camera.position.y+=2;camera.lookAt(root.position);camera.updateMatrixWorld();
const copies=[],target={width:1920,height:1080,texture:{type:HalfFloatType}};
const renderer={info:{render:{calls:1}},getRenderTarget:()=>target,
 copyFramebufferToTexture(texture,area){copies.push([texture,area.clone()]);}};
const glass=createWeatherGlass({renderer,camera});
for(const mesh of panes.keys())glass.bindMesh(mesh,root);
glass.setExterior(true);glass.update(24,.4,{rainIntensity:1});
function draw(){for(const mesh of panes.keys())mesh.onBeforeRender(renderer,null,camera);}
draw();assert.equal(copies.length,1);
const [first,r]=copies[0];
assert.ok(r.z*r.w<1920*1080/4);
assert.equal(glass.state.refractionCopyBytes,r.z*r.w*8);
assert.equal(first.image.width,r.z);assert.equal(first.image.height,r.w);
camera.position.x+=.01;camera.updateMatrixWorld();renderer.info.render.calls++;draw();
assert.equal(first,copies[1][0],'steady chase texture reused');
glass.setExterior(false);renderer.info.render.calls++;draw();
assert.deepEqual(copies[2][1].toArray(),frame,'cab uses whole view');
glass.dispose();
console.log('PASS',samples,'projected corners, two panes, scaled viewport, camera orbit, near-plane fallback and shared source');
