import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {readCountyParts} from '../src/county-atlas.js';
import {COUNTY} from '../src/county-config.js';
import {Texture} from 'three';
import {createPhoneTextureDelivery,phoneTextureURL} from '../src/render/phone-textures.js';
import {renderPixelLimits,presentationPixelRatio,createSceneBudget} from '../src/performance-policy.js';
import {phonePresentation,phoneViewport} from '../src/render/phone-presentation.js';
import {RenderTarget} from 'three/webgpu';

for(const [w,h,dpr] of [[568,320,2],[750,342,3],[844,390,3],[915,412,3.5],[1024,768,2],[2732,2048,2]]){
  const {baseRatio,minRatio}=renderPixelLimits(w,h,dpr,true);
  assert.ok(w*h*baseRatio**2<=1080*504+.01 && minRatio<=baseRatio && minRatio>=baseRatio*.74);
  assert.equal(presentationPixelRatio(w,h,dpr,true),baseRatio);
  if(w===750)assert.ok(baseRatio>1.45&&baseRatio<=1.5);
  if(w===844)assert.ok(baseRatio>=1.25&&minRatio>=1);
  const width=Math.floor(w*baseRatio),height=Math.floor(h*baseRatio);
  const target=new RenderTarget(width,height);
  const phone=phonePresentation(target);
  const pixels=target.texture;
  let freed=false;
  target.addEventListener('dispose',()=>freed=true);
  for(const scale of [1,minRatio/baseRatio,.83,.91,1]){
    phone.resize(scale);
    const v=phoneViewport(width,height,scale);
    assert.deepEqual(target.viewport.toArray(),[v.x,v.y,v.width,v.height]);
    assert.equal(2*v.x+v.width,width);
    assert.equal(2*v.y+v.height,height);
    assert(Math.abs(v.width-width*scale)<=1&&Math.abs(v.height-height*scale)<=1);
    assert.equal(pixels,target.texture);
    assert(!freed);
  }
  target.dispose();
}
for(const [w,h] of [[844,390],[1080,2340],[1920,1080]]){
  const {baseRatio,minRatio}=renderPixelLimits(w,h,3,true,true);
  assert(w*h*baseRatio**2<=720*360+.01);
  assert.equal(minRatio,baseRatio,'A safe drive must keep its scene allocation at the launch size');
  assert.equal(presentationPixelRatio(w,h,3,true,true),baseRatio);
}
for(const bestTier of [2,3]){
  const boot=createSceneBudget({initialTier:3,bestTier,pixelsFirst:bestTier===2,targetMs:1000/30});
  for(let i=0;i<1400;i++)boot.update(10);
  assert.equal(boot.state.tier,3);
  for(let i=0;i<1200;i++)boot.update(10);
  assert.equal(boot.state.tier,bestTier);
}
const scene=createSceneBudget({initialTier:2,bestTier:2,targetMs:1000/30});
for(let i=0;i<5000;i++)scene.update(10);
assert.equal(scene.state.tier,2);
for(let i=0;i<100;i++)scene.update(80);
assert.equal(scene.state.tier,3);
assert.ok(scene.pixelReductionReady);
for(let i=0;i<5000;i++)scene.update(10);
assert.equal(scene.state.tier,2);

// Distinct transfer completion order must not change the atlas, for either mode.
for(const mobile of [true,false]){
  let outstanding=0,max=0;
  const data=await readCountyParts([4,3,2,1,0],10,async (id,binary)=>{
    assert.equal(binary,true);
    max=Math.max(max,++outstanding);
    await new Promise(r=>setTimeout(r,id*3));
    outstanding--;
    return Float32Array.of(id,-id);
  },mobile);
  assert.deepEqual(data,Float32Array.of(4,-4,3,-3,2,-2,1,-1,0,-0));
  assert.equal(max,mobile?2:5);
}
await assert.rejects(()=>readCountyParts([1,2],5,async n=>Float32Array.of(n),true),/Incomplete/);
const assets='public'+COUNTY.assetRoot+'/';
const manifest=JSON.parse(gunzipSync(readFileSync(assets+'manifest.json.gz')));
for(const name of ['roads','pavement']){
  const count=name==='roads'?manifest.pointFloats:manifest.pavementFloats;
  assert.ok(count>0);
  let pos=0;
  const unpack=file=>file.endsWith('.gz')?gunzipSync(readFileSync(assets+file)):readFileSync(assets+file);
  const parts=manifest.buffers[name];
  const data=await readCountyParts(parts,count,async file=>{
    const bytes=unpack(file);
    return new Float32Array(bytes.buffer,bytes.byteOffset,bytes.length/4);
  },true);
  const bytes=Buffer.from(data.buffer);
  for(const file of parts){
    const source=unpack(file);
    assert.ok(source.equals(bytes.subarray(pos,pos+source.length)),file);
    pos+=source.length;
  }
  assert.equal(pos,count*4);
}
const sources=JSON.parse(readFileSync('src/render/phone-textures.json'));
const sizes={original:0,phone:0,compact:0};
assert.equal(new Set(sources).size,sources.length);
for(const file of sources){
  const url=phoneTextureURL(file);
  assert.ok(url.startsWith('/assets/phone/'));
  const compact=readFileSync('public'+phoneTextureURL(file,true));
  assert.equal(compact.toString('ascii',8,12),'WEBP');
  sizes.compact+=compact.length;
  sizes.original+=statSync('public'+file).size;
  sizes.phone+=statSync('public'+url).size;
  assert.equal(readFileSync('public'+url).toString('ascii',8,12),'WEBP');
}
assert.ok(sizes.phone<sizes.original*.15);
assert.ok(sizes.compact<sizes.phone*.75);
assert.equal(phoneTextureURL('/assets/other.jpg'),'/assets/other.jpg');
for(const path of sources){
  const level=phoneTextureURL(path,true,true);
  const detailed=/\/(road-pbr\/drive\/(color|normal)\.webp|rock-face\.jpg|forest-impostors\.png)/.test(path);
  assert.equal(level,phoneTextureURL(path,!detailed));
}
// An older cache may lack one compact image. Sky and map already use
// the normal level and should not retry the same missing URL.
for(const url of ['/assets/asphalt.jpg','/assets/sky/belfast.webp']){
  const requests=[];
  const delivery=createPhoneTextureDelivery({async loadAsync(file){
    requests.push(file);
    if(requests.length===1)throw Error('cold cache');
    return new Texture();
  }},true);
  const texture=await delivery.loadAsync(url);
  assert.equal(delivery.state.concurrency,2);
  assert.deepEqual(requests,[phoneTextureURL(url,true),url.includes('sky/')?url:phoneTextureURL(url)]);
  texture.dispose();delivery.dispose();
}
console.log('Phone scene tiers, pixel limits, batched county byte equality, textures',sources.length,sizes);

// Fallback on a non-touch desktop only. A failed native image still has
// a compatible compressed alternative, without a second full-size request.
for(const desktop of [true,false]){
  const requests=[],atlas='/assets/forest-impostors.png';
  const delivery=createPhoneTextureDelivery({async loadAsync(file){
    requests.push(file);
    if(file===atlas)throw Error('offline');
    return new Texture();
  }},true,false,desktop);
  const texture=await delivery.loadAsync(atlas);
  assert.deepEqual(requests,desktop?[atlas,phoneTextureURL(atlas,true)]:[phoneTextureURL(atlas,true)]);
  texture.dispose();delivery.dispose();
}
