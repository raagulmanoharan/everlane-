import * as THREE from 'three';
import {createCloudField} from './cloud-field.js';
import {SKY_RADIANCE_GLSL} from './sky-radiance.js';

/** Seeded, wind-advected density volume with a bounded, shared sky cache. */
export async function createScenicSky(scene,{renderer,seed='evergreen'}={}){
 const field=await createCloudField(renderer,seed);
 const material=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,
  uniforms:{
   previousCloud:field.previous,currentCloud:field.current,cloudBlend:field.blend,
   lightning:{value:0},lightningDirection:{value:new THREE.Vector3(0,.5,-1)},
   sun:{value:new THREE.Vector3(0,1,0)},weather:{value:.30},clock:{value:0},
   cloudCover:{value:.96},mist:{value:.78},warmth:{value:0},mood:{value:.70},
   fogColor:{value:new THREE.Color('#4c5b67')},
  },
  vertexShader:'varying vec3 vDir;void main(){vDir=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`
   varying vec3 vDir;
   uniform sampler2D previousCloud,currentCloud;
   uniform vec3 sun,fogColor,lightningDirection;
   uniform float cloudBlend,lightning,weather,mist,cloudCover;
   ${SKY_RADIANCE_GLSL}
   void main(){
    vec3 d=normalize(vDir),s=normalize(sun);
    vec2 uv=vec2(atan(d.x,-d.z)/6.28318530718+.5,asin(clamp(d.y,0.,1.))/1.57079632679);
    vec4 field=mix(texture2D(previousCloud,uv),texture2D(currentCloud,uv),cloudBlend);
    // Diffuse overcast light in linear space, before the existing film pipeline.
    // Broad thickness changes carry the relief; soft undersides avoid mottled
    // black pockets and bright, scalloped rims on each small noise feature.
    // The luminous cloud deck is brighter than shadowed valley air. Sharing
    // its tint must not force both to the same radiance and erase all relief.
    // A long atmospheric path removes distant detail gradually, without a
    // flat fog sheet, a sharp horizon band, a solar disc or clear blue sky.
    vec3 col=scenicSkyRadiance(d,s,fogColor,field,weather,mist,lightning,lightningDirection);
    gl_FragColor=vec4(col,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 });
 const mesh=new THREE.Mesh(new THREE.SphereGeometry(1400,32,16),material);
 mesh.frustumCulled=false;mesh.renderOrder=-10;scene.add(mesh);
 mesh.userData.clouds=field.state;
 mesh.userData.densityMap=field.densityMap;
 mesh.userData.updateClouds=(force=false)=>field.update(material.uniforms,mesh.position,force);
 mesh.userData.disposeClouds=()=>{field.dispose();mesh.geometry.dispose();material.dispose();scene.remove(mesh);};
 mesh.userData.updateClouds(true);
 return mesh;
}
