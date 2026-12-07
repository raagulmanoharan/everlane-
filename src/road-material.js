import * as THREE from 'three';

/** One admitted 2K set shared by every highway chunk; never loaded on streaming. */
export function loadRoadMaterial({loader=new THREE.TextureLoader()}={}){
 const pending=[],maps={};
 for(const [key,file,color] of [['color','color.webp',true],['normal','normal.webp',false],['surface','surface.webp',false]]){
  let ready,failed;pending.push(new Promise((resolve,reject)=>{ready=resolve;failed=reject;}));
  const texture=loader.load('/assets/road-pbr/'+file,ready,undefined,failed);
  texture.colorSpace=color?THREE.SRGBColorSpace:THREE.NoColorSpace;
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.anisotropy=16;
  texture.minFilter=THREE.LinearMipmapLinearFilter;maps[key]=texture;
 }
 return {...maps,ready:Promise.all(pending),dispose(){Object.values(maps).forEach(t=>t.dispose());}};
}

// All channels share the same two stochastic offsets. Independently randomizing
// colour and normal maps would put bright stones into the cracks they describe.
export const asphaltSamplingGLSL=/* glsl */`
 uniform sampler2D roadColor,roadNormal,roadSurface;
 void asphaltCoordinates(vec2 metres,out vec2 a,out vec2 b,out float blend){
  vec2 uv=metres/3.;float phase=wetNoise(uv*.31)*7.;float cell=floor(phase);
  a=uv+sin(vec2(3.,7.)*cell+vec2(1.,2.))*13.7;
  b=uv+sin(vec2(3.,7.)*(cell+1.)+vec2(1.,2.))*13.7;
  blend=smoothstep(.18,.82,fract(phase));
 }
 vec3 asphaltRead(sampler2D tex,vec2 a,vec2 b,float blend,vec2 dx,vec2 dy){
  return mix(textureGrad(tex,a,dx,dy).rgb,textureGrad(tex,b,dx,dy).rgb,blend);
 }
`;
