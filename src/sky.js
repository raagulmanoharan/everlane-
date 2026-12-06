import * as THREE from 'three/webgpu';
import {vec2,vec4,normalize,positionWorld,cameraPosition,atan,asin,mix} from 'three/tsl';
import {live,sampleLive} from './render/surface-nodes.js';
import {createCloudField} from './cloud-field.js';
import {photographedSkyRadiance,scenicSkyRadiance} from './render/sky-nodes.js';

/** Seeded, wind-advected density volume with a bounded, shared sky cache. */
export async function createScenicSky(scene,{renderer,seed='evergreen',photographed=false}={}){
 let skyPhoto=null;
 if(photographed){
  try{
   skyPhoto=await new THREE.TextureLoader().loadAsync('/assets/visual-pilot/overcast-luminance.webp');
   skyPhoto.wrapS=THREE.RepeatWrapping;skyPhoto.colorSpace=THREE.NoColorSpace;
   skyPhoto.name='Overcast photographic sky luminance';
  }catch{ /* The original procedural sky remains the offline/error fallback. */ }
 }
 const field=await createCloudField(renderer,seed,{panorama:!skyPhoto});
 const uniforms={
  previousCloud:field.previous,currentCloud:field.current,cloudBlend:field.blend,
  lightning:{value:0},lightningDirection:{value:new THREE.Vector3(0,.5,-1)},
  sun:{value:new THREE.Vector3(0,1,0)},weather:{value:.30},clock:{value:0},
  cloudCover:{value:.96},mist:{value:.78},warmth:{value:0},mood:{value:.70},fogColor:{value:new THREE.Color('#4c5b67')},
 };
 const material=new THREE.MeshBasicNodeMaterial({side:THREE.BackSide,depthWrite:false,fog:false});
 uniforms.skyPhoto=skyPhoto;
 material.uniforms=uniforms; // One weather/cache owner, also shared with water.
 const d=normalize(positionWorld.sub(cameraPosition)),s=normalize(live(uniforms.sun,'vec3'));
 const skyUv=vec2(atan(d.x,d.z.negate()).div(Math.PI*2).add(.5),asin(d.y.clamp(0,1)).div(Math.PI/2));
 const fieldNode=mix(sampleLive(uniforms.previousCloud,skyUv),sampleLive(uniforms.currentCloud,skyUv),live(uniforms.cloudBlend));
 if(skyPhoto)material.colorNode=vec4(photographedSkyRadiance(d,s,live(uniforms.fogColor,'color'),skyPhoto,live(uniforms.mist),live(uniforms.lightning),live(uniforms.lightningDirection,'vec3')),1);
 else material.colorNode=vec4(scenicSkyRadiance(d,s,live(uniforms.fogColor,'color'),fieldNode,live(uniforms.weather),live(uniforms.mist),live(uniforms.lightning),live(uniforms.lightningDirection,'vec3')),1);
 const mesh=new THREE.Mesh(new THREE.SphereGeometry(1400,32,16),material);
 mesh.frustumCulled=false;mesh.renderOrder=-10;scene.add(mesh);
 mesh.userData.clouds=field.state;
 mesh.userData.densityMap=field.densityMap;
 mesh.userData.updateClouds=skyPhoto?()=>{}:(force=false)=>field.update(material.uniforms,mesh.position,force);
 mesh.userData.disposeClouds=()=>{field.dispose();skyPhoto?.dispose();mesh.geometry.dispose();material.dispose();scene.remove(mesh);};
 mesh.userData.updateClouds(true);
 return mesh;
}
