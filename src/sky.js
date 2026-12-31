import * as THREE from 'three/webgpu';
import {modelViewProjection,texture,vec2,vec4,normalize,positionWorld,cameraPosition,atan,asin,mix} from 'three/tsl';
import {live,sampleLive} from './render/surface-nodes.js';
import {createCloudField} from './cloud-field.js';
import {scenicSkyRadiance} from './render/sky-nodes.js';

/** Seeded, wind-advected density volume with a bounded, shared sky cache. */
export async function createScenicSky(scene,{renderer,seed='evergreen',mobile=false,density,textureLoader=new THREE.TextureLoader()}={}){
 // One CC0 upper hemisphere supplies high-frequency cloud structure to
 // both views. The volumetric simulation remains the source of moving light.
 const [field,panorama]=await Promise.all([createCloudField(renderer,seed,mobile,density),
   textureLoader.loadAsync('/assets/sky/belfast.webp').catch(()=>null)]);
 if(panorama){
   panorama.colorSpace=THREE.SRGBColorSpace;
   panorama.wrapS=THREE.RepeatWrapping;
   panorama.name='Belfast storm break';
 }
 const uniforms={
  panorama,previousCloud:field.previous,currentCloud:field.current,cloudBlend:field.blend,
  lightning:{value:0},lightningDirection:{value:new THREE.Vector3(0,.5,-1)},
  sun:{value:new THREE.Vector3(0,1,0)},weather:{value:.30},clock:{value:0},
  cloudCover:{value:.96},mist:{value:.78},warmth:{value:0},mood:{value:.70},fogColor:{value:new THREE.Color('#4c5b67')},
 };
 const material=new THREE.MeshBasicNodeMaterial({side:THREE.BackSide,depthWrite:false,fog:false});
 material.uniforms=uniforms; // One weather/cache owner, also shared with water.
 const d=normalize(positionWorld.sub(cameraPosition)),s=normalize(live(uniforms.sun,'vec3'));
 const skyUv=vec2(atan(d.x,d.z.negate()).div(Math.PI*2).add(.5),asin(d.y.clamp(0,1)).div(Math.PI/2));
 const structure=panorama?texture(panorama,skyUv.add(vec2(.018,0))).level(1).rgb:null;
 const fieldNode=mix(sampleLive(uniforms.previousCloud,skyUv),sampleLive(uniforms.currentCloud,skyUv),live(uniforms.cloudBlend));
 material.colorNode=vec4(scenicSkyRadiance(d,s,live(uniforms.fogColor,'color'),fieldNode,live(uniforms.weather),live(uniforms.mist),live(uniforms.lightning),live(uniforms.lightningDirection,'vec3'),structure??fieldNode.rgb,panorama?1:0),1);
 const mesh=new THREE.Mesh(new THREE.SphereGeometry(1400,32,16),material);
 // The physical sphere is closer than the mountains. Project it onto
 // the far plane so opaque terrain, foliage and the cabin reject hidden
 // cloud fragments before shading. Rain and glass still render afterwards.
 material.vertexNode=vec4(modelViewProjection.xy,modelViewProjection.w,modelViewProjection.w);
 mesh.frustumCulled=false;mesh.renderOrder=10000;scene.add(mesh);
 mesh.userData.clouds=field.state;
 mesh.userData.densityMap=field.densityMap;
 mesh.userData.updateClouds=(force=false)=>field.update(material.uniforms,mesh.position,force);
 mesh.userData.disposeClouds=()=>{panorama?.dispose();field.dispose();mesh.geometry.dispose();material.dispose();scene.remove(mesh);};
 return mesh;
}
