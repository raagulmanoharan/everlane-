import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Three distant recognition landmarks. Reuse their real authored geometry in a
// single untextured batch each; no extra trees, lights, textures or reflection views.
// Complementary screen-door coverage replaces the normal 150–260 m detail fade.
export function createDiscoverySilhouettes(world){
 const material=new THREE.MeshBasicMaterial({color:0x20272d,fog:true,side:THREE.DoubleSide});
 material.defines={PERSISTENT_SCENERY:1};
 material.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <fog_fragment>',`#include <fog_fragment>
   #ifdef USE_FOG
   float rangeToSurvey=length(vAtmosphereWorld-cameraPosition);
   float surveyPixel=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
   float surveyCoverage=smoothstep(150.,260.,rangeToSurvey)*(1.-smoothstep(750.,1050.,rangeToSurvey));
   if(surveyPixel>=surveyCoverage)discard;
   #endif
 `);};material.customProgramCacheKey=()=> 'survey-silhouettes-v1';
 const entries=[];let disposed=false;
 return{
  async prepare(){for(const id of ['keeper_pier','north_observatory','relay_garden']){
   if(disposed)return;
   const p=world.authored().plan(id),root=world.authoredRenderer.build(p);root.position.set(0,0,0);root.rotation.set(0,0,0);root.updateMatrixWorld(true);
   const parts=[];root.traverse(o=>{if(!o.isMesh)return;const source=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone(),g=new THREE.BufferGeometry();g.setAttribute('position',source.getAttribute('position').clone());g.applyMatrix4(o.matrixWorld);parts.push(g);source.dispose();});
   const g=mergeGeometries(parts,false);parts.forEach(g=>g.dispose());const mesh=new THREE.Mesh(g,material);mesh.position.set(p.x,p.y,p.z);mesh.rotation.y=p.angle;mesh.visible=false;mesh.name='Distant '+p.name;world.scene.add(mesh);entries.push({p,mesh});
   await new Promise(resolve=>setTimeout(resolve,0));
  }},
  update(position){for(const {p,mesh}of entries){const distance=Math.hypot(position.x-p.x,position.z-p.z);mesh.visible=distance>100&&distance<1150;}},
  get state(){return{batches:entries.length,triangles:entries.reduce((n,e)=>n+e.mesh.geometry.attributes.position.count/3,0)};},
  dispose(){disposed=true;for(const {mesh}of entries){world.scene.remove(mesh);mesh.geometry.dispose();}entries.length=0;material.dispose();}
 };
}
