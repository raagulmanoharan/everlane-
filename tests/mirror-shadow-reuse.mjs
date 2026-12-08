import assert from 'node:assert/strict';
import {Scene,DirectionalLight,SpotLight,Mesh,Group,PerspectiveCamera,LOD} from 'three';
import {createMirrorShadowReuse,shadowCasterLayersMatch} from '../src/render/mirror-shadow-reuse.js';

const scene=new Scene(),sun=new DirectionalLight(),manual=new DirectionalLight(),headlamp=new SpotLight();
sun.castShadow=manual.castShadow=true;headlamp.castShadow=false;
manual.shadow.autoUpdate=false;manual.shadow.needsUpdate=true;
const reuse=createMirrorShadowReuse(scene);
// Production starts the cockpit fetch before loading the county/environment.
// A warm car cache can finish before any world lights have been constructed.
scene.add(sun,manual,headlamp);
let discoveries=0;const traverse=scene.traverse.bind(scene);
scene.traverse=visitor=>{discoveries++;return traverse(visitor);};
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

// The actual cockpit cameras differ only in the covered head layer. Those
// meshes do not cast in cockpit mode; third-person and arbitrary layer masks
// must fall back whenever they select a genuinely different shadow caster.
const main=new PerspectiveCamera(),mirror=new PerspectiveCamera();mirror.layers.enable(1);
const common=new Mesh(),extra=new Mesh(),hidden=new Group(),hiddenCaster=new Mesh();
common.castShadow=true;extra.layers.set(1);extra.castShadow=false;
hiddenCaster.layers.set(1);hiddenCaster.castShadow=true;hidden.add(hiddenCaster);hidden.visible=false;scene.add(common,extra,hidden);
assert(shadowCasterLayersMatch(scene,main.layers.mask,mirror.layers.mask),'noncasters and hidden subtrees do not change the map');
reuse.begin();sun.shadow.needsUpdate=false;reuse.afterRender(mirror);reuse.beforeMain(main);
assert.equal(sun.shadow.autoUpdate,false,'identical current-pose caster sets share the mirror map with main');reuse.end();
assert.equal(sun.shadow.autoUpdate,true,'scope restores update ownership for the next frame and standalone photo');
extra.castShadow=true;assert(!shadowCasterLayersMatch(scene,1,3));
reuse.begin();sun.shadow.needsUpdate=false;reuse.afterRender(mirror);reuse.beforeMain(main);
assert.equal(sun.shadow.autoUpdate,true,'an additional mirror-only caster forces an ordinary main refresh');reuse.end();
extra.castShadow=false;hidden.visible=true;assert(!shadowCasterLayersMatch(scene,1,3),'inherited visibility matters');hidden.visible=false;
// A nonmatching group mask does not hide a matching child from Three.
hidden.layers.set(2);hidden.visible=true;hiddenCaster.layers.set(0);assert(shadowCasterLayersMatch(scene,1,3));hidden.visible=false;
reuse.begin();reuse.beforeMain(main);assert.equal(sun.shadow.autoUpdate,true,'an unconsumed mirror request cannot satisfy main');reuse.end();
sun.shadow.camera.layers.enable(1);extra.castShadow=true;
reuse.begin();sun.shadow.needsUpdate=false;reuse.afterRender(mirror);reuse.beforeMain(main);
assert.equal(sun.shadow.autoUpdate,false,'an explicit common shadow-camera mask is honored');reuse.end();sun.shadow.camera.layers.set(0);
const high=new Mesh();high.layers.set(31);high.castShadow=true;scene.add(high);
assert(!shadowCasterLayersMatch(scene,1,1|0x80000000),'signed high-bit masks retain exact membership');
high.castShadow=false;extra.castShadow=false;
const lod=new LOD(),nearLevel=new Mesh(),farLevel=new Mesh();farLevel.layers.set(1);farLevel.castShadow=true;lod.addLevel(nearLevel,0);lod.addLevel(farLevel,8);farLevel.visible=false;scene.add(lod);
assert(!shadowCasterLayersMatch(scene,1,3),'a shadow-camera LOD can activate a currently hidden layer-only caster');
lod.visible=false;assert(shadowCasterLayersMatch(scene,1,3),'a hidden LOD ancestor still hides all levels');
lod.visible=true;lod.autoUpdate=false;assert(shadowCasterLayersMatch(scene,1,3),'manual LOD levels keep their explicit visibility');
console.log('Main shadow reuse: effective layer membership, visibility, pending requests, explicit shadow masks and fresh-frame ownership passed.');
assert.equal(discoveries,1,'discover the initialized light pool once, never walk scenery every frame');
