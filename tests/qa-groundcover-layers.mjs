import assert from 'node:assert/strict';
import * as THREE from 'three';
import {reviewGroundcoverLayers,groundcoverReviewLayer} from '../src/qa-groundcover-layers.js';
const scene=new THREE.Scene(),geometry=new THREE.BufferGeometry(),materials=[];
const mesh=(name,layer,visible=true)=>{const material=new THREE.MeshBasicMaterial();materials.push(material);if(layer==='base'){material.name='Ground cover stand-in';material.userData.grassBaseNear={value:.75};}const m=new THREE.InstancedMesh(geometry,material,3);m.name=name;m.visible=visible;if(layer.startsWith('native'))m.userData.botanicalPlant=true;scene.add(m);return m;};
const base=mesh('', 'base'),near=mesh('Ground cover individual blades 0','near'),hidden=mesh('Ground cover individual blades 1','near',false),grass=mesh('EZ understory grass:0 full','native-grass'),fern=mesh('EZ understory fern:0 far','native-fern'),shrub=mesh('EZ understory shrub:2 full','native-shrub');
const road=mesh('Road','other'),parent=new THREE.Group();parent.visible=false;scene.add(parent);const concealed=mesh('Ground cover individual blades 2','near');parent.add(concealed);
let renders=0;const post={render:dt=>{assert.equal(dt,0);renders++;}};
assert.equal(groundcoverReviewLayer(road),null);
let report=reviewGroundcoverLayers(scene,post,{reset:true});assert.equal(report.categories.near.originalVisibleMeshes,1);
report=reviewGroundcoverLayers(scene,post,{hide:['base']});assert.equal(base.visible,false);assert(near.visible&&grass.visible&&road.visible);assert.equal(hidden.visible,false);assert.equal(report.categories.base.visibleInstances,0);
report=reviewGroundcoverLayers(scene,post,{hide:['native-grass','native-fern']});assert(base.visible);assert(!grass.visible&&!fern.visible);assert(shrub.visible);assert.equal(report.categories.near.visibleMeshes,1);
reviewGroundcoverLayers(scene,post,{restore:true});assert(base.visible&&near.visible&&grass.visible&&fern.visible);assert.equal(hidden.visible,false);assert.equal(concealed.visible,true);assert.equal(parent.visible,false);
assert.throws(()=>reviewGroundcoverLayers(scene,post,{hide:['road']}),/Unknown/);assert.equal(renders,4);
// Height controls alter only saved Y axes. They must not accumulate across
// trials or move roots, and their compile hooks must be fully reversible.
const matrix=new THREE.Matrix4().makeRotationZ(.2);matrix.setPosition(3,7,-9);near.setMatrixAt(0,matrix);
const original=near.instanceMatrix.array.slice(),compile=base.material.onBeforeCompile,key=base.material.customProgramCacheKey,bounds=near.boundingSphere;
reviewGroundcoverLayers(scene,post,{reset:true});
reviewGroundcoverLayers(scene,post,{baseNear:.6,nearHeight:1.8});
for(let k=0;k<16;k++)assert(Math.abs(near.instanceMatrix.array[k]-original[k]*(k>=4&&k<=6?1.8:1))<1e-6);
assert.equal(base.material.userData.grassBaseNear.value,.6);
assert.equal(base.material.onBeforeCompile,compile,'native controls must not install GLSL hooks');
reviewGroundcoverLayers(scene,post,{baseNear:.4,nearHeight:1.4});
assert(Math.abs(near.instanceMatrix.array[5]-original[5]*1.4)<1e-6,'height must not multiply on top of preceding trial');
reviewGroundcoverLayers(scene,post,{restore:true});assert.deepEqual(near.instanceMatrix.array,original);assert.equal(near.boundingSphere,bounds);assert.equal(base.material.onBeforeCompile,compile);assert.equal(base.material.customProgramCacheKey,key);assert.equal(base.material.userData.grassBaseNear.value,.75);
assert.throws(()=>reviewGroundcoverLayers(scene,post,{nearHeight:10}),/scale/);
for(const m of materials)m.dispose();geometry.dispose();
console.log('Ground-cover QA isolation preserves hidden nodes and original visibility, restores between controls, never changes unrelated scenery, and renders only dt=0.');
