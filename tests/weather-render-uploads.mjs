import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import * as THREE from 'three';
import Attributes from '../node_modules/three/src/renderers/common/Attributes.js';
import {AttributeType} from '../node_modules/three/src/renderers/common/Constants.js';
import WebGPUAttributeUtils from '../node_modules/three/src/renderers/webgpu/utils/WebGPUAttributeUtils.js';
import {Environment} from '../src/environment.js';
import {createRainSplashes} from '../src/rain-splashes.js';
import {createPreRainDust} from '../src/pre-rain-dust.js';
import {createLightning} from '../src/lightning.js';
const baseline=process.argv.includes('--baseline');
const allocs=new WeakMap(),views=[];let writes=0;
const backend={
 getBufferAttribute:a=>a,
 get(a){if(!allocs.has(a))allocs.set(a,{});return allocs.get(a);},
 device:{createBuffer({size}){const bytes=new ArrayBuffer(size);return {bytes,getMappedRange:()=>bytes,unmap(){},destroy(){}};},
  queue:{writeBuffer(buffer,offset,data,start=0,count=data.length-start){
   const bytes=new Uint8Array(data.buffer,data.byteOffset+start*data.BYTES_PER_ELEMENT,count*data.BYTES_PER_ELEMENT);
   new Uint8Array(buffer.bytes).set(bytes,offset);writes+=bytes.length;
  }}}
};
const native=new WebGPUAttributeUtils(backend);
Object.assign(backend,{createAttribute:a=>native.createAttribute(a,0),updateAttribute:a=>native.updateAttribute(a),destroyAttribute:()=>{}});
const manager=new Attributes(backend,{createAttribute(){},destroyAttribute(){}});
function draw(label,attrs,{activeCount}={}){
 const start=writes,hash=createHash('sha256');
 for(const a of attrs){
  manager.update(a,AttributeType.VERTEX);
  const length=activeCount===undefined?a.array.byteLength:activeCount*a.array.BYTES_PER_ELEMENT;
  const gpu=new Uint8Array(backend.get(a).buffer.bytes,0,length);
  const cpu=new Uint8Array(a.array.buffer,a.array.byteOffset,length);
  assert.deepEqual(gpu,cpu,label+' GPU input must match real effect inputs');
  hash.update(gpu);
 }
 const sample={label,bytes:writes-start,content:hash.digest('hex')};
 views.push(sample);return sample.bytes;
}
const scene=new THREE.Scene(),anchor=new THREE.Vector3();
const world={seed:7,groundHeightAt:()=>1,roadCenter:()=>0,roadHalfWidth:()=>8,roadSurfaceAt:()=>2,ruralFieldAt:()=>({type:'barren'}),forestAt:()=>0};
const environment=new Environment(scene,'weather-upload-fixture');
environment.setState({snowBlend:1,elapsed:1800*7*3.5,weatherAmount:.8,wetness:.8});
const snow=environment.rainGeometry.attributes.position;
draw('snow initial',[snow]);const snowVersion=snow.version;
environment.update(.16,anchor);assert(snow.version>snowVersion,'native snow step changes position');
const snowEdit=draw('snow simulation update',[snow]);const snowRepeat=draw('snow repeat view',[snow]);
environment.dispose();

const rain=createRainSplashes(world),rainAttrs=Object.values(rain.geometry.attributes);
for(let i=0;i<20;i++)rain.update(i/60,anchor,1);
draw('splash initial',rainAttrs);
rain.update(1,new THREE.Vector3(2,0,0),1);
draw('splash first movement after allocation',rainAttrs);
rain.update(1.1,new THREE.Vector3(4,0,0),1);
const rainEdit=draw('splash replacement cells',rainAttrs);const rainRepeat=draw('splash repeat view',rainAttrs);
rain.update(2,new THREE.Vector3(6,0,0),1);rain.update(3,new THREE.Vector3(8,0,0),1);
draw('splash two updates before draw',rainAttrs);rain.dispose();

const dust=createPreRainDust(scene,world),dustAttrs=Object.values(dust.geometry.attributes),storm={gustFront:{intensity:.8,mist:.5,dust:.6}};
for(let i=0;i<66;i++)dust.update(i/60,anchor,storm);
draw('dust initial',dustAttrs);
dust.update(2,new THREE.Vector3(7,0,0),storm);
draw('dust first movement after allocation',dustAttrs);
dust.update(2.1,new THREE.Vector3(13,0,0),storm);
const dustEdit=draw('dust replacement cells',dustAttrs);const dustRepeat=draw('dust repeat view',dustAttrs);
dust.update(3,new THREE.Vector3(19,0,0),storm);dust.update(4,new THREE.Vector3(25,0,0),storm);
draw('dust two updates before draw',dustAttrs);dust.dispose();

const lightning=createLightning(scene),bolt=scene.children.find(o=>o.isLineSegments);
const strike=id=>lightning.update({event:{id,seed:id,x:50,y:12,z:2},flash:1},anchor);
strike(1);draw('bolt initial',[bolt.geometry.attributes.position],{activeCount:bolt.geometry.drawRange.count*3});
strike(2);const boltEdit=draw('bolt regenerated',[bolt.geometry.attributes.position],{activeCount:bolt.geometry.drawRange.count*3});
lightning.update({event:{id:2,seed:2,x:50,y:12,z:2},flash:.9},anchor);
const boltRepeat=draw('bolt repeat view',[bolt.geometry.attributes.position],{activeCount:bolt.geometry.drawRange.count*3});
if(!baseline){
 assert.equal(snowRepeat+rainRepeat+dustRepeat+boltRepeat,0);
 assert(snowEdit>0&&rainEdit>0&&dustEdit>0&&boltEdit>0);
 assert(rainEdit<rainAttrs.reduce((n,a)=>n+a.array.byteLength,0));
 assert(dustEdit<dustAttrs[0].array.byteLength);
 assert(boltEdit<bolt.geometry.attributes.position.array.byteLength);
}
lightning.dispose();
console.log(JSON.stringify({kind:'production weather data, Three WebGPU attribute writer, recorded GPU queue',views,writes,snowRepeat,rainRepeat,dustRepeat,boltRepeat}));
