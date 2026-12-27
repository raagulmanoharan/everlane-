import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as THREE from 'three';
import {createWeatherGlass} from '../src/glass.js';

function fixture() {
  const camera=new THREE.PerspectiveCamera(),root=new THREE.Group(),copies=[];
  let target={width:320,height:180,texture:{type:THREE.HalfFloatType,format:THREE.RGBAFormat,colorSpace:THREE.LinearSRGBColorSpace}};
  const renderer={info:{render:{calls:1}},getRenderTarget:()=>target,
    getDrawingBufferSize:v=>v.set(320,180),copyFramebufferToTexture:texture=>copies.push(texture)};
  const glass=createWeatherGlass({renderer,camera});
  const panes=[new THREE.Mesh(new THREE.PlaneGeometry()),new THREE.Mesh(new THREE.PlaneGeometry())];
  root.add(...panes);
  return {camera,root,renderer,glass,panes,copies,setTarget:value=>{target=value;},
    bind(wet=true){if(wet)glass.update(0,1,{rainIntensity:1});for(const pane of panes)glass.bindMesh(pane,root);},
    draw(view=camera){for(const pane of panes)pane.onBeforeRender(renderer,null,view);},
    close(){glass.material.dispose();for(const pane of panes)pane.geometry.dispose();}};
}

test('glass follows precipitation and dries independently of standing water',()=>{
  const parked=fixture(),moving=fixture();
  try{
    const road={wetness:1,rainIntensity:0};
    for(const {glass} of [parked,moving]){
      glass.update(0,60,road);
      assert.equal(glass.state.wetness,0,'a wet road cannot put drops on dry glass');
      glass.update(0,2,{wetness:0,rainIntensity:1});
      assert(glass.state.wetness>.7,'the first shower wets the glass before the road fills');
    }
    parked.glass.update(0,7,road);
    moving.glass.update(75,7,road);
    const resting=parked.glass.state.wetness,driving=moving.glass.state.wetness;
    assert(driving>0&&driving<resting&&resting<.7,'residual drops clear faster in the airflow');
    moving.glass.update(75,60,road);
    assert.equal(moving.glass.state.wetness,0,'dry glass returns to the dry shader path');
  }finally{parked.close();moving.close();}
});

test('rain advances both wipers and they park even while the road stays wet',()=>{
  const f=fixture();
  try{
    const blades=[0,.3].map(x=>({group:new THREE.Group(),axis:[0,0,1],pivot:[x,0,0]}));
    f.glass.attachWipers(blades,{center:[0,0,0],u:[1,0,0],v:[0,1,0],normalOut:[0,0,1],width:1.5,height:.8});
    f.glass.update(0,.75,{weatherAmount:.95,wetness:0});
    const sweeping=f.glass.state;
    assert(sweeping.wipersActive&&sweeping.wiperMeshAngles.every(angle=>angle<-.1));
    f.glass.update(0,2,{weatherAmount:.95,snowBlend:1,wetness:1});
    assert(!f.glass.state.wipersActive&&f.glass.state.wiperMeshAngles.every(angle=>angle===0));
    assert(f.glass.state.wetness<sweeping.wetness);
  }finally{f.close();}
});

test('all cabin panes sample one pre-glass scene per render, including later renders within the same RAF',()=>{
  const f=fixture();try{
    f.bind();f.draw();assert.equal(f.copies.length,1,'later panes must not copy already refracted glass');
    const texture=f.copies[0];f.renderer.info.render.calls++;f.draw();
    assert.equal(f.copies.length,2,'a new render needs a fresh source even without a new RAF');
    assert.equal(f.copies[1],texture,'same-sized driving views reuse their source allocation');
    f.draw(new THREE.PerspectiveCamera());assert.equal(f.copies.length,2,'mirrors must not acquire the main camera source');
    assert.equal(f.glass.state.refraction,0);
    f.setTarget({width:320,height:180,texture:{type:THREE.HalfFloatType,format:THREE.RGBAFormat,colorSpace:THREE.LinearSRGBColorSpace}});
    f.draw();assert.equal(f.copies.length,3,'a different target cannot reuse stale pixels');
  }finally{f.close();}
});

test('format changes and photo resize retire the previous source and return to the driving budget',()=>{
  const f=fixture(),disposed=[];try{
    f.bind();f.draw();const first=f.copies[0];first.addEventListener('dispose',()=>disposed.push(first));
    f.setTarget({width:320,height:180,texture:{type:THREE.UnsignedByteType,format:THREE.RGBAFormat,colorSpace:THREE.SRGBColorSpace}});
    f.renderer.info.render.calls++;f.draw();const changed=f.copies.at(-1);
    assert.notEqual(changed,first,'same dimensions do not imply compatible framebuffer formats');
    assert.equal(changed.type,THREE.UnsignedByteType);assert.equal(changed.colorSpace,THREE.SRGBColorSpace);
    assert.deepEqual(disposed,[first]);
    for(let i=0;i<10;i++){
      for(const [width,height] of [[3840,2880],[320,180]]){
        const previous=f.copies.at(-1);let retired=0;previous.addEventListener('dispose',()=>retired++);
        f.setTarget({width,height,texture:{type:THREE.HalfFloatType,format:THREE.RGBAFormat,colorSpace:THREE.LinearSRGBColorSpace}});
        f.renderer.info.render.calls++;f.draw();assert.equal(retired,1);
        assert.equal(f.glass.state.refractionBytes,width*height*8);
      }
    }
  }finally{f.close();}
});

test('material disposal releases the final copy and only its own bindings, never borrowed textures or geometry',()=>{
  const f=fixture(),pane=f.panes[0],source=new THREE.Texture();let copiedDisposals=0,borrowedDisposals=0,callbackCalls=0;
  const original=function(){assert.equal(this,pane);callbackCalls++;};
  pane.onBeforeRender=original;pane.renderOrder=7;
  const previousAttribute=new THREE.Float32BufferAttribute([0,0,0],3);pane.geometry.setAttribute('glassPosition',previousAttribute);
  source.addEventListener('dispose',()=>borrowedDisposals++);pane.geometry.addEventListener('dispose',()=>borrowedDisposals++);
  f.glass.setSourceTexture(source);f.bind();
  const position=pane.geometry.getAttribute('glassPosition');f.glass.bindMesh(pane,f.root);
  assert.equal(pane.geometry.getAttribute('glassPosition'),position,'binding an existing pane must not allocate again');
  f.draw();assert.equal(callbackCalls,1,'preserve pre-existing render hooks');
  f.copies[0].addEventListener('dispose',()=>copiedDisposals++);
  const externalHook=()=>{};f.panes[1].onBeforeRender=externalHook;
  f.glass.material.dispose();f.glass.dispose();
  assert.equal(copiedDisposals,1);assert.equal(borrowedDisposals,0);
  assert.equal(pane.onBeforeRender,original);assert.equal(pane.renderOrder,7);
  assert.equal(pane.geometry.getAttribute('glassPosition'),previousAttribute);
  assert.equal(pane.geometry.getAttribute('glassSurfaceNormal'),undefined);
  assert.equal(f.panes[1].onBeforeRender,externalHook,'do not overwrite a newer owner');
  assert.equal(f.glass.state.refractionBytes,0);assert.equal(f.glass.state.meshCount,0);
  source.dispose();for(const p of f.panes)p.geometry.dispose();
});

test('a failed copy cannot mark the source ready; renderers without serials refresh conservatively',()=>{
  const f=fixture();try{
    f.bind();const copy=f.renderer.copyFramebufferToTexture;
    f.renderer.copyFramebufferToTexture=()=>{throw Error('copy failed');};
    assert.throws(()=>f.draw(),/copy failed/);assert.equal(f.glass.state.refraction,0);
    f.renderer.copyFramebufferToTexture=copy;f.draw();assert.equal(f.copies.length,1);
    delete f.renderer.info;f.draw();f.draw();assert.equal(f.copies.length,5,'unknown view serial must never freeze refraction');
  }finally{f.close();}
});

test('dry glazing skips the HDR copy and late velocity changes cannot jump runoff',()=>{
  const f=fixture();
  try{
    f.bind(false);f.draw();assert.equal(f.copies.length,0);
    f.glass.update(90,240,{rainIntensity:.95});f.draw();assert.equal(f.copies.length,1);
    const start=f.glass.state.runoff;
    f.glass.update(0,1/60,{rainIntensity:.95});
    assert(Math.abs(f.glass.state.runoff-start-.39/60)<1e-8);
  }finally{f.close();}
});

test('the moving passenger pane can draw first without showing last frame’s guest',async()=>{
  const {frontDoor}=await import('../src/homecoming-door.js');
  const f=fixture();
  const [pane,body]=f.panes;
  pane.name='Weather_Glass';body.name='Vehicle_Body';
  pane.geometry.setIndex(new THREE.Uint16BufferAttribute(new Uint16Array(78*3),1));
  body.geometry.setIndex(new THREE.Uint16BufferAttribute(new Uint16Array(13392*3),1));
  f.glass.bindMesh(pane,f.root);
  f.glass.update(0,1,{rainIntensity:1});
  const draw=mesh=>mesh.onBeforeRender(f.renderer,null,f.camera);
  draw(pane);
  const door=frontDoor(f.root);
  try{
    door.set(.61);
    const moving=f.root.getObjectByName('Weather_Glass · nearside');
    f.renderer.info.render.calls++;
    draw(moving);
    assert.equal(f.copies.length,2,'the detached pane must acquire the new frame');
    assert.equal(moving.renderOrder,pane.renderOrder);
    draw(pane);
    assert.equal(f.copies.length,2,'the stationary panes reuse that one copy');
    f.renderer.info.render.calls++;
    draw(pane);draw(moving);
    assert.equal(f.copies.length,3,'the other order must also need just one copy');
  }finally{door.dispose();f.close();}
});
