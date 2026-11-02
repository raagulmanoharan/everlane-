import * as THREE from 'three';
import {createCloudField} from './cloud-field.js';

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
   void main(){
    vec3 d=normalize(vDir),s=normalize(sun);
    vec2 uv=vec2(atan(d.x,-d.z)/6.28318530718+.5,asin(clamp(d.y,0.,1.))/1.57079632679);
    vec4 field=mix(texture2D(previousCloud,uv),texture2D(currentCloud,uv),cloudBlend);
    float daylight=smoothstep(-.13,.22,s.y),opacity=1.-field.r;
    // Diffuse overcast light in linear space, before the existing film pipeline.
    // Broad thickness changes carry the relief; soft undersides avoid mottled
    // black pockets and bright, scalloped rims on each small noise feature.
    // The luminous cloud deck is brighter than shadowed valley air. Sharing
    // its tint must not force both to the same radiance and erase all relief.
    vec3 upper=fogColor*mix(.88,3.5,daylight)*(1.-field.a*.12);
    float bodyLight=mix(.40,.38,daylight)+field.g/max(opacity,.001)*mix(.22,3.1,daylight)+field.b/max(opacity,.001)*mix(.20,.38,daylight);
    vec3 cloud=fogColor*bodyLight*(1.-weather*.08);
    vec3 col=mix(upper,cloud,opacity);
    vec3 lightDir=mix(normalize(vec3(-s.x,.55,-s.z)),s,daylight);
    float halo=pow(max(dot(d,lightDir),0.),12.);
    col+=fogColor*halo*(field.r*.10+field.g*.06);
    // A long atmospheric path removes distant detail gradually, without a
    // flat fog sheet, a sharp horizon band, a solar disc or clear blue sky.
    float visibility=1.-exp(-max(d.y,0.)*max(d.y,0.)/(.018+mist*.020));
    col=mix(fogColor,col,visibility);
    float flashSpread=pow(max(dot(d,normalize(lightningDirection)),0.),5.);
    col+=vec3(.48,.56,.72)*lightning*(.12+flashSpread*.9)*(.35+opacity*.65)*smoothstep(-.04,.18,d.y);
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
