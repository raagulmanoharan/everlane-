// Real native vegetation material/geometry parity; diagnostic, not gameplay.
import * as THREE from 'three/webgpu';
import {createGameRenderer,rendererDiagnostics} from '/src/render/runtime.js';
import {Vegetation} from '/src/vegetation.js';
import {botanicalGeometry} from '/src/botanical-runtime.js';
import {variation} from '/src/botanical-plan.js';

const renderer=await createGameRenderer({width:640,height:360,pixelRatio:1});document.body.append(renderer.domElement);renderer.shadowMap.enabled=false;
const scene=new THREE.Scene();scene.background=new THREE.Color('#46545c');scene.add(new THREE.HemisphereLight(0xb5c8df,0x282b21,1.3));
const sun=new THREE.DirectionalLight(0xdce6ed,2);sun.position.set(-8,15,8);scene.add(sun);
const camera=new THREE.PerspectiveCamera(48,640/360,.12,1200);camera.position.set(21,9,27);camera.lookAt(0,6,0);
const owner=new Vegetation(new THREE.Scene(),{seed:123});await owner.ready;
const data=await owner.generator.generate(variation('Oak Small',5723),'full'),groups=[],geometries=[];

function legacyGeometry(d){
 const g=new THREE.BufferGeometry();for(const name of ['position','normal','uv'])g.setAttribute(name,new THREE.BufferAttribute(d[name],name==='uv'?2:3,name==='normal'&&d[name] instanceof Int16Array));g.setIndex(new THREE.BufferAttribute(d.index,1));
 if(d.canopy)g.setAttribute('canopy',new THREE.BufferAttribute(Float32Array.from(d.canopy,v=>v/255),1));
 if(d.snowNormal)g.setAttribute('snowNormal',new THREE.BufferAttribute(d.snowNormal,3,true));
 if(d.bounds){g.boundingBox=new THREE.Box3(new THREE.Vector3(...d.bounds.min),new THREE.Vector3(...d.bounds.max));g.boundingSphere=new THREE.Sphere(new THREE.Vector3(...d.bounds.center),d.bounds.radius);}
 return g;
}
for(const make of [legacyGeometry,d=>botanicalGeometry(d,{alignedNormals:true})]){
 const group=new THREE.Group(),batches=[];group.visible=false;scene.add(group);groups.push({group,batches,make});
 for(const leaves of [false,true]){
  const source=leaves?data.foliage:data.bark,g=make(source),material=owner.material(data,leaves,true);
  const batch=new THREE.BatchedMesh(4,Math.max(80000,g.attributes.position.count*2),Math.max(160000,g.index.count*2),material);batch.sortObjects=false;batch.frustumCulled=false;batch.perObjectFrustumCulled=false;
  const geometry=batch.addGeometry(g,g.attributes.position.count,g.index.count);geometries.push(g);
  for(let i=0;i<2;i++){const instance=batch.addInstance(geometry);batch.setMatrixAt(instance,new THREE.Matrix4().compose(new THREE.Vector3((i-.5)*8,0,-i*3),new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),i*.7),new THREE.Vector3(1,1,1)));batch.setColorAt(instance,new THREE.Color().setRGB(-1000000,1,1));}
  batch.receiveShadow=true;group.add(batch);batches.push({batch,geometry,leaves});
 }
}
const hash=async image=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await(await fetch(image)).arrayBuffer()))).map(v=>v.toString(16).padStart(2,'0')).join('');
async function capture(entry,state){
 for(const other of groups)other.group.visible=other===entry;
 owner.update(new THREE.Vector3(),12,{elapsed:12,gloomy:true,snowBlend:state==='snow'?.75:0,daylight:.55,wetness:state==='dry'?0:.8,wind:.4});
 renderer.render(scene,camera);const image=await renderer.userData.runtime.capture();return {image,sha256:await hash(image)};
}
window.__materials={async packedNormals(){
 const cases=[],debug={};
 for(const state of ['dry','wet','snow','replacement']){
  if(state==='replacement')for(const entry of groups)for(const {batch,geometry,leaves}of entry.batches){
   const original=leaves?data.foliage:data.bark,normal=original.normal.slice();for(let i=0;i<normal.length;i+=3)normal[i]=-normal[i];
   const g=entry.make({...original,normal});geometries.push(g);batch.setGeometryAt(geometry,g);
  }
  const baseline=await capture(groups[0],state),candidate=await capture(groups[1],state);
  if(baseline.sha256!==candidate.sha256)throw Error('Packed normal native pixel mismatch: '+state);
  cases.push({state,baseline:baseline.sha256,candidate:candidate.sha256,matched:true});debug[state+'-baseline']=baseline.image;debug[state+'-candidate']=candidate.image;
 }
 return {image:debug['replacement-candidate'],debug,renderer:rendererDiagnostics(renderer),state:{kind:'Exact native WebGPU pixels: packed3 baseline versus prealigned4, actual botanical material and BatchedMesh pages',hardwareTiming:false,cases}};
},dispose(){for(const {group,batches}of groups){group.removeFromParent();for(const {batch}of batches)batch.dispose();}for(const g of geometries)g.dispose();owner.dispose();renderer.dispose();}};
window.__ready=true;
