import * as THREE from 'three';
import {Pass,FullScreenQuad} from 'three/addons/postprocessing/Pass.js';
import {wetSurfaceGLSL} from './wet-surface.js';
import {createWetRoadMask,wetRoadMaskGLSL} from './wet-road-mask.js';

const vertexShader='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const fragmentShader=/* glsl */`
 varying vec2 vUv;
 uniform sampler2D tDepth,tColor,roadProfile;
 uniform mat4 inverseProjection,projection,cameraWorld,viewMatrixSSR;
 uniform vec2 sourceSize,profileRange;
 uniform float wetness,snow,airDensity,steps;
 ${wetSurfaceGLSL}
 ${wetRoadMaskGLSL}
 vec3 positionAt(vec2 uv){vec4 p=inverseProjection*vec4(uv*2.-1.,texture2D(tDepth,uv).r*2.-1.,1.);return p.xyz/p.w;}
 vec2 projectAt(vec3 p){vec4 clip=projection*vec4(p,1.);return clip.xy/clip.w*.5+.5;}
 void main(){
  gl_FragColor=vec4(0.);
  vec3 p=positionAt(vUv);float z=-p.z;
  if(z<1.||z>100.||wetness<.30||snow>.8)return;
  vec3 world=(cameraWorld*vec4(p,1.)).xyz;
  if(useRoadMask>.5){if(countyReflectionSurface(world)<.5)return;}
  else{
   float sampleIndex=(world.z-profileRange.x)/profileRange.y;
   if(sampleIndex<0.||sampleIndex>128.)return;
   float i=floor(sampleIndex);vec4 route=mix(texture2D(roadProfile,vec2((i+.5)/129.,.5)),texture2D(roadProfile,vec2((min(i+1.,128.)+.5)/129.,.5)),fract(sampleIndex));
   if(abs(world.x-route.x)>route.z-.28||abs(world.y-route.y)>.115)return;
  }
  vec2 pixel=1./sourceSize;
  vec3 left=positionAt(vUv-vec2(pixel.x,0.)),right=positionAt(vUv+vec2(pixel.x,0.));
  vec3 down=positionAt(vUv-vec2(0.,pixel.y)),up=positionAt(vUv+vec2(0.,pixel.y));
  vec3 dx=abs(p.z-left.z)<abs(right.z-p.z)?p-left:right-p;
  vec3 dy=abs(p.z-down.z)<abs(up.z-p.z)?p-down:up-p;
  vec3 n=normalize(cross(dx,dy));if(dot(n,-p)<0.)n=-n;
  if((cameraWorld*vec4(n,0.)).y<.86)return;
  float water=pooledWater(world.xz,wetness,snow);
  // A continuous thin film on wet bitumen reflects weakly even outside deep
  // puddles. Previously only pooledWater was eligible, silently discarding
  // almost the whole wet road before tracing any local wall or bridge context.
  // The unpooled film contributes at most 7.8% at grazing incidence, before
  // confidence/fog/distance attenuation; standing water keeps its old response.
  float film=.10*smoothstep(.30,.95,wetness)*(1.-snow);
  float reflectionWater=film+(1.-film)*water;
  if(reflectionWater<.025)return;
  // Water follows the road grade. Reconstructed normals avoid another geometry
  // pass, while a tiny world-locked ripple breaks perfect glass reflections.
  vec3 wn=normalize((cameraWorld*vec4(n,0.)).xyz);
  wn.xz+=(vec2(wetNoise(world.xz*3.7),wetNoise(world.xz*3.7+19.))-.5)*.008;
  n=normalize((viewMatrixSSR*vec4(normalize(wn),0.)).xyz);
  vec3 incident=normalize(p),ray=reflect(incident,n),origin=p+n*.09;
  float fresnel=.02+.98*pow(1.-clamp(dot(-incident,n),0.,1.),5.);
  float span=mix(26.,48.,smoothstep(8.,40.,z)),lastT=.12;
  // Permit one rejected hit before trying a second, but keep binary depth
  // refinement bounded independently of the outer ray-march step count.
  int refinedHits=0;
  for(int stepIndex=0;stepIndex<32;stepIndex++){
   if(float(stepIndex)>=steps)break;
   float f=(float(stepIndex)+1.)/steps,t=.14+span*f*f;
   vec3 sampleP=origin+ray*t;if(sampleP.z>-.1)break;
   vec2 uv=projectAt(sampleP);
   if(any(lessThan(uv,vec2(.002)))||any(greaterThan(uv,vec2(.998))))break;
   vec3 hit=positionAt(uv);float delta=hit.z-sampleP.z;
   // Near-origin intersections can be the very same road pixel. They used to
   // return zero confidence immediately, preventing the ray reaching a wall.
   if(t>.8&&delta>0.&&delta<.18+t*.07&&-hit.z<600.){
    refinedHits++;
    float lo=lastT,hi=t;
    for(int refine=0;refine<4;refine++){float mid=(lo+hi)*.5;vec3 probe=origin+ray*mid;vec3 surface=positionAt(projectAt(probe));if(surface.z-probe.z>0.)hi=mid;else lo=mid;}
    vec3 q=origin+ray*hi;uv=projectAt(q);vec3 surface=positionAt(uv);
    float error=abs(surface.z-q.z);
    float confidence=(1.-smoothstep(.10,.55,error))*(1.-smoothstep(span*.65,span,hi));
    confidence*=smoothstep(.0,.07,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)));
    confidence*=smoothstep(.18,.8,hi)*(1.-smoothstep(70.,100.,z));
    if(confidence<.025){if(refinedHits>=2)return;lastT=t;continue;}
    // Reflection roughness gets a small spatial footprint, no temporal trails.
    vec2 blur=pixel*(.8+(1.-water)*2.6);
    vec3 reflected=(texture2D(tColor,uv+vec2(blur.x,0.)).rgb+texture2D(tColor,uv-vec2(blur.x,0.)).rgb+texture2D(tColor,uv+vec2(0.,blur.y)).rgb+texture2D(tColor,uv-vec2(0.,blur.y)).rgb)*.25;
    confidence*=exp(-airDensity*hi*.55);
    gl_FragColor=vec4(reflected,clamp(confidence*reflectionWater*fresnel*.78,0.,.65));return;
   }
   lastT=t;
  }
 }
`;

export const reflectionCompositeGLSL=/* glsl */`
 uniform sampler2D tReflection;uniform vec2 reflectionSize;uniform float reflectionEnabled;
 vec3 applyWetReflection(vec3 color,vec2 uv,float z){
  if(reflectionEnabled<.5||z<1.||z>100.)return color;
  vec2 grid=uv*reflectionSize-.5,base=floor(grid),f=fract(grid);
  vec4 reflected=vec4(0.);float total=0.;
  for(int y=0;y<2;y++)for(int x=0;x<2;x++){
   vec2 q=(base+vec2(float(x),float(y))+.5)/reflectionSize;
   float d=texture2D(tDepth,q).r,sz=near*far/max(.000001,far-d*(far-near));
   float w=(x==0?1.-f.x:f.x)*(y==0?1.-f.y:f.y)*exp(-abs(sz-z)/(.035+z*.002));
   vec4 r=texture2D(tReflection,q);reflected+=vec4(r.rgb*r.a,r.a)*w;total+=w;
  }
  if(reflected.a<.00001)return color;
  return mix(color,reflected.rgb/reflected.a,clamp(reflected.a/max(total,.0001),0.,.65));
 }
`;
export const reflectionUniforms=()=>({tReflection:{value:null},reflectionSize:{value:new THREE.Vector2(1,1)},reflectionEnabled:{value:0}});

/** Road-only screen-space reflections. One bounded pass, existing scene depth,
 * no world redraw, G-buffer, cubemap refresh or temporal history. */
export class WetReflectionPass extends Pass{
 constructor(camera){
  super();this.needsSwap=false;this.enabled=false;this.camera=camera;this.world=null;this.cell=NaN;this.profileUpdates=0;
  this.profileData=new Float32Array(129*4);this.profile=new THREE.DataTexture(this.profileData,129,1,THREE.RGBAFormat,THREE.FloatType);this.profile.minFilter=this.profile.magFilter=THREE.NearestFilter;
  this.target=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,depthBuffer:false,stencilBuffer:false});
  this.material=new THREE.ShaderMaterial({name:'SelectiveWetRoadReflection',vertexShader,fragmentShader,depthWrite:false,depthTest:false,toneMapped:false,blending:THREE.NoBlending,uniforms:{tDepth:{value:null},tColor:{value:null},roadProfile:{value:this.profile},roadMask:{value:this.profile},roadMaskRange:{value:new THREE.Vector4()},useRoadMask:{value:0},inverseProjection:{value:new THREE.Matrix4()},projection:{value:new THREE.Matrix4()},cameraWorld:{value:new THREE.Matrix4()},viewMatrixSSR:{value:new THREE.Matrix4()},sourceSize:{value:new THREE.Vector2()},profileRange:{value:new THREE.Vector2()},wetness:{value:0},snow:{value:0},airDensity:{value:0},steps:{value:32}}});
  this.quad=new FullScreenQuad(this.material);this.available=false;this.requested=true;this.budget=0;this.width=1;this.height=1;
 }
 setSource(world){this.mask?.dispose();this.world=world;this.available=!!world;this.cell=NaN;this.mask=world?.county?createWetRoadMask(world):null;const u=this.material.uniforms;u.roadMask.value=this.mask?.texture||this.profile;u.roadMaskRange.value=this.mask?.range||new THREE.Vector4();u.useRoadMask.value=this.mask?1:0;}
 async settleMask(){await this.mask?.settle(this.camera.position);}
 update(weather,fog){const u=this.material.uniforms;u.wetness.value=weather.wetness||0;u.snow.value=weather.snowBlend||0;u.airDensity.value=fog?.density||0;this.enabled=this.requested&&this.available&&u.wetness.value>.30&&u.snow.value<.8;}
 setBudget(ms){const next=ms>29?1:ms<19?0:this.budget;if(next!==this.budget){this.budget=next;this.material.uniforms.steps.value=next?20:32;this.setSize(this.width,this.height);}}
 setSize(width,height){this.width=width;this.height=height;const scale=Math.min(.5,(this.budget?480:640)/width,(this.budget?270:360)/height);this.target.setSize(Math.max(1,Math.ceil(width*scale)),Math.max(1,Math.ceil(height*scale)));this.material.uniforms.sourceSize.value.set(width,height);}
 render(renderer,writeBuffer,readBuffer){
  const u=this.material.uniforms,camera=this.camera,cell=Math.floor(camera.position.z/128);
  if(this.mask)this.mask.update(camera.position);
  else if(cell!==this.cell){this.cell=cell;const start=cell*128-256;for(let i=0;i<129;i++){const z=start+i*4,x=this.world.roadCenter(z),section=this.world.highwayProfile?.(z);this.profileData.set([x,section?section[Math.floor(section.length/2)][1]:this.world.roadHeight(z)+.055,this.world.roadHalfWidth(z),0],i*4);}u.profileRange.value.set(start,4);this.profile.needsUpdate=true;this.profileUpdates++;}
  u.tDepth.value=readBuffer.depthTexture;u.tColor.value=readBuffer.texture;
  u.inverseProjection.value.copy(camera.projectionMatrixInverse);u.projection.value.copy(camera.projectionMatrix);u.cameraWorld.value.copy(camera.matrixWorld);u.viewMatrixSSR.value.copy(camera.matrixWorldInverse);
  renderer.setRenderTarget(this.target);this.quad.render(renderer);
 }
 get state(){return {enabled:this.enabled,resolution:[this.target.width,this.target.height],steps:this.material.uniforms.steps.value,geometryPasses:0,draws:this.enabled?1:0,historyFrames:0,scope:this.mask?'wet county asphalt/concrete, ground and deck layers':'wet highway only',fallback:'overcast PMREM',bytes:this.target.width*this.target.height*8+this.profileData.byteLength+(this.mask?.state.bytes||0),profileUpdates:this.profileUpdates,mask:this.mask?.state||null};}
 dispose(){this.mask?.dispose();this.target.dispose();this.profile.dispose();this.material.dispose();this.quad.dispose();}
}
