import assert from 'node:assert/strict';
import {Scene,DirectionalLight,SpotLight} from 'three';
import {createMirrorShadowReuse} from '../src/render/mirror-shadow-reuse.js';

const scene=new Scene(),sun=new DirectionalLight(),manual=new DirectionalLight(),headlamp=new SpotLight();
sun.castShadow=manual.castShadow=true;headlamp.castShadow=false;
manual.shadow.autoUpdate=false;manual.shadow.needsUpdate=true;
scene.add(sun,manual,headlamp);
const reuse=createMirrorShadowReuse(scene);
reuse.begin();
assert.equal(sun.shadow.needsUpdate,true,'new world/sun pose must request its own shadow');
assert.equal(manual.shadow.needsUpdate,true,'an explicit caller request must survive');
assert.equal(headlamp.shadow.needsUpdate,false,'unshadowed pools must stay untouched');
reuse.afterRender();
assert.equal(sun.shadow.autoUpdate,true,'an unseen light without a map must remain eligible');
assert.equal(manual.shadow.needsUpdate,true,'an unseen explicit request must stay pending');

// Native ShadowNode clears needsUpdate only after it renders that light's map.
const map={name:'same current-pose allocation'};sun.shadow.map=map;sun.shadow.needsUpdate=false;
reuse.afterRender();
assert.equal(sun.shadow.autoUpdate,false,'later mirror apertures must reuse the completed map');
assert.equal(manual.shadow.needsUpdate,true,'another light can initialize in a later aperture');
manual.shadow.map={};manual.shadow.needsUpdate=false;reuse.afterRender();reuse.end();
assert.equal(sun.shadow.autoUpdate,true,'the main view retains its normal shadow update');
assert.equal(manual.shadow.autoUpdate,false,'manual shadow scheduling must remain manual');
assert.equal(manual.shadow.needsUpdate,false,'consumed explicit requests must not be repeated');
assert.equal(sun.shadow.map,map,'reuse must not replace or resize the shadow allocation');

sun.position.x=7;reuse.begin();reuse.afterRender();
assert.equal(sun.shadow.needsUpdate,true,'a prior-frame map cannot satisfy the next pose');
assert.equal(sun.shadow.autoUpdate,true,'a light missed by the first mirror must update lazily');
sun.shadow.needsUpdate=false;reuse.afterRender();
try{throw Error('a later mirror failed');}catch{}finally{reuse.end();}
assert.equal(sun.shadow.autoUpdate,true,'error cleanup must restore native update ownership');
assert.equal(manual.shadow.autoUpdate,false);
console.log('Mirror shadow reuse: current pose, lazy initialization, manual requests, pool isolation and restoration passed.');
